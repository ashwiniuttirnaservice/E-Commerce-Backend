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
const GATEWAY_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS_TO_CHECK = 10;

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
   * Starts an ATOM payment for an order: asks ATOM for the token the
   * frontend checkout widget needs, then records the attempt. Every attempt
   * keeps its own Payment record, so a late result for an earlier attempt
   * can still be matched to its order.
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
        {
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          timeout: GATEWAY_TIMEOUT_MS,
        },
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

    await this.paymentModel.create({
      orderId: order._id,
      gateway: 'atom',
      transactionId: merchTxnId,
      amount: order.total,
      status: 'pending',
    });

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
    if (['paid', 'refunded'].includes(payment.status)) {
      console.log(`[payments] verifyAtomResponse — merchTxnId=${merchTxnId} already marked paid, skipping re-processing`);
      return { payment, verified: true, success: true, alreadyProcessed: true };
    }

    if (!verifyResponseSignature(responseDetails)) {
      console.error(`[payments] verifyAtomResponse — SIGNATURE MISMATCH for merchTxnId=${merchTxnId}`);
      payment.status = 'failed';
      await payment.save();
      return { payment, verified: false };
    }

    const statusCode = responseDetails.responseDetails.statusCode;
    const gatewaySuccess = statusCode === 'OTS0000' || statusCode === 'OTS0002';
    const amountOk = coversAmount(responseDetails.payDetails.totalAmount, payment.amount);
    if (gatewaySuccess && !amountOk) {
      console.error(
        `[payments] verifyAtomResponse — AMOUNT MISMATCH for merchTxnId=${merchTxnId} ` +
          `expected=${payment.amount} received=${responseDetails.payDetails.totalAmount}`,
      );
    }
    const isSuccess = gatewaySuccess && amountOk;
    console.log(`[payments] verifyAtomResponse — signature OK, merchTxnId=${merchTxnId} statusCode=${statusCode} isSuccess=${isSuccess}`);

    payment.status = isSuccess ? 'paid' : 'failed';
    payment.gatewayTransactionId = responseDetails.payDetails.atomTxnId;
    payment.verifiedAt = new Date();
    await payment.save();
    if (isSuccess) await this.warnIfPaidTwice(payment.orderId);

    return { payment, verified: true, success: isSuccess };
  }

  async warnIfPaidTwice(orderId) {
    const paidCount = await this.paymentModel.countDocuments({ orderId, status: 'paid' });
    if (paidCount > 1) {
      console.error(`[payments] REFUND NEEDED — order ${orderId} was paid ${paidCount} times`);
    }
  }

  /** True if a payment attempt for this order was started or updated after `date`. */
  async hasAttemptSince(orderId, date) {
    return !!(await this.paymentModel.exists({ orderId, updatedAt: { $gte: date } }));
  }

  /**
   * Checks an order's payment attempts that never got a verified result.
   * `unresolved` means ATOM could not be asked about at least one of them.
   */
  async reconcileAttempts(orderId) {
    const attempts = await this.paymentModel
      .find({ orderId, gateway: 'atom' })
      .sort({ createdAt: -1 })
      .limit(MAX_ATTEMPTS_TO_CHECK);
    if (attempts.some((p) => p.status === 'paid')) return { paid: true, unresolved: false };

    const open = attempts.filter((p) => p.status !== 'refunded' && !p.verifiedAt);
    const results = await Promise.allSettled(open.map((p) => this.checkTransactionStatus(p)));
    return {
      paid: results.some((r) => r.status === 'fulfilled' && r.value.success),
      unresolved: results.some((r) => r.status === 'rejected'),
    };
  }

  /** Re-checks one attempt against ATOM — used when the return redirect never arrived. */
  async checkTransactionStatus(payment) {
    const merchTxnId = payment.transactionId;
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
        timeout: GATEWAY_TIMEOUT_MS,
      });
    } catch (err) {
      throw new InternalServerErrorException('Unable to check payment status right now.');
    }

    const parsed = parseAuthResponse(result.data, true);
    if (!parsed) throw new InternalServerErrorException('Unable to check payment status right now.');

    const latest = parsed?.payInstrument?.[0];
    const latestStatusCode = latest?.responseDetails?.statusCode;
    const receivedAmount = latest?.payDetails?.totalAmount;
    // The amount is part of our signed request; also check it when ATOM echoes it back.
    const amountOk = receivedAmount === undefined || coversAmount(receivedAmount, payment.amount);
    const isSuccess = (latestStatusCode === 'OTS0000' || latestStatusCode === 'OTS0002') && amountOk;

    if (isSuccess && payment.status !== 'paid') {
      payment.status = 'paid';
      payment.gatewayTransactionId = latest?.payDetails?.atomTxnId || payment.gatewayTransactionId;
      payment.verifiedAt = new Date();
      await payment.save();
      await this.warnIfPaidTwice(payment.orderId);
    }

    return { payment, success: isSuccess };
  }
}

/**
 * True when the gateway collected at least the expected amount. Compared in
 * paise to avoid float errors. More than expected is allowed because ATOM's
 * totalAmount can include a surcharge; a missing or invalid amount fails.
 */
function coversAmount(received, expected) {
  return Math.round(Number(received) * 100) >= Math.round(Number(expected) * 100);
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
