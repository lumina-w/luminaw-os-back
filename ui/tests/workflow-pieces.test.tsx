import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ApprovalItem,
  BarChart,
  CohortGrid,
  Composer,
  Conversation,
  LineChart,
  NotificationList,
  Sparkline,
  StageBoard,
  Timeline,
} from '@/.';

describe('StageBoard', () => {
  it('moves a card by drop and lists columns', () => {
    const onMove = vi.fn();
    const { container } = render(
      <StageBoard
        label="Embudo"
        onMove={onMove}
        columns={[
          { id: 'a', title: 'Nuevo', cards: [{ id: 'x', name: 'X', content: 'tarjeta' }] },
          { id: 'b', title: 'Cerrado', cards: [], empty: 'Vacío' },
        ]}
      />,
    );
    expect(screen.getByRole('region', { name: 'Embudo' })).toBeInTheDocument();
    expect(screen.getByText('Vacío')).toBeInTheDocument();
    const target = screen.getByRole('region', { name: 'Cerrado' });
    fireEvent.dragOver(target, { dataTransfer: { getData: () => 'x' } });
    expect(container.querySelector('.w-stage-board__column--over')).not.toBeNull();
    fireEvent.drop(target, { dataTransfer: { getData: () => 'x' } });
    expect(onMove).toHaveBeenCalledWith('x', 'b');
  });

  it('offers a move menu when labelled', () => {
    render(
      <StageBoard
        label="Embudo"
        onMove={() => {}}
        moveLabel={(card) => `Mover ${card.name}`}
        moveToLabel={(column) => `A ${column.title}`}
        columns={[
          { id: 'a', title: 'Nuevo', cards: [{ id: 'x', name: 'X', content: 'tarjeta' }] },
          { id: 'b', title: 'Cerrado', cards: [] },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Mover X' })).toBeInTheDocument();
  });
});

describe('Timeline, Conversation and Composer', () => {
  it('lists events with their time', () => {
    render(
      <Timeline
        label="Historial"
        items={[
          {
            id: '1',
            title: 'Abierto',
            time: '10:00',
            dateTime: '2026-12-09T10:00',
            tone: 'danger',
            icon: 'warning',
            actor: 'Ana',
            description: 'Caída',
          },
        ]}
      />,
    );
    expect(screen.getByRole('list', { name: 'Historial' })).toBeInTheDocument();
    expect(screen.getByText('10:00').closest('time')).toHaveAttribute(
      'datetime',
      '2026-12-09T10:00',
    );
  });

  it('shows messages and sends with Enter', () => {
    const onSend = vi.fn();
    const { container } = render(
      <Conversation
        label="Chat"
        messages={[
          { id: '1', author: 'Agente', time: '1', body: 'Hola' },
          { id: '2', author: 'Ana', own: true, time: '2', body: 'Hola', status: 'Enviado' },
        ]}
        typing="Escribiendo"
        composer={
          <Composer label="Mensaje" sendLabel="Enviar" emptyReason="Escribe algo" onSend={onSend} />
        }
      />,
    );
    expect(screen.getByRole('log')).toBeInTheDocument();
    expect(container.querySelector('.w-conversation__message--own')).not.toBeNull();
    const field = screen.getByRole('textbox', { name: 'Mensaje' });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: ' listo ' } });
    fireEvent.keyDown(field, { key: 'Enter', shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onSend).toHaveBeenCalledWith('listo');
    expect(field).toHaveValue('');
  });

  it('shows the empty state without messages', () => {
    render(<Conversation label="Chat" messages={[]} empty={<p>Sin mensajes</p>} />);
    expect(screen.getByText('Sin mensajes')).toBeInTheDocument();
  });
});

describe('ApprovalItem and NotificationList', () => {
  it('approves and rejects while pending', () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const { rerender } = render(
      <ApprovalItem
        title="Gasto"
        pending
        approveLabel="Aprobar"
        rejectLabel="Rechazar"
        onApprove={onApprove}
        onReject={onReject}
        summary="Licencia"
        meta="$1"
        requester="Ana"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rechazar' }));
    expect(onApprove).toHaveBeenCalled();
    expect(onReject).toHaveBeenCalled();
    rerender(
      <ApprovalItem
        title="Gasto"
        pending={false}
        status="Aprobada"
        approveLabel="Aprobar"
        rejectLabel="Rechazar"
      />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Aprobada')).toBeInTheDocument();
  });

  it('opens notifications and marks unread ones for screen readers', () => {
    const onOpen = vi.fn();
    render(
      <NotificationList
        label="Avisos"
        unreadLabel="Sin leer"
        urgentLabel="Urgente"
        onOpen={onOpen}
        items={[
          { id: '1', title: 'Uno', time: 'ahora', unread: true, urgent: true },
          { id: '2', title: 'Dos', time: 'ayer', href: '#2' },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Sin leer.*Urgente.*Uno/ }));
    expect(onOpen).toHaveBeenCalledWith('1');
    expect(screen.getByRole('link', { name: /Dos/ })).toHaveAttribute('href', '#2');
  });
});

describe('Charts', () => {
  const props = {
    label: 'Ingresos',
    categoryLabel: 'Mes',
    categories: ['Ene', 'Feb'],
    series: [
      { id: 'a', label: 'A', values: [1, -2] },
      { id: 'b', label: 'B', values: [3, 4], tone: 3 as const },
    ],
  };

  it('draws lines and bars with a data table', () => {
    const { container } = render(
      <>
        <LineChart {...props} area />
        <BarChart {...props} stacked formatValue={(v) => `${v}u`} />
        <BarChart {...props} />
      </>,
    );
    expect(container.querySelectorAll('polyline')).toHaveLength(2);
    expect(container.querySelectorAll('rect')).toHaveLength(8);
    expect(screen.getAllByRole('table')).toHaveLength(3);
    expect(screen.getAllByText('4u').length).toBeGreaterThan(0);
    expect(container.querySelector('.w-chart__zero')).not.toBeNull();
  });

  it('draws a sparkline and a cohort grid', () => {
    const { container } = render(
      <>
        <Sparkline values={[1, 2, 3]} label="Al alza" />
        <Sparkline values={[2]} label="Plano" tone={2} />
        <CohortGrid
          label="Retención"
          cohortLabel="Cohorte"
          sizeLabel="Cuentas"
          periods={['M0', 'M1']}
          rows={[{ label: 'Sep', size: 3, values: [1, null] }]}
        />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Al alza' })).toBeInTheDocument();
    expect(screen.getByText('100%')).toHaveStyle({ '--level': '100%' });
    expect(container.querySelector('.w-cohort-grid__cell--none')).not.toBeNull();
  });
});
