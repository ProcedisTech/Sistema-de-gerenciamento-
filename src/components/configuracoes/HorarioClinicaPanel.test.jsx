import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { estaTravado, liberar, travar } from '../../pwa/travaAtualizacao.js';
import { HorarioClinicaPanel } from './HorarioClinicaPanel';

const dubles = vi.hoisted(() => ({
  // referências estáveis: o efeito de carga depende de toast.error
  toast: { success: vi.fn(), error: vi.fn() },
  org: { orgId: 'test-org-123' },
  sessao: { dono: true },
  buscar: vi.fn(),
  atualizar: vi.fn(),
}));

vi.mock('../../services/api.js', async () => ({
  organizacoesHorariosApi: { buscar: dubles.buscar, atualizar: dubles.atualizar },
  getApiErrorToastMessage: (falha, padrao) => falha?.message || padrao,
}));
vi.mock('../../contexts/OrgContext.jsx', () => ({ useOrg: () => dubles.org }));
vi.mock('../../contexts/useToast.js', () => ({ useToast: () => dubles.toast }));
vi.mock('../../hooks/usePapel.js', () => ({ usePapel: () => ({ isDono: dubles.sessao.dono }) }));

const SALVO = 'Configurações salvas';
const PENDENTE = 'Alterações não salvas';
const REGRA = 'Apenas o Dono da clínica pode alterar os horários gerais de funcionamento.';

const botaoSalvar = () => screen.getByRole('button', { name: 'Salvar' });
const chave = (nome) => screen.getByRole('switch', { name: nome });
const esperarGrade = () => screen.findByRole('switch', { name: 'Terça-feira inativo' });

async function abrirELigarTerca(props) {
  const tela = render(<HorarioClinicaPanel {...props} />);
  await esperarGrade();
  fireEvent.click(chave('Terça-feira inativo'));
  await waitFor(() => expect(botaoSalvar()).toBeEnabled());
  return tela;
}

beforeEach(function reiniciarDubles() {
  vi.clearAllMocks();
  dubles.sessao.dono = true;
  dubles.buscar
    .mockReset()
    .mockResolvedValue([
      { id: 'h1', diaSemana: 1, horaInicio: '08:00:00', horaFim: '18:00:00', ativo: true },
    ]);
  dubles.atualizar.mockReset().mockResolvedValue({});
});

