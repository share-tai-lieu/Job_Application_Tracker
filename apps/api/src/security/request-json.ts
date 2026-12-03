import express, { type Request, type RequestHandler } from 'express';

export function createRequestJsonParser(): RequestHandler {
  const parseJson = express.json({
    limit: '32kb',
    verify: (req, _res, buffer) => {
      (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
    }
  });
  return (req, res, next) => {
    if (req.method === 'POST' && /^\/api\/resume\/parse-file\/?$/i.test(req.path)) {
      next();
      return;
    }
    parseJson(req, res, next);
  };
}

export function createResumeFileJsonParser(): RequestHandler {
  return express.json({ limit: '2mb' });
}
