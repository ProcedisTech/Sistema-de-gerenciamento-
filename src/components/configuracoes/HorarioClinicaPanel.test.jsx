import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { HorarioClinicaPanel } from './HorarioClinicaPanel';

const api = vi.hoisted(() => ({
  buscar: vi.fn(),
  atualizar: vi.fn(),
}));
const avisos = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}));
const papel = vi.hoisted(() => ({ isDono: true }));

vi.mock('../../services/api.js', () => ({
  organizacoesHorariosApi: {
    buscar: (...args) => api.buscar(...args),
    atualizar: (...args) => api.atualizar(...args),
  },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
}));

vi.mock('../../contexts/OrgContext.jsx', () => ({
  useOrg: () => ({ orgId: 'test-org-123' }),
}));

vi.mock('../../hooks/usePapel.js', () => ({
  usePapel: () => ({ isDono: papel.isDono }),
}));

vi.mock('../../contexts/useToast.js', () => ({
  useToast: () => ({ success: avisos.success, error: avisos.error }),
}));

beforeEach(() => {
  papel.isDono = true;
  api.buscar.mockReset().mockResolvedValue([]);
  api.atualizar.mockReset().mockResolvedValue({});
  avisos.success.mockReset();
  avisos.error.mockReset();
});

function segundaAberta() {
  return [{ id: 'seg', diaSemana: 1, horaInicio: '08:00:00', horaFim: '18:00:00', ativo: true }];
}

it('Dono salva segunda e terça sem id e limpa o sujo', async () => {
  api.buscar.mockResolvedValue(segundaAberta());
  const onDirtyChange = vi.fn();
  const onDisponibilidadeInvalidate = vi.fn();
  render(
    <React.StrictMode>
      <HorarioClinicaPanel
        onDirtyChange={onDirtyChange}
        onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
      />
    </React.StrictMode>,
  );
  await waitFor(() => expect(api.buscar).toHaveBeenCalledWith('test-org-123'));
  expect(screen.queryByRole('radio')).toBeNull();
  const salvar = await screen.findByRole('button', { name: 'Salvar' });
  expect(salvar).toBeDisabled();
  fireEvent.click(screen.getByRole('switch', { name: 'Terça-feira inativo' }));
  await waitFor(() => expect(salvar).toBeEnabled());
  fireEvent.click(salvar);
  await waitFor(() =>
    expect(api.atualizar).toHaveBeenCalledWith('test-org-123', [
      { diaSemana: 1, horaInicio: '08:00', horaFim: '18:00' },
      { diaSemana: 2, horaInicio: '08:00', horaFim: '18:00' },
    ]),
  );
  expect(onDisponibilidadeInvalidate).toHaveBeenCalledWith({ scope: 'all' });
  expect(avisos.success).toHaveBeenCalledWith('Configurações salvas');
  await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
  expect(onDirtyChange).toHaveBeenCalledWith(true);
});

it('não-Dono vê a faixa, não habilita Salvar e não chama a API', async () => {
  papel.isDono = false;
  api.buscar.mockResolvedValue(segundaAberta());
  render(<HorarioClinicaPanel />);
  await waitFor(() => expect(api.buscar).toHaveBeenCalled());
  expect(await screen.findByRole('status')).toHaveTextContent('Exclusivo do Dono');
  expect(screen.getByRole('status')).toHaveTextContent(
    'Apenas o Dono da clínica pode alterar os horários gerais de funcionamento.',
  );
  const salvar = screen.getByRole('button', { name: 'Salvar' });
  expect(salvar).toBeDisabled();
  expect(salvar).toHaveAttribute('title', 'Apenas o Dono da clínica pode salvar');
  const props = Object.keys(salvar).find((nome) => nome.startsWith('__reactProps'));
  salvar[props].onClick();
  expect(api.atualizar).not.toHaveBeenCalled();
  expect(avisos.error).toHaveBeenCalledWith(
    'Apenas o Dono da clínica pode salvar alterações gerais de horário',
  );
});

