// Per-process protection for this single-server coursework app.
// A shared store would be needed if multiple server instances were deployed.
export function authLimit({ limit = 20, windowMs = 15 * 60 * 1000, now = Date.now } = {}) {
  const attempts = new Map();
  return (req, res, next) => {
    const time = now();
    for (const [key, entry] of attempts) {
      if (entry.expires <= time) attempts.delete(key);
    }
    const key = req.ip;
    let entry = attempts.get(key);
    if (!entry) {
      // Keep memory bounded even under requests from many distinct addresses.
      if (attempts.size >= 10000) return res.status(503).json({ error: 'Sign-in is busy. Please try again later.' });
      entry = { count: 0, expires: time + windowMs };
      attempts.set(key, entry);
    }
    if (entry.count >= limit) {
      const seconds = Math.ceil((entry.expires - time) / 1000);
      res.set('Retry-After', String(seconds));
      return res.status(429).json({ error: `Too many sign-in or registration attempts. Try again in ${seconds} seconds.` });
    }
    entry.count++;
    next();
  };
}
