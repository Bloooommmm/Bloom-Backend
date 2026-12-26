import type { NextFunction, Request, Response } from "express";

export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  res.on("finish", () => {
    // No bodies, query strings, identifiers, IPs, or authorization headers.
    const route = req.route?.path ?? "unmatched";
    console.log(req.method, route, res.statusCode, Date.now() - start, "ms");
  });
  next();
}