it('falha de carga avisa e Tentar novamente mostra a segunda', async () => {
  api.buscar.mockRejectedValueOnce(new Error('Falha ao carregar horários'));
  api.buscar.mockResolvedValueOnce(segundaAberta());
  render(<HorarioClinicaPanel />);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Não foi possível carregar os horários de funcionamento da clínica.',
  );
  expect(screen.getByTestId('horario-clinica-load-error')).toBeTruthy();
  expect(avisos.error).toHaveBeenCalledWith('Falha ao carregar horários');
  expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  const antes = api.buscar.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(api.buscar.mock.calls.length).toBeGreaterThan(antes));
  expect(await screen.findByRole('switch', { name: 'Segunda-feira ativo' })).toBeTruthy();
});

it('falha ao salvar guarda o rascunho e a segunda tentativa limpa', async () => {
  api.buscar.mockResolvedValue(segundaAberta());
  api.atualizar.mockRejectedValueOnce(new Error('Falha temporária'));
  const onDirtyChange = vi.fn();
  render(<HorarioClinicaPanel onDirtyChange={onDirtyChange} />);
  await screen.findByRole('switch', { name: 'Terça-feira inativo' });
  fireEvent.click(screen.getByRole('switch', { name: 'Terça-feira inativo' }));
  const salvar = screen.getByRole('button', { name: 'Salvar' });
  await waitFor(() => expect(salvar).toBeEnabled());
  fireEvent.click(salvar);
  await waitFor(() => expect(avisos.error).toHaveBeenCalledWith('Falha temporária'));
  expect(screen.getByRole('switch', { name: 'Terça-feira ativo' })).toBeTruthy();
  expect(screen.getByText('Alterações não salvas')).toBeTruthy();
  await waitFor(() => expect(salvar).toBeEnabled());
  api.atualizar.mockResolvedValueOnce({});
  fireEvent.click(salvar);
  await waitFor(() => expect(avisos.success).toHaveBeenCalledWith('Configurações salvas'));
  expect(screen.queryByText('Alterações não salvas')).toBeNull();
  await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
});
import { estaTravado, liberar, travar } from '../../pwa/travaAtualizacao.js';

it('PWA: ficar sujo trava a atualização com o motivo "horario" e desmontar libera', async () => {
  const { unmount } = render(<HorarioClinicaPanel onDirtyChange={vi.fn()} onDisponibilidadeInvalidate={vi.fn()} />);
  await screen.findByRole('button', { name: 'Salvar' });
  expect(estaTravado()).toBe(false);
  fireEvent.click(screen.getByRole('switch', { name: 'Terça-feira inativo' }));
  await waitFor(() => expect(estaTravado()).toBe(true));
  // O motivo certo: soltar só 'horario' destrava (ninguém mais segura).
  unmount();
  expect(estaTravado()).toBe(false);
});

it('PWA: o motivo da trava é exatamente "horario" (outro motivo segurado de fora não é solto)', async () => {
  // Fase A: segura 'ficha' de fora; o painel não pode soltá-lo ao desmontar.
  travar('ficha');
  let r = render(<HorarioClinicaPanel onDirtyChange={vi.fn()} onDisponibilidadeInvalidate={vi.fn()} />);
  await screen.findByRole('button', { name: 'Salvar' });
  fireEvent.click(screen.getByRole('switch', { name: 'Terça-feira inativo' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).not.toBeDisabled());
  r.unmount();
  expect(estaTravado()).toBe(true);
  liberar('ficha');
  // Fase B: segura 'horario' de fora; o painel sujo, ao desmontar, solta exatamente esse motivo.
  travar('horario');
  r = render(<HorarioClinicaPanel onDirtyChange={vi.fn()} onDisponibilidadeInvalidate={vi.fn()} />);
  await screen.findByRole('button', { name: 'Salvar' });
  fireEvent.click(screen.getByRole('switch', { name: 'Terça-feira inativo' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Salvar' })).not.toBeDisabled());
  r.unmount();
  expect(estaTravado()).toBe(false);
});
