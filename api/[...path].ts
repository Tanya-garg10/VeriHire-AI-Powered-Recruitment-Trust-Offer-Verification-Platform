import type { Request, Response } from 'express';
import { createApiApp } from '../server';

const appPromise = createApiApp();

export default async function handler(req: Request, res: Response) {
  const app = await appPromise;
  app(req, res);
}
