import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from './app';

const app = createApp();

export = (req: IncomingMessage, res: ServerResponse) => {
  app(req as unknown as Parameters<typeof app>[0], res as unknown as Parameters<typeof app>[1]);
};
