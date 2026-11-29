import type { Request, Response } from 'express';
import { createApiApp } from '../server';

const appPromise = createApiApp();

export default async function handler(req: Request, res: Response) {
  // Vercel pre-parses JSON bodies; flag them so express.json() skips re-parsing.
  if ((req as Request & { body?: unknown }).body !== undefined) {
    (req as Request & { _body?: boolean })._body = true;
  }
  const app = await appPromise;
  app(req, res);
}
