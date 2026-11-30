import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import '@testing-library/jest-dom';
import NotificacoesView from './NotificacoesView.jsx';

const apiFalsa = vi.hoisted(() => ({
  contarNaoLidas: vi.fn(),
  listar: vi.fn(),
  marcarLida: vi.fn(),
}));

vi.mock('../../services/api.js', () => ({ notificacoesApi: apiFalsa }));
vi.mock('../../contexts/useToast.js', () => ({ useToast: () => ({ error: vi.fn() }) }));
vi.mock('../hooks/useFusoClinica.js', () => ({
  useFusoClinica: () => ({ fuso: 'America/Sao_Paulo' }),
}));

const transferencia = (extra = {}) => ({
  id: 7,
  tipo: 'agenda_profissional_transferido',
  lida: false,
  criadoEm: new Date().toISOString(),
  payload: {
    pacienteNome: 'Ana Souza',
    dataAgendamento: '2026-03-15',
    horaInicio: '09:30',
    procedimentoNome: 'Limpeza',
    profissionalAnteriorNome: 'Dr. Bruno',
    profissionalNovoNome: 'Dra. Carla',
    motivo: 'Férias do titular',
  },
  ...extra,
});

async function abrir(item, props = {}) {
  apiFalsa.contarNaoLidas.mockResolvedValue({ count: item.lida ? 0 : 1 });
  apiFalsa.listar.mockResolvedValue({ content: [item] });
  render(<NotificacoesView {...props} />);
  const mensagem = await screen.findByText(/transferido de Dr\. Bruno para Dra\. Carla/);
  return mensagem;
}

describe('NotificacoesView: card de transferência', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiFalsa.marcarLida.mockResolvedValue({});
  });

  it('mostra mensagem, motivo e o ícone de troca dentro do card', async () => {
    const mensagem = await abrir(transferencia());
    expect(mensagem).toHaveTextContent('Agendamento de Ana Souza em 15/03 às 09:30 (Limpeza)');
    expect(screen.getByText('Motivo: Férias do titular')).toBeInTheDocument();
    const card = mensagem.closest('button');
    expect(card.querySelector('svg.lucide-arrow-left-right')).not.toBeNull();
  });

  it('sem motivo no payload, não desenha o chip de motivo', async () => {
    const item = transferencia();
    item.payload.motivo = '   ';
    await abrir(item);
    expect(screen.queryByText(/^Motivo:/)).toBeNull();
  });

  it('clique em não lida chama marcarLida, avisa o pai e vai para a agenda', async () => {
    const aoMudar = vi.fn();
    const irAgenda = vi.fn();
    const irCatalogo = vi.fn();
    const mensagem = await abrir(transferencia(), {
      onNotificacoesChanged: aoMudar,
      onNavigateToAgenda: irAgenda,
      onNavigateToCatalogo: irCatalogo,
    });
    fireEvent.click(mensagem);
    await waitFor(() => expect(irAgenda).toHaveBeenCalledTimes(1));
    expect(apiFalsa.marcarLida).toHaveBeenCalledWith(7);
    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(irCatalogo).not.toHaveBeenCalled();
  });

  it('clique em já lida só navega, sem chamar marcarLida', async () => {
    const irAgenda = vi.fn();
    const mensagem = await abrir(transferencia({ lida: true }), { onNavigateToAgenda: irAgenda });
    fireEvent.click(mensagem);
    await waitFor(() => expect(irAgenda).toHaveBeenCalledTimes(1));
    expect(apiFalsa.marcarLida).not.toHaveBeenCalled();
  });
});
