/**
 * ATOM (Atom Technologies) payment gateway configuration.
 * All secrets come from environment variables — never hardcode gateway
 * keys in source (see docs/PAYMENTS.md for why).
 *
 * The defaults below are ATOM's publicly documented UAT/sandbox test
 * merchant — safe to use for local development, never for real payments.
 */
function getAtomConfig() {
  return {
    reqEncKey: process.env.ATOM_REQ_ENC_KEY || 'A4476C2062FFA58980DC8F79EB6A799E',
    reqSalt: process.env.ATOM_REQ_SALT || 'A4476C2062FFA58980DC8F79EB6A799E',
    resDecKey: process.env.ATOM_RES_DEC_KEY || '75AEF0FA1B94B3C10D4F5B268F757F11',
    resSalt: process.env.ATOM_RES_SALT || '75AEF0FA1B94B3C10D4F5B268F757F11',
    reqHashKey: process.env.ATOM_REQ_HASH_KEY || 'KEY123657234',
    resHashKey: process.env.ATOM_RES_HASH_KEY || 'KEYRESP123657234',

    merchId: process.env.ATOM_MERCH_ID || '317159',
    merchPass: process.env.ATOM_MERCH_PASS || 'Test@123',
    prodId: process.env.ATOM_PROD_ID || 'BSE',

    authUrl: process.env.ATOM_AUTH_URL || 'https://caller.atomtech.in/ots/aipay/auth',
    statusUrl: process.env.ATOM_STATUS_URL || 'https://payment1.atomtech.in/ots/payment/status',
    checkoutScriptUrl:
      process.env.ATOM_CHECKOUT_SCRIPT_URL ||
      'https://pgtest.atomtech.in/staticdata/ots/js/atomcheckout.js',

    returnUrl: process.env.ATOM_RETURN_URL || 'http://localhost:4000/api/payments/atom/verify',
    isProd: process.env.ATOM_ENV === 'prod',
  };
}

module.exports = { getAtomConfig };
