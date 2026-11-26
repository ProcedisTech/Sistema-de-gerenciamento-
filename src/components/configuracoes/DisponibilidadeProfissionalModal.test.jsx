import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import DisponibilidadeProfissionalModal from './DisponibilidadeProfissionalModal';

const api = vi.hoisted(() => ({ buscar: vi.fn(), atualizar: vi.fn() }));
const avisos = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const papel = vi.hoisted(() => ({ isDono: true }));

vi.mock('../../services/api.js', () => ({
  disponibilidadeApi: {
    buscar: (...args) => api.buscar(...args),
    atualizar: (...args) => api.atualizar(...args),
  },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
}));

vi.mock('../../hooks/usePapel.js', () => ({
  usePapel: () => ({ isDono: papel.isDono }),
}));

vi.mock('../../contexts/useToast.js', () => ({
  useToast: () => ({ success: avisos.success, error: avisos.error }),
}));

beforeEach(() => {
  papel.isDono = true;
  api.buscar.mockReset().mockResolvedValue({ seguirHorarioClinica: true, turnos: [], gradeClinica: [] });
  api.atualizar.mockReset().mockResolvedValue({});
  avisos.success.mockReset();
  avisos.error.mockReset();
});

function gradeSegunda(inicio, fim) {
  return [{ diaSemana: 1, horaInicio: inicio, horaFim: fim, ativo: true }];
}

function abrir(extra = {}) {
  const onClose = extra.onClose || vi.fn();
  const onSaved = extra.onSaved || vi.fn();
  const Moldura = extra.estrito ? React.StrictMode : React.Fragment;
  const view = render(
    <Moldura>
      <DisponibilidadeProfissionalModal
        tipoOrg="clinica"
        roleUserId={extra.roleUserId || 'own'}
        nome={extra.nome}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Moldura>,
  );
  return { ...view, onClose, onSaved };
}

async function esperarBusca(id = 'own') {
  await waitFor(() => expect(api.buscar).toHaveBeenCalledWith(id));
  return screen.findByRole('button', { name: 'Salvar' });
}

it('salva com seguir ligado e chama onSaved antes de onClose', async () => {
  const ordem = [];
  abrir({
    estrito: true,
    onSaved: () => ordem.push('saved'),
    onClose: () => ordem.push('close'),
  });
  await esperarBusca();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(api.atualizar).toHaveBeenCalledWith('own', { seguirHorarioClinica: true, turnos: [] }),
  );
  expect(ordem).toEqual(['saved', 'close']);
});

it('seguir ligado mostra a grade da clínica e grava seguir verdadeiro', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: true,
    turnos: [],
    gradeClinica: gradeSegunda('08:00', '18:00'),
  });
  abrir();
  await esperarBusca();
  expect(screen.getByText('Segue o horário de funcionamento da clínica')).toBeTruthy();
  expect(screen.getByText('Grade da clínica (somente leitura)')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(api.atualizar).toHaveBeenCalledWith('own', { seguirHorarioClinica: true, turnos: [] }),
  );
});

it('não-Dono com turno fora da grade não grava', async () => {
  papel.isDono = false;
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '07:00', horaFim: '12:00', ativo: true }],
    gradeClinica: gradeSegunda('08:00', '18:00'),
  });
  abrir({ roleUserId: 'prof-2' });
  await esperarBusca('prof-2');
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(avisos.error).toHaveBeenCalledWith(expect.stringContaining('está fora do horário de funcionamento da clínica')),
  );
  expect(api.atualizar).not.toHaveBeenCalled();
});

it('Dono grava o turno fora da grade como exceção', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '07:00', horaFim: '12:00', ativo: true }],
    gradeClinica: gradeSegunda('08:00', '18:00'),
  });
  abrir({ roleUserId: 'prof-dono' });
  await esperarBusca('prof-dono');
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(avisos.success).toHaveBeenCalledWith('Disponibilidade salva (com exceções de atendimento)'));
  expect(api.atualizar).toHaveBeenCalledWith('prof-dono', {
    seguirHorarioClinica: false,
    turnos: [{ id: null, diaSemana: 1, horaInicio: '07:00', horaFim: '12:00', ativo: true }],
  });
});

