import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Composer } from '@/components/molecules/composer/composer';
import {
  Conversation,
  type ConversationMessage,
} from '@/components/organisms/conversation/conversation';
import { Modes } from '@/components/story-kit';

const initial: ConversationMessage[] = [
  {
    id: '1',
    author: 'Agente de ventas',
    time: '10:00',
    body: 'Encontré tres prospectos nuevos en finanzas.',
  },
  {
    id: '2',
    author: 'Ana',
    own: true,
    time: '10:02',
    body: 'Prepárales el primer correo.',
    status: 'Enviado',
  },
];

function Example() {
  const [messages, setMessages] = useState(initial);
  return (
    <Conversation
      label="Conversación con el agente de ventas"
      messages={messages}
      typing="El agente está escribiendo"
      composer={
        <Composer
          label="Mensaje"
          sendLabel="Enviar mensaje"
          emptyReason="Escribe un mensaje primero"
          placeholder="Escribe al agente"
          onSend={(text) =>
            setMessages([
              ...messages,
              {
                id: String(messages.length + 1),
                author: 'Ana',
                own: true,
                time: 'Ahora',
                body: text,
              },
            ])
          }
        />
      }
    />
  );
}

const meta = {
  title: 'Organisms/Conversation',
  component: Conversation,
  args: { label: 'Conversación', messages: initial },
} satisfies Meta<typeof Conversation>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Enter sends; Shift+Enter starts a new line. */
export const Default: Story = {
  render: () => (
    <Modes>
      <Example />
    </Modes>
  ),
};
