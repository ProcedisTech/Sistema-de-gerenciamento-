import { fireEvent, render, screen } from '@testing-library/react';
import AcoesDoSlot from './AgendaSlotActions.jsx';

const agendaPendente = { status: 'pendente' };
const agendaConfirmada = { status: 'confirmado' };

function desenhar(agenda, props = {}) {
  return render(<AcoesDoSlot agenda={agenda} {...props} />);
}

describe('AgendaSlotActions: botão Cancelar', () => {
  it('aparece e dispara onCancelar quando há callback e canCancelar é true', () => {
    const cancelar = vi.fn();
    desenhar(agendaConfirmada, { onCancelar: cancelar, canCancelar: true });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(cancelar).toHaveBeenCalledTimes(1);
  });

  it('some com canCancelar false', () => {
    desenhar(agendaConfirmada, { onCancelar: vi.fn(), canCancelar: false });
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
  });

  it.each([[null], [undefined]])('some quando onCancelar vale %s', (cb) => {
    desenhar(agendaConfirmada, { onCancelar: cb, canCancelar: true });
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
  });

  it('no desenho compacto, canCancelar false esconde o ícone pelo aria-label', () => {
    desenhar(agendaConfirmada, { onCancelar: vi.fn(), canCancelar: false, compact: true });
    expect(screen.queryByRole('button', { name: 'Cancelar agendamento' })).toBeNull();
  });

  it('no desenho compacto, o ícone vem sem texto e clica normalmente', () => {
    const cancelar = vi.fn();
    desenhar(agendaConfirmada, { onCancelar: cancelar, canCancelar: true, compact: true });
    const icone = screen.getByRole('button', { name: 'Cancelar agendamento' });
    expect(icone).not.toHaveTextContent('Cancelar');
    fireEvent.click(icone);
    expect(cancelar).toHaveBeenCalledTimes(1);
  });

  it('não aparece em agenda realizada, mesmo com tudo liberado', () => {
    desenhar({ status: 'realizado' }, { onCancelar: vi.fn(), canCancelar: true });
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
  });
});

describe('AgendaSlotActions: Não compareceu', () => {
  it('aparece e dispara o callback quando canCancelar é true', () => {
    const faltou = vi.fn();
    desenhar(agendaPendente, { onMarcarNaoCompareceu: faltou, canCancelar: true });
    fireEvent.click(screen.getByRole('button', { name: 'Não compareceu' }));
    expect(faltou).toHaveBeenCalledTimes(1);
  });

  it('some com canCancelar false', () => {
    desenhar(agendaPendente, { onMarcarNaoCompareceu: vi.fn(), canCancelar: false });
    expect(screen.queryByRole('button', { name: 'Não compareceu' })).toBeNull();
  });

  it('some sem callback', () => {
    desenhar(agendaPendente, { canCancelar: true });
    expect(screen.queryByRole('button', { name: 'Não compareceu' })).toBeNull();
  });
});

describe('AgendaSlotActions: demais botões e estados', () => {
  it('WhatsApp, Anamnese e Reagendar chamam cada um o seu callback', () => {
    const whats = vi.fn();
    const anamnese = vi.fn();
    const reagendar = vi.fn();
    desenhar(agendaConfirmada, {
      onEnviarWhatsApp: whats,
      onEnviarAnamnese: anamnese,
      onReagendar: reagendar,
    });
    fireEvent.click(screen.getByRole('button', { name: 'WhatsApp' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anamnese' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reagendar' }));
    expect(whats).toHaveBeenCalledTimes(1);
    expect(anamnese).toHaveBeenCalledTimes(1);
    expect(reagendar).toHaveBeenCalledTimes(1);
  });

  it('Reagendar não aparece sem callback', () => {
    desenhar(agendaConfirmada, {});
    expect(screen.queryByRole('button', { name: 'Reagendar' })).toBeNull();
  });

  it('disabled desabilita todos os botões', () => {
    desenhar(agendaConfirmada, { onReagendar: vi.fn(), onCancelar: vi.fn(), canCancelar: true, disabled: true });
    const botoes = screen.getAllByRole('button');
    expect(botoes.length).toBeGreaterThan(0);
    botoes.forEach((b) => expect(b).toBeDisabled());
  });

  it('agenda realizada mostra o aviso de finalizado e só o Reagendar', () => {
    desenhar({ status: 'realizado' }, { onReagendar: vi.fn() });
    expect(screen.getByText('Atendimento finalizado')).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Reagendar']);
  });

  it('agenda cancelada mostra o motivo e nenhum botão', () => {
    desenhar({ status: 'cancelado', motivoCancelamentoNome: 'Paciente desistiu' }, { onReagendar: vi.fn() });
    expect(screen.getByText('Cancelado')).toBeInTheDocument();
    expect(screen.getByText(/Motivo: Paciente desistiu/)).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('cancelamento pelo código de no-show vira rótulo próprio', () => {
    desenhar({ status: 'cancelado', motivoCancelamentoCodigo: 'paciente_nao_compareceu' });
    expect(screen.getByText('Cancelado — no-show')).toBeInTheDocument();
    expect(screen.getByText(/Motivo:\s*Não compareceu \(no-show\)/)).toBeInTheDocument();
  });

  it('só com o código do motivo, o código é exibido', () => {
    desenhar({ status: 'cancelado', motivoCancelamentoCodigo: 'agenda_errada' });
    expect(screen.getByText('Motivo: agenda_errada')).toBeInTheDocument();
  });

  it('agenda reagendada mostra o aviso e nenhum botão', () => {
    desenhar({ status: 'reagendado' });
    expect(screen.getByText('Reagendado')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('bloqueio mostra o aviso e o botão de remover', () => {
    const remover = vi.fn();
    desenhar({ status: 'confirmado', tipo: 'bloqueio' }, { onRemoverBloqueio: remover });
    expect(screen.getByText('Horário bloqueado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remover bloqueio' }));
    expect(remover).toHaveBeenCalledTimes(1);
  });

  it('modo painel traz o motivo numa etiqueta', () => {
    desenhar({ status: 'cancelado', motivoCancelamentoNome: 'Falta de sala' }, { panel: true });
    expect(screen.getByTitle('Motivo: Falta de sala')).toHaveTextContent('Falta de sala');
  });

  it('modo compacto troca o motivo por um ícone de informação com aria-label', () => {
    desenhar({ status: 'cancelado', motivoCancelamentoNome: 'Falta de sala' }, { compact: true });
    expect(screen.getByRole('button', { name: 'Motivo: Falta de sala' })).toBeInTheDocument();
  });

  it('sem agenda, nenhum botão é exibido', () => {
    const { container } = render(<AcoesDoSlot agenda={null} />);
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
});
