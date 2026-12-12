import { headers } from 'next/headers';

import { clientIp } from '@/lib/rate-limit';

/** IP del request actual, para server actions (no reciben el Request). */
export async function getRequestIp(): Promise<string> {
  return clientIp(await headers());
}
