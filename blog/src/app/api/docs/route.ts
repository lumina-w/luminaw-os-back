import { apiDocsNotFound, canReadApiDocs } from '@/lib/openapi/access';
import { API_DOCS_CSP } from '@/lib/security-headers';

export const dynamic = 'force-dynamic';

// No inline script: the CSP only allows same-origin files, so the initializer
// is served as `assets/init.js`.
const PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Blog W API reference</title>
<link rel="stylesheet" href="/api/docs/assets/swagger-ui.css">
</head>
<body>
<div id="swagger-ui"></div>
<script src="/api/docs/assets/swagger-ui-bundle.js"></script>
<script src="/api/docs/assets/init.js"></script>
</body>
</html>
`;

export async function GET() {
  if (!(await canReadApiDocs())) return apiDocsNotFound();
  return new Response(PAGE, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': API_DOCS_CSP,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
