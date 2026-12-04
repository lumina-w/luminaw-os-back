import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { apiDocsNotFound, canReadApiDocs } from '@/lib/openapi/access';

export const dynamic = 'force-dynamic';

// "Try it out" only for GET: the page runs with the admin's session against the
// live database, so a click must never write.
const INIT = `window.ui = SwaggerUIBundle({
  url: '/api/openapi.json',
  dom_id: '#swagger-ui',
  deepLinking: true,
  supportedSubmitMethods: ['get'],
});
`;

/** Allow-list: anything else is a 404, so no path ever reaches the filesystem. */
const ASSETS: Record<string, { type: string; dist?: string; body?: string }> = {
  'swagger-ui.css': { type: 'text/css; charset=utf-8', dist: 'swagger-ui.css' },
  'swagger-ui-bundle.js': { type: 'text/javascript; charset=utf-8', dist: 'swagger-ui-bundle.js' },
  'init.js': { type: 'text/javascript; charset=utf-8', body: INIT },
};

/** Files are traced into the deployment by `outputFileTracingIncludes` in `next.config.ts`. */
const DIST_DIR = path.join(process.cwd(), 'node_modules', 'swagger-ui-dist');

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  if (!(await canReadApiDocs())) return apiDocsNotFound();
  const { file } = await params;
  const asset = Object.hasOwn(ASSETS, file) ? ASSETS[file] : undefined;
  if (!asset) return apiDocsNotFound();
  const body = asset.body ?? (await readFile(path.join(DIST_DIR, asset.dist!)));
  return new Response(body, {
    headers: { 'Content-Type': asset.type, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}
