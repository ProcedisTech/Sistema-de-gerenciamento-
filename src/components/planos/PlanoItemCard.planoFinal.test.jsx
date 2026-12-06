// Perfil do paciente v3 (P4): plano concluído ou encerrado é estado final — sem Iniciar, sem Agendar retorno, sem seleção.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PlanoItemCard } from './PlanoItemCard.jsx';
import { PlanoVisitasTimeline } from './PlanoVisitasTimeline.jsx';

vi.mock('../hooks/useFusoClinica.js', () => ({
  useFusoClinica: () => ({ fuso: 'America/Sao_Paulo' }),
}));
vi.mock('../hooks/useAgoraDaClinica.js', () => ({
  useAgoraDaClinica: () => ({ hojeIso: '2026-11-16', fuso: 'America/Sao_Paulo' }),
}));
vi.mock('../patients/galeria/GaleriaMapaThumb.jsx', () => ({
  GaleriaMapaThumb: () => <div data-testid="galeria-mapa-thumb" />,
}));

const pendente = { id: 'it-1', catalogoNome: 'Toxina', statusItem: 'planejado', valorOrcado: 100 };
const realizado = {
  id: 'it-2',
  catalogoNome: 'Preenchimento',
  statusItem: 'finalizado',
  realizadoEm: '2026-11-10T14:00:00Z',
  horaRealizacao: '2026-11-10T14:00:00Z',
};

function renderCard(item, statusCodigo) {
  return render(
    <PlanoItemCard
      item={item}
      plano={{ id: 'p1', titulo: 'Plano', statusCodigo }}
      visitaLabel="Visita 1"
      canBaixa
      selecionavel
      onAgendarRetornoItem={() => {}}
      onIniciarAtendimento={() => {}}
    />,
  );
}

describe('PlanoItemCard — plano em estado final (P4)', () => {
  it.each(['concluido', 'encerrado'])('plano %s: item pendente sem Iniciar e sem seleção', (status) => {
    renderCard(pendente, status);
    expect(screen.queryByRole('button', { name: /Iniciar/ })).toBeNull();
    expect(screen.queryByLabelText('Selecionar procedimento')).toBeNull();
  });

  it.each(['concluido', 'encerrado'])('plano %s: item realizado sem Agendar retorno', (status) => {
    renderCard(realizado, status);
    expect(screen.queryByTitle('Agendar retorno')).toBeNull();
  });

  it('plano ativo continua com Iniciar, seleção e Agendar retorno', () => {
    const { unmount } = renderCard(pendente, 'ativo');
    expect(screen.getByRole('button', { name: /Iniciar/ })).not.toBeNull();
    expect(screen.getByLabelText('Selecionar procedimento')).not.toBeNull();
    unmount();
    renderCard(realizado, 'ativo');
    expect(screen.getByTitle('Agendar retorno')).not.toBeNull();
  });

  it('item realizado: sem riscado e sem "Realizado em"; a hora curta fica no selo', () => {
    renderCard(realizado, 'ativo');
    expect(screen.getByText('Preenchimento').className).not.toContain('line-through');
    expect(screen.queryByText(/Realizado em/)).toBeNull();
    expect(screen.getByText(/· 11:00$/)).not.toBeNull();
  });
});

describe('PlanoVisitasTimeline — dica de "Agendar juntos" (P4)', () => {
  const plano = (statusCodigo) => ({ id: 'p1', statusCodigo, criadoEm: '2026-11-01T12:00:00Z', itens: [pendente] });

  it('aparece no plano ativo', () => {
    render(<PlanoVisitasTimeline plano={plano('ativo')} fotosDoPlano={[]} />);
    expect(screen.getByText(/Toque em dois ou mais procedimentos/)).not.toBeNull();
  });

  it.each(['concluido', 'encerrado'])('some no plano %s', (status) => {
    render(<PlanoVisitasTimeline plano={plano(status)} fotosDoPlano={[]} />);
    expect(screen.queryByText(/Toque em dois ou mais procedimentos/)).toBeNull();
  });
});
