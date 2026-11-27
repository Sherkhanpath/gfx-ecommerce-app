// Small in-memory rate limiter (per IP). Enough for one server process; no extra package needed.
// rateLimit({ windowMs, max, message }) -> Express middleware answering 429 after `max` requests in the window.
export default function rateLimit({ windowMs, max, message = "Too many attempts. Try again later." }) {
  const hits = new Map(); // ip -> { count, resetAt }

  // Forget finished windows now and then so the map cannot grow forever
  setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.resetAt <= now) hits.delete(ip);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || h.resetAt <= now) (h = { count: 0, resetAt: now + windowMs }), hits.set(req.ip, h);
    if (++h.count > max) {
      res.set("Retry-After", String(Math.ceil((h.resetAt - now) / 1000)));
      return res.status(429).json({ message });
    }
    next();
  };
}
