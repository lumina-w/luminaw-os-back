import { NextResponse } from 'next/server';

import { apiDocsNotFound, canReadApiDocs } from '@/lib/openapi/access';
import { openApiDocument } from '@/lib/openapi/document';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await canReadApiDocs())) return apiDocsNotFound();
  return NextResponse.json(openApiDocument, { headers: { 'X-Robots-Tag': 'noindex, nofollow' } });
}
