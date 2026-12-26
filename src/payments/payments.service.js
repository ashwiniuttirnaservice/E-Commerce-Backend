const { Injectable, BadRequestException, InternalServerErrorException } = require('@nestjs/common');
const { InjectModel } = require('@nestjs/mongoose');
const axios = require('axios');
const { getAtomConfig } = require('./atom-config');
const { encrypt, decrypt, verifyResponseSignature, signStatusCheckRequest } = require('./atom-crypto.util');

/**
 * Online payments go through ATOM (Atom Technologies) — see docs/PAYMENTS.md
 * for the end-to-end flow and docs/SETUP.md for configuring real merchant
 * keys. Cash on Delivery does not touch any of this.
 */
@Injectable()
class PaymentsService {
  constructor(@InjectModel('Payment') paymentModel) {
    this.paymentModel = paymentModel;
  }

  recordCodPayment(orderId, amount) {
    return this.paymentModel.create({
      orderId,
      gateway: 'cod',
      amount,
      status: 'pending',
    });
  }

  findByOrderId(orderId) {
    return this.paymentModel.findOne({ orderId });
  }

  findByTransactionId(transactionId) {
    return this.paymentModel.findOne({ transactionId });
  }

  /**
   * Starts an ATOM payment for an order: creates/upserts a pending Payment
   * record keyed by a fresh merchant transaction ID, then asks ATOM for a
   * token the frontend checkout widget needs to open.
   */
  async createPaymentIntent(order, user) {
    const config = getAtomConfig();
    const merchTxnId = `ord${order._id.toString().slice(-12)}${Date.now()}`;

    const payInstrument = {
      headDetails: { version: 'OTSv1.1', api: 'AUTH', platform: 'FLASH' },
      merchDetails: {
        merchId: config.merchId,
        userId: '',
        password: config.merchPass,
        merchTxnId,
        merchTxnDate: formatTimestamp(new Date()),
      },
      payDetails: {
        amount: Number(order.total).toFixed(2),
        product: config.prodId,
        custAccNo: '',
        txnCurrency: 'INR',
      },
      custDetails: {
        custEmail: user.email,
        custMobile: order.address?.phone || '9999999999',
      },
      extras: { udf1: order._id.toString(), udf2: '', udf3: '', udf4: '', udf5: '' },
    };

    const encData = encrypt(JSON.stringify({ payInstrument }));

    console.log(`[payments] createPaymentIntent — orderId=${order._id} merchTxnId=${merchTxnId} amount=${payInstrument.payDetails.amount} authUrl=${config.authUrl}`);

    let response;
    try {
      response = await axios.post(
        config.authUrl,
        new URLSearchParams({ encData, merchId: config.merchId }).toString(),
        { headers: { 'content-type': 'application/x-www-form-urlencoded' } },
      );
    } catch (err) {
      console.error(`[payments] ATOM auth request failed for merchTxnId=${merchTxnId}:`, err.message);
      throw new InternalServerErrorException('Unable to reach payment gateway. Please try again later.');
    }

    console.log(`[payments] ATOM auth raw response for merchTxnId=${merchTxnId}:`, response.data);

    const parsed = parseAuthResponse(response.data);
    if (!parsed) {
      console.error(`[payments] Could not parse/decrypt ATOM auth response for merchTxnId=${merchTxnId}`);
      throw new InternalServerErrorException('Unable to start payment. Please try again later.');
    }

    console.log(`[payments] ATOM auth decrypted response for merchTxnId=${merchTxnId}:`, JSON.stringify(parsed));

    const statusCode = parsed?.responseDetails?.txnStatusCode;
    if (statusCode !== 'OTS0000' && statusCode !== 'OTS0002') {
      console.error(`[payments] ATOM rejected token request for merchTxnId=${merchTxnId}, statusCode=${statusCode}`);
      throw new BadRequestException('Unable to start payment. Please try again later.');
    }

    // A retried payment starts clean — clear any stale verification fields
    // left over from a previous failed attempt on this order (passing
    // `undefined` to $set would just be dropped, so these need $unset).
    await this.paymentModel.findOneAndUpdate(
      { orderId: order._id },
      {
        $set: {
          orderId: order._id,
          gateway: 'atom',
          transactionId: merchTxnId,
          amount: order.total,
          status: 'pending',
        },
        $unset: { gatewayTransactionId: '', verifiedAt: '' },
      },
      { upsert: true },
    );

    return {
      token: parsed.atomTokenId,
      merchId: config.merchId,
      txnId: merchTxnId,
      custEmail: user.email,
      custMobile: payInstrument.custDetails.custMobile,
      returnUrl: config.returnUrl,
      checkoutScriptUrl: config.checkoutScriptUrl,
      mode: config.isProd ? 'prod' : 'uat',
    };
  }

