const crypto = require('crypto');
const { getAtomConfig } = require('./atom-config');

const algorithm = 'aes-256-cbc';
const iv = Buffer.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);

function encrypt(text) {
  const { reqEncKey, reqSalt } = getAtomConfig();
  const derivedKey = crypto.pbkdf2Sync(Buffer.from(reqEncKey, 'utf8'), Buffer.from(reqSalt, 'utf8'), 65536, 32, 'sha512');
  const cipher = crypto.createCipheriv(algorithm, derivedKey, iv);
  const encrypted = Buffer.concat([cipher.update(text), cipher.final()]);
  return encrypted.toString('hex');
}

function decrypt(text) {
  const { resDecKey, resSalt } = getAtomConfig();
  const derivedKey = crypto.pbkdf2Sync(Buffer.from(resDecKey, 'utf8'), Buffer.from(resSalt, 'utf8'), 65536, 32, 'sha512');
  const decipher = crypto.createDecipheriv(algorithm, derivedKey, iv);
  const decrypted = Buffer.concat([decipher.update(Buffer.from(text, 'hex')), decipher.final()]);
  return decrypted.toString();
}

/** Verifies the signature ATOM sends back in the payment response. */
function verifyResponseSignature(responseDetails) {
  const { resHashKey } = getAtomConfig();
  const signatureString =
    responseDetails.merchDetails.merchId.toString() +
    responseDetails.payDetails.atomTxnId +
    responseDetails.merchDetails.merchTxnId.toString() +
    Number(responseDetails.payDetails.totalAmount).toFixed(2).toString() +
    responseDetails.responseDetails.statusCode.toString() +
    (responseDetails.payModeSpecificData?.subChannel?.[0] || '').toString() +
    (responseDetails.payModeSpecificData?.bankDetails?.bankTxnId || '').toString();

  const computed = crypto.createHmac('sha512', resHashKey).update(signatureString).digest('hex');
  return computed === responseDetails.payDetails.signature;
}

/** Signs an outgoing transaction-status-check request. */
function signStatusCheckRequest(data) {
  const { reqHashKey } = getAtomConfig();
  return crypto.createHmac('sha512', reqHashKey).update(data).digest('hex');
}

module.exports = { encrypt, decrypt, verifyResponseSignature, signStatusCheckRequest };
