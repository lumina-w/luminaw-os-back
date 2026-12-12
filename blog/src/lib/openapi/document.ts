/**
 * OpenAPI 3.1 reference for every route handler under `src/app/api`.
 *
 * Maintained by hand next to the handlers, in TypeScript instead of YAML so
 * `tsc` checks its shape, it ships inside the server bundle (no file tracing,
 * no YAML parser at runtime) and it can reuse constants such as the category
 * ids. `document.test.ts` fails when a handler file or exported method has no
 * matching path and method here, or the other way round.
 *
 * Served only to the admin, at `/api/openapi.json` and `/api/docs`.
 */
import { CATEGORY_IDS } from '@/lib/categories';

type Schema = Record<string, unknown>;

export type Operation = {
  operationId: string;
  summary: string;
  description?: string;
  tags: string[];
  /** `[]` is a public route; `[{ session: [] }]` needs a NextAuth session. Always explicit. */
  security: Record<string, string[]>[];
  parameters?: Schema[];
  requestBody?: Schema;
  responses: Record<string, Schema>;
};

export type PathItem = Partial<Record<'get' | 'post' | 'put' | 'patch' | 'delete' | 'head' | 'options', Operation>>;

export type OpenApiDocument = {
  openapi: '3.1.0';
  info: { title: string; version: string; description: string };
  servers: { url: string; description: string }[];
  tags: { name: string; description: string }[];
  paths: Record<string, PathItem>;
  components: { schemas: Record<string, Schema>; responses: Record<string, Schema>; securitySchemes: Record<string, Schema> };
};

const PUBLIC: Operation['security'] = [];
const SESSION: Operation['security'] = [{ session: [] }];

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const response = (name: string) => ({ $ref: `#/components/responses/${name}` });
const json = (schema: Schema, description: string) => ({ description, content: { 'application/json': { schema } } });
const jsonBody = (schema: Schema) => ({ required: true, content: { 'application/json': { schema } } });

const ok = json(ref('Ok'), '`{ "ok": true }`.');
const postIdBody = jsonBody({
  type: 'object',
  required: ['postId'],
  properties: { postId: { type: 'string', description: 'Id of either language version of the post.' } },
});
const pathId = (name: string, description: string) => ({ name, in: 'path', required: true, schema: { type: 'string' }, description });

/** Errors every mutating session route can return before running its own logic. */
const mutationErrors = {
  '401': response('Unauthorized'),
  '403': response('Forbidden'),
  '429': response('RateLimited'),
};

const postInput = {
  type: 'object',
  required: ['action', 'title', 'description', 'body', 'category'],
  properties: {
    action: { type: 'string', enum: ['draft', 'submit', 'publish'], description: '`publish` is admin only; anyone else gets 400.' },
    title: { type: 'string', minLength: 3, maxLength: 160 },
    description: { type: 'string', minLength: 10, maxLength: 300 },
    body: { type: 'string', maxLength: 100000, description: 'Markdown.' },
    lang: { type: 'string', enum: ['es', 'en'], description: 'Defaults to the request locale. Frozen once published.' },
    category: { type: 'string', enum: CATEGORY_IDS },
    tags: { type: 'array', maxItems: 8, items: { type: 'string', maxLength: 30 } },
    cover: { type: 'string', description: '`https://...` URL or `/path`.' },
    coverTranslated: { type: 'string', description: 'Banner for the version in the other language.' },
    coverHasText: { type: 'boolean', description: 'When true, `submit` and `publish` require `cover` and `coverTranslated`.' },
  },
};

const reaction = (noun: string, limit: string, notFound: boolean): PathItem => ({
  post: {
    operationId: `add${noun}`,
    summary: `Add a ${noun.toLowerCase()} to a published post`,
    description: `Idempotent. ${limit}`,
    tags: ['Reactions'],
    security: SESSION,
    requestBody: postIdBody,
    responses: {
      '200': json(ref('Ok'), 'Already existed.'),
      '201': json(ref('Ok'), 'Created.'),
      '400': response('BadRequest'),
      ...(notFound ? { '404': response('NotFound') } : {}),
      ...mutationErrors,
    },
  },
  delete: {
    operationId: `remove${noun}`,
    summary: `Remove a ${noun.toLowerCase()}`,
    description: 'Idempotent. Limit `remove`: 60 per hour per account, shared with every DELETE.',
    tags: ['Reactions'],
    security: SESSION,
    requestBody: postIdBody,
    responses: { '200': ok, '400': response('BadRequest'), ...mutationErrors },
  },
});

