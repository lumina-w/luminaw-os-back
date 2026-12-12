import type { api as es } from '@/i18n/messages/es/api';

export const api: typeof es = {
  unauthorized: 'Sign in to continue.',
  forbidden: 'You do not have permission to do this.',
  crossOrigin: 'Request blocked: the origin is not allowed.',
  notFound: 'Not found.',
  invalidData: 'The data sent is not valid.',
  serverError: 'Something went wrong. Try again.',
  rateLimited: {
    one: 'Too many attempts. Try again in {n} minute.',
    other: 'Too many attempts. Try again in {n} minutes.',
  },
};