it('fecha pelo fundo e pelo Escape, e o clique interno não fecha', async () => {
  const { onClose } = abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('dialog', { name: 'Disponibilidade do profissional' }));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTestId('disponibilidade-backdrop'));
  expect(onClose).toHaveBeenCalledTimes(1);
  onClose.mockClear();
  abrir();
  await screen.findByRole('button', { name: 'Salvar' });
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('durante a gravação trava o fechar e a falha não chama os callbacks', async () => {
  let rejeitar;
  api.atualizar.mockImplementation(() => new Promise((_, falha) => { rejeitar = falha; }));
  const { onClose, onSaved } = abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  const salvando = await screen.findByRole('button', { name: 'Salvando...' });
  expect(salvando).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Fechar' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Fechar disponibilidade' })).toBeDisabled();
  fireEvent.click(screen.getByTestId('disponibilidade-backdrop'));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).not.toHaveBeenCalled();
  rejeitar(new Error('Falha ao gravar'));
  await waitFor(() => expect(avisos.error).toHaveBeenCalledWith('Falha ao gravar'));
  expect(onSaved).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
});

it('horário 18:00–08:00 impede gravar', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '18:00', horaFim: '08:00', ativo: true }],
    gradeClinica: [],
  });
  abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(avisos.error).toHaveBeenCalledWith('Horário final deve ser depois do horário inicial'),
  );
  expect(api.atualizar).not.toHaveBeenCalled();
});

it('volta só os turnos ativos, sem id', async () => {
  api.buscar.mockResolvedValue([
    { id: 'a', diaSemana: 1, horaInicio: '08:00:00', horaFim: '12:00:00', ativo: true },
    { id: 'b', diaSemana: 3, horaInicio: '13:00:00', horaFim: '18:00:00', ativo: false },
    { id: 'c', diaSemana: 4, horaInicio: '09:00:00', horaFim: '11:00:00', ativo: true },
  ]);
  abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(api.atualizar).toHaveBeenCalledWith('own', {
      seguirHorarioClinica: false,
      turnos: [
        { id: null, diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', ativo: true },
        { id: null, diaSemana: 4, horaInicio: '09:00', horaFim: '11:00', ativo: true },
      ],
    }),
  );
});

it('ordena as chaves de segunda a domingo e o segundo turno começa 14:00', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [
      { diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', ativo: true },
      { diaSemana: 1, horaInicio: '14:00', horaFim: '18:00', ativo: true },
    ],
    gradeClinica: [],
  });
  abrir();
  await esperarBusca();
  const chaves = screen.getAllByRole('switch').map((el) => el.getAttribute('aria-label'));
  expect(chaves).toEqual([
    'Seguir o horário da clínica',
    'Segunda-feira ativo',
    'Terça-feira inativo',
    'Quarta-feira inativo',
    'Quinta-feira inativo',
    'Sexta-feira inativo',
    'Sábado inativo',
    'Domingo inativo',
  ]);
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.getByLabelText('Segunda-feira, início do turno 2')).toHaveValue('14:00');
});

it('desativar segunda e ativar domingo grava a carga plana sem id antigo', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [
      { id: 'velho', diaSemana: 1, horaInicio: '09:00', horaFim: '12:00', ativo: true },
      { id: 'velho-2', diaSemana: 2, horaInicio: '09:00', horaFim: '12:00', ativo: true },
    ],
    gradeClinica: [],
  });
  abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('switch', { name: 'Segunda-feira ativo' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Domingo inativo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
  const corpo = api.atualizar.mock.calls.at(-1)[1];
  expect(corpo.turnos.every((turno) => turno.id == null)).toBe(true);
  expect(corpo.turnos.map((turno) => turno.diaSemana)).toEqual([0, 2]);
});

it('adiciona o almoço e o terceiro turno', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '08:00', horaFim: '18:00', ativo: true }],
    gradeClinica: [],
  });
  abrir();
  await esperarBusca();
  const adicionar = screen.getAllByRole('button', { name: 'Adicionar turno' })[0];
  fireEvent.click(adicionar);
  fireEvent.click(screen.getAllByRole('button', { name: 'Adicionar turno' })[0]);
  expect(screen.getAllByLabelText(/Segunda-feira, início do turno/).length).toBe(3);
});

it('copiar para todos replica o dia', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', ativo: true }],
    gradeClinica: [],
  });
  abrir();
  await esperarBusca();
  fireEvent.click(screen.getAllByRole('button', { name: 'Copiar para todos' })[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Confirmar cópia' }));
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
  const dias = api.atualizar.mock.calls.at(-1)[1].turnos.map((turno) => turno.diaSemana);
  expect(dias).toEqual([0, 1, 2, 3, 4, 5, 6]);
});

