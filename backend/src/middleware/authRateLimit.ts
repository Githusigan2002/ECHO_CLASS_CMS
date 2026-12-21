import type { Request, Response, NextFunction } from 'express';

// Bound public credential guessing on each server instance. Keys come from Express's
// socket-derived IP, never a client-supplied email, role or forwarded header.
export function authRateLimit(maximum: number, windowMs: number) {
  const attempts = new Map<string, { count: number; expires: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = attempts.get(key);
    if (!bucket || bucket.expires <= now) {
      if (attempts.size >= 10000) {
        for (const [ip, entry] of attempts) if (entry.expires <= now) attempts.delete(ip);
        if (attempts.size >= 10000 && !attempts.has(key)) { res.status(429).json({ success: false, message: 'Too many authentication requests. Try again later.' }); return; }
      }
      bucket = { count: 0, expires: now + windowMs };
      attempts.set(key, bucket);
    }
    bucket.count++;
    if (bucket.count > maximum) {
      res.setHeader('Retry-After', Math.ceil((bucket.expires - now) / 1000));
      res.status(429).json({ success: false, message: 'Too many authentication attempts. Try again later.' }); return;
    }
    next();
  };
}