describe('painel de horários da clínica', () => {
  it('envia a semana editada pelo Dono, avisa quem depende dela e volta a ficar limpo', async () => {
    const sujo = vi.fn();
    const invalidar = vi.fn();
    render(
      <StrictMode>
        <HorarioClinicaPanel onDirtyChange={sujo} onDisponibilidadeInvalidate={invalidar} />
      </StrictMode>,
    );
    await esperarGrade();
    expect(dubles.buscar).toHaveBeenCalledWith('test-org-123');
    expect(screen.queryByRole('radio')).toBeNull();
    expect(botaoSalvar()).toBeDisabled();
    expect(sujo).toHaveBeenLastCalledWith(false);

    fireEvent.click(chave('Terça-feira inativo'));
    await waitFor(() => expect(botaoSalvar()).toBeEnabled());
    expect(sujo).toHaveBeenLastCalledWith(true);
    fireEvent.click(botaoSalvar());

    await waitFor(() => expect(sujo).toHaveBeenLastCalledWith(false));
    expect(dubles.atualizar).toHaveBeenCalledTimes(1);
    expect(dubles.atualizar.mock.calls[0]).toStrictEqual([
      'test-org-123',
      [
        { diaSemana: 1, horaInicio: '08:00', horaFim: '18:00' },
        { diaSemana: 2, horaInicio: '08:00', horaFim: '18:00' },
      ],
    ]);
    expect(invalidar).toHaveBeenCalledWith({ scope: 'all' });
    expect(dubles.toast.success).toHaveBeenCalledWith(SALVO);
    expect(botaoSalvar()).toBeDisabled();
  });

  it('para quem não é Dono mostra o aviso, trava a tela e recusa a gravação forçada', async () => {
    dubles.sessao.dono = false;
    render(<HorarioClinicaPanel onDirtyChange={vi.fn()} />);

    const segunda = await screen.findByRole('switch', { name: 'Segunda-feira ativo' });
    expect(dubles.buscar).toHaveBeenCalled();
    const faixa = screen.getByRole('status');
    expect(faixa).toHaveTextContent('Exclusivo do Dono');
    expect(faixa).toHaveTextContent(REGRA);
    expect(segunda).toBeDisabled();
    const salvar = botaoSalvar();
    expect(salvar).toBeDisabled();
    expect(salvar).toHaveAttribute('title', 'Apenas o Dono da clínica pode salvar');

    // botão desabilitado engole o clique; chama o handler direto para provar a segunda barreira
    const interno = Object.keys(salvar).find((k) => k.startsWith('__reactProps'));
    await act(async () => {
      await salvar[interno].onClick();
    });
    expect(dubles.atualizar).not.toHaveBeenCalled();
    expect(dubles.toast.error).toHaveBeenCalledWith(
      'Apenas o Dono da clínica pode salvar alterações gerais de horário',
    );
  });

  it('quando a busca falha, avisa, bloqueia a gravação e recarrega a pedido', async () => {
    dubles.buscar.mockRejectedValueOnce(new Error('rede fora do ar'));
    render(<HorarioClinicaPanel onDisponibilidadeInvalidate={vi.fn()} />);

    expect(await screen.findByTestId('horario-clinica-load-error')).toBeInTheDocument();
    expect(dubles.toast.error).toHaveBeenCalledWith('rede fora do ar');
    expect(botaoSalvar()).toBeDisabled();
    expect(dubles.buscar).toHaveBeenCalledTimes(1);

    const recarregar = screen.getByRole('button', { name: 'Tentar novamente' });
    fireEvent.click(recarregar);

    expect(await screen.findByRole('switch', { name: 'Segunda-feira ativo' })).toBeInTheDocument();
    expect(dubles.buscar).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('horario-clinica-load-error')).toBeNull();
  });

  it('mantém a edição depois de um erro ao gravar e limpa na tentativa seguinte', async () => {
    dubles.atualizar.mockRejectedValueOnce(new Error('servidor ocupado'));
    const sujo = vi.fn();
    await abrirELigarTerca({ onDirtyChange: sujo });

    fireEvent.click(botaoSalvar());
    await waitFor(() => expect(dubles.toast.error).toHaveBeenCalledWith('servidor ocupado'));
    await waitFor(() => expect(botaoSalvar()).toBeEnabled());
    expect(chave('Terça-feira ativo')).toBeInTheDocument();
    expect(screen.queryByText(PENDENTE)).toBeNull(); // barra fixa (06/12): sem texto de estado
    expect(dubles.toast.success).not.toHaveBeenCalled();
    expect(sujo).toHaveBeenLastCalledWith(true);

    fireEvent.click(botaoSalvar());
    await waitFor(() => expect(sujo).toHaveBeenLastCalledWith(false));
    expect(dubles.toast.success).toHaveBeenCalledWith(SALVO);
    expect(screen.queryByText(PENDENTE)).toBeNull();
  });
});

describe('painel de horários e a trava de atualização do PWA', () => {
  afterEach(() => {
    liberar('ficha');
    liberar('horario');
  });

  it('segura a atualização só com edição pendente e solta ao sair da tela', async () => {
    const tela = render(<HorarioClinicaPanel />);
    await esperarGrade();
    expect(estaTravado()).toBe(false);

    fireEvent.click(chave('Terça-feira inativo'));
    await waitFor(() => expect(estaTravado()).toBe(true));

    tela.unmount();
    expect(estaTravado()).toBe(false);
  });

  it('mexe apenas no motivo "horario", sem soltar o que outra tela segurou', async () => {
    travar('ficha');
    const primeira = await abrirELigarTerca();
    primeira.unmount();
    expect(estaTravado()).toBe(true);
    liberar('ficha');
    expect(estaTravado()).toBe(false);

    // motivo igual posto de fora: o painel sujo, ao sair, é quem o solta
    travar('horario');
    const segunda = await abrirELigarTerca();
    segunda.unmount();
    expect(estaTravado()).toBe(false);
  });
});
