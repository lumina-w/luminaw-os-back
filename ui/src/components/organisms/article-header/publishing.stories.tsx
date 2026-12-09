import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Badge } from '@/components/atoms/badge/badge';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { Figure } from '@/components/molecules/figure/figure';
import { ShareActions } from '@/components/molecules/share-actions/share-actions';
import { Modes } from '@/components/story-kit';
import { ArticleHeader } from '@/components/organisms/article-header/article-header';
import { AuthorCard } from '@/components/organisms/author-card/author-card';
import { Comments, type CommentItem } from '@/components/organisms/comments/comments';
import { FeaturedPost } from '@/components/organisms/featured-post/featured-post';
import { Invitation } from '@/components/organisms/invitation/invitation';
import { MarkdownEditor } from '@/components/organisms/markdown-editor/markdown-editor';
import { ContactBand } from '@/components/organisms/newsletter/contact-band';
import { Newsletter } from '@/components/organisms/newsletter/newsletter';
import { Prose } from '@/components/organisms/prose/prose';
import { ReadingProgress } from '@/components/organisms/reading-progress/reading-progress';
import { RelatedPosts } from '@/components/organisms/related-posts/related-posts';
import { TableOfContents } from '@/components/organisms/table-of-contents/table-of-contents';
import { SignUpForm } from '@/components/organisms/auth/sign-up-form';
import logo from '@/assets/brands/wavival/logo.webp';

const meta = { title: 'Organisms/Publishing', component: ArticleHeader } satisfies Meta<
  typeof ArticleHeader
>;
export default meta;
type Story = StoryObj;

const image = { src: logo, alt: 'Portada de ejemplo' };
const author = { name: 'Ana Restrepo', href: '#autora', meta: 'Backend y AppSec' };
const facts = [
  { id: 'date', children: '9 dic 2026', icon: 'calendar-blank' as const },
  { id: 'time', children: '8 min de lectura', icon: 'clock' as const },
];
const share = (
  <ShareActions
    url="https://blog.luminaw.co/rate-limiting"
    title="Limitar peticiones sin castigar a quien paga"
    label="Compartir el artículo"
    targets={[
      { network: 'linkedin', label: 'Compartir en LinkedIn' },
      { network: 'x', label: 'Compartir en X' },
      { network: 'whatsapp', label: 'Compartir por WhatsApp' },
    ]}
    copyLabel="Copiar enlace"
    copiedLabel="Enlace copiado"
    nativeLabel="Compartir"
  />
);

/** The title block of an article: category, title, standfirst, author, facts, share and cover. */
export const Header: Story = {
  render: () => (
    <Modes stacked>
      <ArticleHeader
        category={{ label: 'Seguridad', href: '#seguridad' }}
        title="Limitar peticiones sin castigar a quien paga"
        description="Cómo separar el tráfico de clientes del abuso con cuotas por llave y una ventana deslizante."
        author={author}
        meta={facts}
        actions={share}
        cover={<Figure src={logo} alt="Portada" ratio="16/9" />}
      />
    </Modes>
  ),
};

/** The lead story of a blog home, with image or generative art. */
export const Featured: Story = {
  render: () => (
    <Modes stacked>
      <FeaturedPost
        eyebrow="Destacado"
        title="Limitar peticiones sin castigar a quien paga"
        href="#post"
        description="Cuotas por llave, ventana deslizante y respuestas que explican cuándo volver."
        image={image}
        author={author}
        meta={facts}
        readLabel="Leer el artículo"
      />
    </Modes>
  ),
};

/** Contents that follow the scroll, and the reading bar fixed to the top. */
export const ContentsAndProgress: Story = {
  render: () => (
    <Modes>
      <ReadingProgress label="Progreso de lectura" />
      <TableOfContents
        label="Contenido"
        activeId="window"
        items={[
          { id: 'problem', label: 'El problema' },
          { id: 'window', label: 'Ventana deslizante' },
          { id: 'redis', label: 'Con Redis', level: 3 },
          { id: 'answers', label: 'Respuestas que explican' },
        ]}
      />
    </Modes>
  ),
};