it('sobreposição bloqueia e horário contíguo grava', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [
      { diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', ativo: true },
      { diaSemana: 1, horaInicio: '11:00', horaFim: '15:00', ativo: true },
    ],
    gradeClinica: [],
  });
  abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(avisos.error).toHaveBeenCalledWith('Os turnos de um mesmo dia não podem se sobrepor'),
  );
  expect(api.atualizar).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Segunda-feira, início do turno 2'), { target: { value: '12:00' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
});

it('no terceiro turno o botão trava e o Escape da cópia não fecha o modal', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [
      { diaSemana: 1, horaInicio: '08:00', horaFim: '10:00', ativo: true },
      { diaSemana: 1, horaInicio: '11:00', horaFim: '13:00', ativo: true },
      { diaSemana: 1, horaInicio: '14:00', horaFim: '16:00', ativo: true },
    ],
    gradeClinica: [],
  });
  const { onClose } = abrir();
  await esperarBusca();
  const limite = screen.getAllByRole('button', { name: 'Limite de horários atingido' })[0];
  expect(limite).toBeDisabled();
  fireEvent.click(screen.getAllByRole('button', { name: 'Copiar para todos' })[0]);
  expect(screen.getByRole('heading', { name: 'Copiar horário para todos os dias' })).toBeTruthy();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('heading', { name: 'Copiar horário para todos os dias' })).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});

it('Dono vê a faixa de sábado fechado e salva como exceção', async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 6, horaInicio: '08:00', horaFim: '12:00', ativo: true }],
    gradeClinica: gradeSegunda('08:00', '18:00'),
  });
  abrir();
  await esperarBusca();
  expect(screen.getByTestId('alerta-dia-fechado-6')).toBeTruthy();
  expect(screen.getByTestId('aviso-excecao-clinica')).toHaveTextContent('Aviso: Horário extraordinário');
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(avisos.success).toHaveBeenCalledWith('Disponibilidade salva (com exceções de atendimento)'),
  );
});

it('não-Dono vê o turno fora e o clique em Salvar não grava', async () => {
  papel.isDono = false;
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '07:00', horaFim: '12:00', ativo: true }],
    gradeClinica: gradeSegunda('08:00', '18:00'),
  });
  abrir({ roleUserId: 'colab-1' });
  await esperarBusca('colab-1');
  expect(screen.getByTestId('alerta-turno-fora-1-0')).toBeTruthy();
  expect(screen.getByTestId('bloqueio-clinica-fechada')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(avisos.error).toHaveBeenCalled());
  expect(api.atualizar).not.toHaveBeenCalled();
});

it('sem dia ativo pede para ligar um dia ou seguir a clínica', async () => {
  api.buscar.mockResolvedValue({ seguirHorarioClinica: false, turnos: [], gradeClinica: [] });
  abrir();
  await esperarBusca();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() =>
    expect(avisos.error).toHaveBeenCalledWith(
      "Ative ao menos um dia de atendimento ou marque 'Seguir o horário da clínica'",
    ),
  );
  expect(api.atualizar).not.toHaveBeenCalled();
});

it('turno dentro das janelas contíguas não mostra faixa e grava', async () => {
  papel.isDono = false;
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: false,
    turnos: [{ diaSemana: 1, horaInicio: '10:00', horaFim: '15:00', ativo: true }],
    gradeClinica: [
      { diaSemana: 1, horaInicio: '08:00', horaFim: '12:00', ativo: true },
      { diaSemana: 1, horaInicio: '12:00', horaFim: '18:00', ativo: true },
    ],
  });
  abrir({ roleUserId: 'colab-contiguo' });
  await esperarBusca('colab-contiguo');
  expect(screen.queryByTestId('bloqueio-clinica-fechada')).toBeNull();
  expect(screen.queryByTestId('aviso-excecao-clinica')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
  await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
});

it('falha de busca esconde Salvar e Tentar novamente recarrega', async () => {
  api.buscar.mockRejectedValueOnce(new Error('sem rede'));
  api.buscar.mockResolvedValueOnce({ seguirHorarioClinica: true, turnos: [], gradeClinica: [] });
  abrir();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Não foi possível carregar a disponibilidade do profissional.',
  );
  expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull();
  const antes = api.buscar.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(api.buscar.mock.calls.length).toBeGreaterThan(antes));
  expect(await screen.findByRole('button', { name: 'Salvar' })).toBeTruthy();
});