  /**
   * Called on ATOM's return URL with the encrypted payment response.
   * Verifies the signature before trusting anything in it — never mark an
   * order paid from an unverified callback.
   */
  async verifyAtomResponse(encData) {
    console.log('[payments] verifyAtomResponse — encData length:', encData?.length);

    const decrypted = decrypt(encData);
    console.log('[payments] verifyAtomResponse — decrypted payload:', decrypted);

    const jsonData = JSON.parse(decrypted);
    const respArray = Object.keys(jsonData).map((key) => jsonData[key]);
    const responseDetails = respArray[0];

    const merchTxnId = responseDetails.merchDetails.merchTxnId;
    console.log(`[payments] verifyAtomResponse — merchTxnId=${merchTxnId} statusCode=${responseDetails?.responseDetails?.statusCode}`);

    const payment = await this.paymentModel.findOne({ transactionId: merchTxnId });
    if (!payment) {
      console.error(`[payments] verifyAtomResponse — no Payment record found for merchTxnId=${merchTxnId}`);
      throw new BadRequestException('Unknown transaction');
    }

    // Idempotent: a duplicate/replayed callback must not re-process a settled payment.
    if (payment.status === 'paid') {
      console.log(`[payments] verifyAtomResponse — merchTxnId=${merchTxnId} already marked paid, skipping re-processing`);
      return { payment, alreadyProcessed: true };
    }

    if (!verifyResponseSignature(responseDetails)) {
      console.error(`[payments] verifyAtomResponse — SIGNATURE MISMATCH for merchTxnId=${merchTxnId}`);
      payment.status = 'failed';
      await payment.save();
      return { payment, verified: false };
    }

    const statusCode = responseDetails.responseDetails.statusCode;
    const isSuccess = statusCode === 'OTS0000' || statusCode === 'OTS0002';
    console.log(`[payments] verifyAtomResponse — signature OK, merchTxnId=${merchTxnId} statusCode=${statusCode} isSuccess=${isSuccess}`);

    payment.status = isSuccess ? 'paid' : 'failed';
    payment.gatewayTransactionId = responseDetails.payDetails.atomTxnId;
    payment.verifiedAt = new Date();
    await payment.save();

    return { payment, verified: true, success: isSuccess };
  }

  /** Manual re-check against ATOM — used for reconciliation if the return redirect never arrived. */
  async checkTransactionStatus(merchTxnId) {
    const payment = await this.paymentModel.findOne({ transactionId: merchTxnId });
    if (!payment) throw new BadRequestException('Unknown transaction');
    if (payment.status === 'paid') return { payment, success: true };

    const config = getAtomConfig();
    const dataToSign = `${config.merchId}${config.merchPass}${merchTxnId}${Number(payment.amount).toFixed(2)}INRTXNVERIFICATION`;
    const signature = signStatusCheckRequest(dataToSign);

    const payload = {
      payInstrument: {
        headDetails: { api: 'TXNVERIFICATION', source: 'OTS' },
        merchDetails: {
          merchId: config.merchId,
          password: config.merchPass,
          merchTxnId,
          merchTxnDate: formatDateOnly(payment.createdAt),
        },
        payDetails: { amount: Number(payment.amount).toFixed(2), txnCurrency: 'INR', signature },
      },
    };

    const encData = encrypt(JSON.stringify(payload));
    let result;
    try {
      result = await axios.get(config.statusUrl, {
        params: { merchId: config.merchId, encData },
      });
    } catch (err) {
      throw new InternalServerErrorException('Unable to check payment status right now.');
    }

    const parsed = parseAuthResponse(result.data, true);
    if (!parsed) throw new InternalServerErrorException('Unable to check payment status right now.');

    const latestStatusCode = parsed?.payInstrument?.[0]?.responseDetails?.statusCode;
    const isSuccess = latestStatusCode === 'OTS0000' || latestStatusCode === 'OTS0002';

    if (isSuccess && payment.status !== 'paid') {
      payment.status = 'paid';
      payment.verifiedAt = new Date();
      await payment.save();
    }

    return { payment, success: isSuccess };
  }
}

function formatTimestamp(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDateOnly(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseAuthResponse(raw, isStatusCheck = false) {
  try {
    const arr = String(raw).split('&');
    const encPart = (isStatusCheck ? arr[0] : arr[1]).split('=')[1];
    const decrypted = decrypt(encPart);
    return JSON.parse(decrypted);
  } catch (err) {
    return null;
  }
}

module.exports = { PaymentsService };
