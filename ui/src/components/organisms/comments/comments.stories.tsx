import type { Meta, StoryObj } from '@storybook/react-vite';
import { Badge } from '@/components/atoms/badge/badge';
import { Text } from '@/components/atoms/text/text';
import { Modes } from '@/components/story-kit';
import { Comments, type CommentItem } from '@/components/organisms/comments/comments';
import { Prose } from '@/components/organisms/prose/prose';

const meta = { title: 'Organisms/Comments', component: Comments } satisfies Meta<typeof Comments>;
export default meta;
type Story = StoryObj;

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
export const Default: Story = {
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