const adminOnly = 'Admin only (the account with `ADMIN_EMAIL`). Anyone else, signed in or not, gets 404.';

export const openApiDocument: OpenApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Blog W API',
    version: '1.0.0',
    description: [
      'Route handlers of the Lúmina W blog (`src/app/api`). Prose reference: `docs/API.md`.',
      '',
      '- Error bodies are `{ "error": "<message in the request locale>" }`.',
      '- Every POST, PATCH and DELETE outside `/api/auth/*` rejects cross-origin browser requests with 403.',
      '- Permissions are read from the database on every request; a suspended account or a revoked session counts as signed out.',
      '- Responses carry `Cache-Control: private, no-store`.',
    ].join('\n'),
  },
  servers: [{ url: '/', description: 'The deployment serving this document' }],
  tags: [
    { name: 'Posts', description: 'Published posts and the editor.' },
    { name: 'Comments', description: 'Comments with automatic moderation.' },
    { name: 'Reactions', description: 'Likes, saves (favorites) and follows.' },
    { name: 'Discovery', description: 'Search and language switching.' },
    { name: 'Newsletter', description: 'Brevo newsletter signup.' },
    { name: 'Uploads', description: 'Images to Supabase Storage.' },
    { name: 'Auth', description: 'NextAuth v4 catch-all (`/api/auth/[...nextauth]`).' },
    { name: 'Developer', description: 'This reference. Admin only.' },
  ],
  paths: {
    '/api/posts': {
      get: {
        operationId: 'listPosts',
        summary: 'List published posts in the request locale',
        description: 'Newest first, 12 per page. Locale from the `lang` cookie, else `Accept-Language`.',
        tags: ['Posts'],
        security: PUBLIC,
        parameters: [
          {
            name: 'page',
            in: 'query',
            required: false,
            schema: { type: 'integer', minimum: 1 },
            description: 'Invalid values fall back to 1; past the last page returns the last one.',
          },
        ],
        responses: {
          '200': {
            description: 'One page of posts.',
            headers: { 'X-Total-Count': { schema: { type: 'integer' }, description: 'Published posts in that locale.' } },
            content: { 'application/json': { schema: { type: 'array', items: ref('PostSummary') } } },
          },
        },
      },
      post: {
        operationId: 'createPost',
        summary: 'Create a post',
        description: 'Any account. `submit` sends it to review and notifies the admin. Limit: 20 per hour per account, shared with PATCH.',
        tags: ['Posts'],
        security: SESSION,
        requestBody: jsonBody(postInput),
        responses: {
          '201': json(ref('PostWriteResult'), 'Created.'),
          '400': response('BadRequest'),
          ...mutationErrors,
        },
      },
    },
    '/api/posts/{id}': {
      patch: {
        operationId: 'updatePost',
        summary: 'Edit a post (author only)',
        description:
          'A translation id resolves to its original. Editing a published post sends it back to review unless the admin publishes. Limit shared with POST.',
        tags: ['Posts'],
        security: SESSION,
        parameters: [pathId('id', 'Post id (either language version).')],
        requestBody: jsonBody(postInput),
        responses: {
          '200': json({ ...ref('PostWriteResult') }, 'Updated (also returns `lang`).'),
          '400': response('BadRequest'),
          '404': response('NotFound'),
          ...mutationErrors,
        },
      },
      delete: {
        operationId: 'deletePost',
        summary: 'Delete a post (author or admin)',
        description: 'Deletes its translation, comments, likes and saves. Limit `remove`.',
        tags: ['Posts'],
        security: SESSION,
        parameters: [pathId('id', 'Post id (either language version).')],
        responses: { '200': ok, '404': response('NotFound'), ...mutationErrors },
      },
    },
    '/api/comments': {
      post: {
        operationId: 'createComment',
        summary: 'Comment on a published post',
        description: 'Automatic moderation may hold it (202). Admin comments are never held. Limit: 10 per hour per account.',
        tags: ['Comments'],
        security: SESSION,
        requestBody: jsonBody({
          type: 'object',
          required: ['postId', 'body'],
          properties: {
            postId: { type: 'string' },
            parentId: { type: 'string', description: 'Published comment of the same post, to reply to it.' },
            body: { type: 'string', maxLength: 2000, description: 'Light Markdown.' },
          },
        }),
        responses: {
          '201': json(ref('Comment'), 'Published.'),
          '202': json(ref('Comment'), 'Held for moderation (`pending: true`).'),
          '400': response('BadRequest'),
          '404': response('NotFound'),
          ...mutationErrors,
        },
      },
    },
    '/api/comments/{id}': {
      delete: {
        operationId: 'deleteComment',
        summary: 'Delete a comment and its replies (author or admin)',
        description: 'Limit `remove`.',
        tags: ['Comments'],
        security: SESSION,
        parameters: [pathId('id', 'Comment id.')],
        responses: { '200': ok, '404': response('NotFound'), ...mutationErrors },
      },
    },
    '/api/likes': reaction('Like', 'Limit: 60 per hour per account.', true),
    '/api/favorites': reaction('Favorite', 'The "Save" button. Notifies the author in the blog and by email. Limit: 30 per hour per account.', true),
    '/api/follow/{userId}': {
      post: {
        operationId: 'followUser',
        summary: 'Follow an account',
        description: 'Idempotent. Notifies the followed account. Limit: 30 per hour per account.',
        tags: ['Reactions'],
        security: SESSION,
        parameters: [pathId('userId', 'Account to follow.')],
        responses: {
          '200': json(ref('Ok'), 'Already following.'),
          '201': json(ref('Ok'), 'Created.'),
          '400': json(ref('Error'), 'Cannot follow yourself.'),
          '404': response('NotFound'),
          ...mutationErrors,
        },
      },
      delete: {
        operationId: 'unfollowUser',
        summary: 'Unfollow an account',
        description: 'Idempotent. Limit `remove`.',
        tags: ['Reactions'],
        security: SESSION,
        parameters: [pathId('userId', 'Account to unfollow.')],
        responses: { '200': ok, ...mutationErrors },
      },
    },
    '/api/search': {
      get: {
        operationId: 'searchPosts',
        summary: 'Search posts in the request locale',
        description: 'Limit: 120 per minute per IP.',
        tags: ['Discovery'],
        security: PUBLIC,
        parameters: [
          {
            name: 'q',
            in: 'query',
            required: false,
            schema: { type: 'string', maxLength: 100 },
            description: 'Matches title, description, body, tags and author. Empty returns the 6 newest.',
          },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 8, maximum: 20 } },
        ],
        responses: {
          '200': json(
            {
              type: 'array',
              items: {
                type: 'object',
                required: ['slug', 'title', 'categoryName'],
                properties: { slug: { type: 'string' }, title: { type: 'string' }, categoryName: { type: 'string' } },
              },
            },
            'Matches.',
          ),
          '429': response('RateLimited'),
        },
      },
    },
    '/api/locale': {
      get: {
        operationId: 'switchPostLocale',
        summary: 'Redirect a post to its version in another language',
        description: 'Used by the middleware, not the UI. Stores `to` in the `lang` cookie.',
        tags: ['Discovery'],
        security: PUBLIC,
        parameters: [
          { name: 'to', in: 'query', required: true, schema: { type: 'string', enum: ['es', 'en'] } },
          { name: 'from', in: 'query', required: true, schema: { type: 'string', enum: ['es', 'en'] } },
          { name: 'slug', in: 'query', required: true, schema: { type: 'string', maxLength: 120 }, description: 'Post slug in `from`.' },
        ],
        responses: {
          '307': { description: 'To the published version in `to`, or back to the current post if there is none.' },
          '400': json(ref('Error'), '`{"error":"Invalid parameters"}`.'),
        },
      },
    },
    '/api/newsletter': {
      post: {
        operationId: 'subscribeNewsletter',
        summary: 'Subscribe an email to the newsletter of the request locale',
        description: 'Public. Limit: 5 per hour per IP.',
        tags: ['Newsletter'],
        security: PUBLIC,
        requestBody: jsonBody({ type: 'object', required: ['email'], properties: { email: { type: 'string', format: 'email' } } }),
        responses: {
          '200': ok,
          '400': response('BadRequest'),
          '403': response('Forbidden'),
          '429': response('RateLimited'),
          '502': json(ref('Error'), 'Brevo failed.'),
          '503': json(ref('Error'), 'The list for that locale is not configured.'),
        },
      },
    },
    '/api/upload': {
      post: {
        operationId: 'uploadImage',
        summary: 'Upload an image to Supabase Storage',
        description:
          'JPG, PNG, WebP or GIF, checked by magic bytes. Max 4 MB (`cover`, `inline`) or 2 MB (`avatar`). Non-GIF images are resized and stored as WebP. Limit: 30 per hour per account.',
        tags: ['Uploads'],
        security: SESSION,
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['kind', 'file'],
                properties: {
                  kind: { type: 'string', enum: ['cover', 'inline', 'avatar'] },
                  file: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          '201': json(
            {
              type: 'object',
              required: ['url', 'contentType'],
              properties: { url: { type: 'string', format: 'uri' }, contentType: { type: 'string' } },
            },
            'Stored.',
          ),
          '400': response('BadRequest'),
          '413': json(ref('Error'), 'Too large.'),
          '415': json(ref('Error'), 'Not an allowed image type.'),
          '502': json(ref('Error'), 'Storage failed.'),
          '503': json(ref('Error'), 'Storage not configured.'),
          ...mutationErrors,
        },
      },
    },
    '/api/auth/session': {
      get: {
        operationId: 'authSession',
        summary: 'Current NextAuth session',
        tags: ['Auth'],
        security: PUBLIC,
        responses: { '200': json({ type: 'object' }, 'The session, or `{}` when signed out.') },
      },
    },
    '/api/auth/csrf': {
      get: {
        operationId: 'authCsrf',
        summary: 'NextAuth CSRF token',
        tags: ['Auth'],
        security: PUBLIC,
        responses: { '200': json({ type: 'object', properties: { csrfToken: { type: 'string' } } }, 'Token.') },
      },
    },
    '/api/auth/providers': {
      get: {
        operationId: 'authProviders',
        summary: 'Configured sign-in providers',
        description: 'OAuth providers only appear when their environment variables are set.',
        tags: ['Auth'],
        security: PUBLIC,
        responses: { '200': json({ type: 'object' }, 'Providers keyed by id.') },
      },
    },
    '/api/auth/signin/{provider}': {
      post: {
        operationId: 'authSignIn',
        summary: 'Start a sign-in (NextAuth form post with `csrfToken`)',
        tags: ['Auth'],
        security: PUBLIC,
        parameters: [pathId('provider', '`credentials`, `google`, `github` or `linkedin`.')],
        responses: { '302': { description: 'To the provider, or to `/auth/signin?error=<code>` (codes in docs/API.md).' } },
      },
    },
    '/api/auth/callback/{provider}': {
      get: {
        operationId: 'authCallback',
        summary: 'OAuth callback',
        tags: ['Auth'],
        security: PUBLIC,
        parameters: [pathId('provider', '`google`, `github` or `linkedin`.')],
        responses: { '302': { description: 'Signed in, or to `/auth/signin?error=<code>`.' } },
      },
      post: {
        operationId: 'authCredentialsCallback',
        summary: 'Credentials sign-in (email and password)',
        tags: ['Auth'],
        security: PUBLIC,
        parameters: [pathId('provider', '`credentials`.')],
        responses: { '302': { description: 'Signed in, or to `/auth/signin?error=<code>`.' } },
      },
    },
    '/api/auth/signout': {
      post: {
        operationId: 'authSignOut',
        summary: 'Sign out (NextAuth form post with `csrfToken`)',
        tags: ['Auth'],
        security: PUBLIC,
        responses: { '302': { description: 'Session cookie cleared.' } },
      },
    },
    '/api/openapi.json': {
      get: {
        operationId: 'openApiDocument',
        summary: 'This OpenAPI document',
        description: adminOnly,
        tags: ['Developer'],
        security: SESSION,
        responses: { '200': json({ type: 'object' }, 'OpenAPI 3.1 document.'), '404': { description: 'Not the admin.' } },
      },
    },
    '/api/docs': {
      get: {
        operationId: 'swaggerUi',
        summary: 'Swagger UI for this document',
        description: adminOnly,
        tags: ['Developer'],
        security: SESSION,
        responses: { '200': { description: 'HTML page.', content: { 'text/html': {} } }, '404': { description: 'Not the admin.' } },
      },
    },
    '/api/docs/assets/{file}': {
      get: {
        operationId: 'swaggerUiAsset',
        summary: 'Self-hosted Swagger UI asset',
        description: `${adminOnly} Only the files the page loads are served.`,
        tags: ['Developer'],
        security: SESSION,
        parameters: [pathId('file', '`swagger-ui.css`, `swagger-ui-bundle.js` or `init.js`.')],
        responses: { '200': { description: 'CSS or JavaScript.' }, '404': { description: 'Not the admin, or unknown file.' } },
      },
    },
  },
  components: {
    securitySchemes: {
      session: {
        type: 'apiKey',
        in: 'cookie',
        name: '__Secure-next-auth.session-token',
        description: 'NextAuth JWT session cookie (`next-auth.session-token` over plain http in development).',
      },
    },
    schemas: {
      Ok: { type: 'object', required: ['ok'], properties: { ok: { const: true } } },
      Error: { type: 'object', required: ['error'], properties: { error: { type: 'string' } } },
      Author: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          username: { type: 'string' },
          name: { type: 'string' },
          avatar: { type: ['string', 'null'] },
          initials: { type: 'string' },
        },
      },
      PostSummary: {
        type: 'object',
        description: '`id` is the original post id: both language versions share likes, saves and comments.',
        properties: {
          id: { type: 'string' },
          slug: { type: 'string' },
          title: { type: 'string' },
          excerpt: { type: 'string' },
          category: { type: 'string', enum: CATEGORY_IDS },
          categoryName: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          cover: { type: ['string', 'null'] },
          date: { type: 'string', format: 'date-time' },
          readMinutes: { type: 'integer' },
          likes: { type: 'integer' },
          comments: { type: 'integer', description: 'Published comments only.' },
          featured: { type: 'boolean' },
          author: { allOf: [ref('Author')], properties: { headline: { type: ['string', 'null'] } } },
        },
      },
      PostWriteResult: {
        type: 'object',
        required: ['id', 'slug', 'status'],
        properties: {
          id: { type: 'string' },
          slug: { type: 'string', description: 'Unique per language, frozen once published.' },
          status: { type: 'string', enum: ['draft', 'pending', 'published'] },
          lang: { type: 'string', enum: ['es', 'en'], description: 'PATCH only.' },
        },
      },
      Comment: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          body: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          parentId: { type: ['string', 'null'] },
          pending: { type: 'boolean' },
          author: ref('Author'),
          replies: { type: 'array', maxItems: 0 },
        },
      },
    },
    responses: {
      BadRequest: json(ref('Error'), 'Invalid data.'),
      Unauthorized: json(ref('Error'), 'No session.'),
      Forbidden: json(ref('Error'), 'Cross-origin request, or not allowed for this account.'),
      NotFound: json(ref('Error'), 'Does not exist or is not published.'),
      RateLimited: {
        description: 'Rate limit hit.',
        headers: { 'Retry-After': { schema: { type: 'integer' }, description: 'Seconds.' } },
        content: { 'application/json': { schema: ref('Error') } },
      },
    },
  },
};
