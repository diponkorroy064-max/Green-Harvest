import type { UserRole } from '../generated/prisma/client.js';

export interface ValidatedRequestData {
  body?: unknown;
  params?: unknown;
  query?: unknown;
}

export interface AuthContext {
  userId: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      validated?: ValidatedRequestData;
      auth?: AuthContext;
    }
  }
}
