import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      username: string;
      isAdmin: boolean;
      /** Versión de sesión del token; ver User.sessionVersion. */
      sv: number;
    } & DefaultSession['user'];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    username?: string;
    isAdmin?: boolean;
    sv?: number;
  }
}