/** Author, share actions and further reading after the article. */
export const AfterTheArticle: Story = {
  render: () => (
    <Modes stacked>
      <AuthorCard
        label="Escrito por"
        name="Ana Restrepo"
        headline="Fundadora de Lúmina W, backend y AppSec"
        bio="Escribe sobre APIs, seguridad de aplicaciones y producto B2B desde Medellín."
        href="#autora"
        linksLabel="Ana en la web"
        links={[
          { href: 'https://github.com', label: 'GitHub', icon: 'logo-github' },
          { href: 'https://linkedin.com', label: 'LinkedIn', icon: 'logo-linkedin' },
        ]}
      />
      {share}
      <RelatedPosts
        title="Sigue leyendo"
        items={[
          { id: '1', title: 'Llaves de API que se pueden rotar', href: '#1', image, meta: facts },
          { id: '2', title: 'Errores que no filtran datos', href: '#2', image, meta: facts },
          { id: '3', title: 'Auditoría sin ruido', href: '#3', image, meta: facts },
        ]}
      />
    </Modes>
  ),
};

const thread: CommentItem[] = [
  {
    id: 'c1',
    author: { name: 'Carlos Pérez' },
    time: 'Hace 2 horas',
    body: <Prose size="compact">¿Funciona igual detrás de un balanceador?</Prose>,
    replies: [
      {
        id: 'c2',
        author: { name: 'Ana Restrepo' },
        badge: <Badge variant="subtle">Autora</Badge>,
        time: 'Hace 1 hora',
        body: <Prose size="compact">Sí, si el contador vive en Redis y no en cada nodo.</Prose>,
        replies: [
          {
            id: 'c3',
            author: { name: 'Carlos Pérez' },
            time: 'Hace 40 min',
            body: <Prose size="compact">Perfecto, gracias.</Prose>,
          },
        ],
      },
    ],
  },
];
const commentLabels = {
  reply: 'Responder',
  replyField: 'Tu respuesta',
  field: 'Tu comentario',
  send: 'Enviar',
  emptyReason: 'Escribe algo primero',
  cancel: 'Cancelar',
};

/** Nested threads with replies; the field turns into a prompt when nobody is signed in. */
export const CommentThreads: Story = {
  render: () => (
    <Modes stacked>
      <Comments
        title="Comentarios (3)"
        items={thread}
        labels={commentLabels}
        onSubmit={() => undefined}
        onReply={() => undefined}
      />
      <Comments
        title="Comentarios"
        items={[]}
        labels={commentLabels}
        signedOut={<Text tone="secondary">Inicia sesión para comentar.</Text>}
        empty={<Text tone="secondary">Aún no hay comentarios.</Text>}
      />
    </Modes>
  ),
};

/** Long-form typography: headings, lists, quotes, code, tables and rules. */
export const ProseContent: Story = {
  render: () => (
    <Modes stacked>
      <Prose>
        <p>
          Una API pública recibe dos tipos de tráfico: el de quien paga y el de quien abusa. El
          límite debe <a href="#x">separarlos</a> sin castigar al primero.
        </p>
        <h2 id="window">Ventana deslizante</h2>
        <p>
          Cada llave tiene una cuota por minuto. Guardamos las marcas de tiempo en <code>ZSET</code>{' '}
          y descartamos las viejas.
        </p>
        <ul>
          <li>Cuota por llave, no por IP.</li>
          <li>Respuesta 429 con la cabecera Retry-After.</li>
        </ul>
        <blockquote>Un límite que no explica cuándo volver genera reintentos inútiles.</blockquote>
        <pre>
          <code>{'ZREMRANGEBYSCORE key 0 (now - 60)\nZCARD key'}</code>
        </pre>
        <h3>Planes</h3>
        <table>
          <thead>
            <tr>
              <th>Plan</th>
              <th>Peticiones por minuto</th>
              <th>Ráfaga</th>
              <th>Soporte</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Inicial</td>
              <td>60</td>
              <td>10</td>
              <td>Correo</td>
            </tr>
            <tr>
              <td>Empresa</td>
              <td>1.200</td>
              <td>200</td>
              <td>Dedicado</td>
            </tr>
          </tbody>
        </table>
        <hr />
        <p>Fin.</p>
      </Prose>
    </Modes>
  ),
};

