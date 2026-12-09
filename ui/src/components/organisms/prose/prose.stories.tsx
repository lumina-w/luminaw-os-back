import type { Meta, StoryObj } from '@storybook/react-vite';
import { Modes } from '@/components/story-kit';
import { Prose } from '@/components/organisms/prose/prose';

const meta = { title: 'Organisms/Prose', component: Prose } satisfies Meta<typeof Prose>;
export default meta;
type Story = StoryObj;

/** Long-form typography: headings, lists, quotes, code, tables and rules. */
export const Default: Story = {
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
