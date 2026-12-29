const FIFTEEN_MINUTES = 15 * 60 * 1000;

/** The signed-in user, or the email being tried on login and register. */
function accountOf(req) {
  return req.user?.sub || String(req.body?.email || '').trim().toLowerCase();
}

/**
 * Limits for routes that use ThrottlerGuard (login, register, change password,
 * contact), counted per route. Checked in this order; a request blocked by one
 * limit does not count towards the next, so a single client cannot use up the
 * account limit and lock the real owner out.
 *
 * The guard is deliberately not global: the Next.js server fetches pages'
 * data from one IP, so a global limit would block the whole store.
 */
const throttlerOptions = {
  errorMessage: 'Too many attempts. Please wait 15 minutes and try again.',
  throttlers: [
    // One client, any account. Generous because mobile networks share IPs.
    { name: 'ip', ttl: FIFTEEN_MINUTES, limit: 100 },
    // One client guessing one account.
    {
      name: 'ip-account',
      ttl: FIFTEEN_MINUTES,
      limit: 10,
      getTracker: (req) => `${req.ip}|${accountOf(req)}`,
    },
    // Many clients guessing one account.
    { name: 'account', ttl: FIFTEEN_MINUTES, limit: 50, getTracker: accountOf },
  ],
};

/**
 * Which proxies may tell us the client's IP through X-Forwarded-For. The
 * default trusts only this machine and private networks. Set TRUST_PROXY when
 * the frontend or a load balancer reaches this API from a public IP.
 */
function trustProxySetting() {
  const value = process.env.TRUST_PROXY;
  if (!value) return 'loopback, linklocal, uniquelocal';
  return /^\d+$/.test(value) ? Number(value) : value;
}

module.exports = { throttlerOptions, trustProxySetting };