function EditorDemo() {
  const [value, setValue] = useState('## Ventana deslizante\n\nCada llave tiene una **cuota**.');
  return (
    <MarkdownEditor
      value={value}
      onValueChange={setValue}
      placeholder="Escribe en markdown"
      previewEmpty={<Text tone="secondary">Nada que mostrar todavía.</Text>}
      renderPreview={(text) => (
        <Prose size="compact">
          {text.split('\n\n').map((block) => (
            <p key={block}>{block}</p>
          ))}
        </Prose>
      )}
      labels={{
        field: 'Cuerpo del artículo',
        toolbar: 'Formato',
        tabs: 'Editor',
        write: 'Escribir',
        preview: 'Vista previa',
        actions: {
          heading: 'Título',
          subheading: 'Subtítulo',
          bold: 'Negrita',
          italic: 'Cursiva',
          link: 'Enlace',
          bullets: 'Lista',
          numbers: 'Lista numerada',
          quote: 'Cita',
          code: 'Código',
        },
      }}
    />
  );
}

/** A markdown field with a formatting toolbar and a preview tab. */
export const Editor: Story = {
  render: () => (
    <Modes stacked>
      <EditorDemo />
    </Modes>
  ),
};

const newsletterLabels = {
  title: 'Un correo al mes',
  description: 'Lo que aprendimos construyendo software B2B, sin relleno.',
  email: 'Correo',
  placeholder: 'tu@empresa.co',
  submit: 'Suscribirme',
  pending: 'Suscribiendo',
  success: 'Revisa tu correo para confirmar la suscripción.',
  invalidEmail: 'Escribe un correo válido.',
};

/** Email sign-up as a band or a card, and its confirmed state. */
export const NewsletterSignUp: Story = {
  render: () => (
    <Modes stacked>
      <Newsletter
        labels={newsletterLabels}
        onSubmit={() => undefined}
        note="Puedes darte de baja cuando quieras."
      />
      <Newsletter labels={newsletterLabels} variant="card" onSubmit={() => undefined} />
      <Newsletter labels={newsletterLabels} status="success" onSubmit={() => undefined} />
    </Modes>
  ),
};

/** The closing call to action of a page. */
export const Contact: Story = {
  render: () => (
    <Modes stacked>
      <ContactBand
        eyebrow="Hablemos"
        title="¿Tienes un proyecto en mente?"
        description="Respondemos en un día hábil."
        actions={
          <>
            <Button icon="calendar-blank" href="#agenda">
              Agendar una llamada
            </Button>
            <Button variant="secondary" icon="logo-whatsapp" href="#wa">
              Escribir por WhatsApp
            </Button>
          </>
        }
        details={<Text tone="secondary">hola@luminaw.co</Text>}
      />
      <ContactBand
        tone="inverse"
        title="Empieza hoy"
        actions={
          <Button icon="arrow-right" href="#start">
            Crear cuenta
          </Button>
        }
      />
    </Modes>
  ),
};

/** The landing of an invitation link, valid and expired. */
export const InvitationLanding: Story = {
  render: () => (
    <Modes stacked>
      <Invitation
        status="valid"
        inviter={{ name: 'Ana Restrepo' }}
        title="Ana Restrepo te invitó a Lúmina W OS"
        description="Crea tu cuenta para aceptar la invitación."
        facts={[
          { id: 'role', label: 'Rol', value: 'Comercial' },
          { id: 'expires', label: 'Vence', value: '12 dic 2026' },
        ]}
      >
        <SignUpForm
          onSubmit={() => undefined}
          labels={{
            name: 'Nombre',
            namePlaceholder: 'Tu nombre',
            email: 'Correo',
            emailPlaceholder: 'tu@luminaw.co',
            password: 'Contraseña',
            passwordPlaceholder: 'Mínimo 12 caracteres',
            passwordHelper: (min) => `Al menos ${min} caracteres.`,
            confirmPassword: 'Confirmar contraseña',
            confirmPasswordPlaceholder: 'Repite la contraseña',
            revealPassword: 'Mostrar contraseña',
            submit: 'Aceptar invitación',
            pending: 'Creando cuenta',
            fillRequired: 'Completa los campos obligatorios.',
            invalidEmail: 'Escribe un correo válido.',
            passwordTooShort: (min) => `Usa al menos ${min} caracteres.`,
            passwordMismatch: 'Las contraseñas no coinciden.',
          }}
        />
      </Invitation>
      <Invitation
        status="expired"
        title="Invitación"
        unavailable={{
          title: 'Esta invitación venció',
          description: 'Pide a quien te invitó que te envíe una nueva.',
        }}
      />
    </Modes>
  ),
};
