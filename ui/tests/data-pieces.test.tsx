import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataState, FilterToolbar, ResponsiveTabs } from '@/.';

const messages = {
  loadingLabel: 'Cargando',
  error: { title: 'Falló', action: <button type="button">Reintentar</button> },
  empty: { title: 'Vacío', description: 'Crea uno' },
};

describe('DataState', () => {
  it('switches between loading, error, empty and the data', () => {
    const { rerender, container } = render(<DataState status="loading" {...messages} />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    rerender(<DataState status="error" {...messages} />);
    expect(screen.getByText('Falló')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    rerender(<DataState status="empty" {...messages} />);
    expect(screen.getByText('Crea uno')).toBeInTheDocument();
    rerender(
      <DataState status="ready" {...messages}>
        datos
      </DataState>,
    );
    expect(container).toHaveTextContent('datos');
    expect(container.querySelector('.w-data-state')).toBeNull();
  });

  it('shows a custom loading view', () => {
    render(<DataState status="loading" {...messages} loading={<span>esqueleto</span>} />);
    expect(screen.getByText('esqueleto')).toBeInTheDocument();
  });
});

describe('FilterToolbar', () => {
  it('renders only the parts given and clears', () => {
    const onClear = vi.fn();
    const { container, rerender } = render(<FilterToolbar label="Filtros" search="s" />);
    expect(screen.getByRole('toolbar', { name: 'Filtros' })).toBeInTheDocument();
    expect(container.querySelector('.w-filter-toolbar__end')).toBeNull();
    rerender(
      <FilterToolbar
        label="Filtros"
        filters="f"
        view="v"
        actions="a"
        summary="3 resultados"
        onClear={onClear}
        clearLabel="Quitar filtros"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect(onClear).toHaveBeenCalled();
    expect(screen.getByText('3 resultados')).toBeInTheDocument();
  });
});

describe('ResponsiveTabs', () => {
  it('keeps the tabs and the picker on the same value', () => {
    const onValueChange = vi.fn();
    render(
      <ResponsiveTabs
        label="Secciones"
        pickerLabel="Sección"
        onValueChange={onValueChange}
        items={[
          { value: 'a', label: 'Uno', icon: 'house', content: 'panel uno' },
          { value: 'b', label: 'Dos', icon: 'users', content: 'panel dos' },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Dos' }));
    expect(onValueChange).toHaveBeenCalledWith('b');
    expect(screen.getByText('panel dos')).toBeVisible();
  });
});
