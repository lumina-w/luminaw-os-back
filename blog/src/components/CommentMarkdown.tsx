import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const COMMENT_ELEMENTS = ['p', 'em', 'strong', 'code', 'pre', 'a', 'ul', 'ol', 'li', 'blockquote', 'br', 'del'];

/** Markdown ligero para comentarios: sin HTML, encabezados, imágenes ni tablas. */
export function CommentMarkdown({ source }: { source: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      allowedElements={COMMENT_ELEMENTS}
      unwrapDisallowed
      components={{
        a: ({ href = '', children }) => (
          <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc">
            {children}
          </a>
        ),
      }}
    >
      {source}
    </ReactMarkdown>
  );
}
