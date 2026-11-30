import { fireEvent, render, screen } from '@testing-library/react';
import { AgendaRailCardActions, ProfissionalSubstituidoBadge } from './AgendaRailCardActions.jsx';
import { getRailCardActions } from '../../utils/agendaCardActions.js';
const consulta = { id: 'appt-1', status: 'confirmado', pacienteNome: 'Bia' };

function trilho(acoes, extras = {}) {
  return render(<AgendaRailCardActions appointment={consulta} actions={acoes} {...extras} />);
}

const semAndamento = { emAndamento: false };

describe('AgendaRailCardActions: botões secundários', () => {
  it('Cancelar aparece e repassa o agendamento quando a lista inclui cancelar e há callback', () => {
    const cancelar = vi.fn();
    trilho({ primary: null, secondary: ['cancelar'], ...semAndamento }, { onCancelar: cancelar });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar agendamento' }));
    expect(cancelar).toHaveBeenCalledTimes(1);
    expect(cancelar).toHaveBeenCalledWith(consulta);
  });

  it('Cancelar não aparece com onCancelar nulo, mesmo com cancelar na lista', () => {
    trilho({ primary: null, secondary: ['cancelar', 'reagendar'], ...semAndamento }, { onCancelar: null });
    expect(screen.queryByRole('button', { name: 'Cancelar agendamento' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Reagendar' })).toBeInTheDocument();
  });

  it('Cancelar não aparece quando a lista não inclui cancelar', () => {
    trilho({ primary: null, secondary: ['whatsapp'], ...semAndamento }, { onCancelar: vi.fn() });
    expect(screen.queryByRole('button', { name: 'Cancelar agendamento' })).toBeNull();
  });

  it('Reagendar, WhatsApp e Anamnese chamam o respectivo callback com o agendamento', () => {
    const reagendar = vi.fn();
    const whats = vi.fn();
    const anamnese = vi.fn();
    trilho(
      { primary: null, secondary: ['anamnese', 'whatsapp', 'reagendar'], ...semAndamento },
      { onReagendar: reagendar, onWhatsApp: whats, onEnviarAnamnese: anamnese }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reagendar' }));
    fireEvent.click(screen.getByRole('button', { name: /confirmação via whatsapp/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Enviar Anamnese' }));
    expect(reagendar).toHaveBeenCalledWith(consulta);
    expect(whats).toHaveBeenCalledWith(consulta);
    expect(anamnese).toHaveBeenCalledWith(consulta);
  });

  it('o clique sem callback registrado não quebra', () => {
    trilho({ primary: null, secondary: ['anamnese', 'whatsapp', 'reagendar'], ...semAndamento });
    expect(() => {
      screen.getAllByRole('button').forEach((b) => fireEvent.click(b));
    }).not.toThrow();
  });

  it('no desenho compacto os botões perdem o texto mas mantêm o nome acessível', () => {
    trilho(
      { primary: null, secondary: ['whatsapp', 'reagendar', 'cancelar'], ...semAndamento },
      { compact: true, onCancelar: vi.fn() }
    );
    const nomes = ['Reagendar', 'Cancelar agendamento', 'Enviar confirmação via WhatsApp'];
    nomes.forEach((nome) => {
      expect(screen.getByRole('button', { name: nome })).toHaveTextContent(/^$/);
    });
  });

  it('no desenho largo os botões mostram o texto', () => {
    trilho(
      { primary: null, secondary: ['whatsapp', 'reagendar', 'cancelar'], ...semAndamento },
      { onCancelar: vi.fn() }
    );
    expect(screen.getByRole('button', { name: 'Reagendar' })).toHaveTextContent('Reagendar');
    expect(screen.getByRole('button', { name: 'Cancelar agendamento' })).toHaveTextContent('Cancelar');
    expect(screen.getByRole('button', { name: /whatsapp/i })).toHaveTextContent('WhatsApp');
  });
});

describe('AgendaRailCardActions: botão principal', () => {
  it('Confirmar chama onConfirmar com o agendamento', () => {
    const confirmar = vi.fn();
    const iniciar = vi.fn();
    trilho(
      { primary: 'confirmar', secondary: [], ...semAndamento },
      { onConfirmar: confirmar, onIniciarAtendimento: iniciar }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(confirmar).toHaveBeenCalledWith(consulta);
    expect(iniciar).not.toHaveBeenCalled();
  });

  it('onPrimaryClick tem precedência sobre os callbacks específicos', () => {
    const principal = vi.fn();
    const confirmar = vi.fn();
    trilho(
      { primary: 'confirmar', secondary: [], ...semAndamento },
      { onPrimaryClick: principal, onConfirmar: confirmar }
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(principal).toHaveBeenCalledWith(consulta);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('sem principal, nenhum botão principal é desenhado', () => {
    trilho({ primary: null, secondary: [], ...semAndamento });
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('o selo de andamento aparece com emAndamento e some sem ele', () => {
    const { unmount } = trilho({ primary: null, secondary: [], emAndamento: true });
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    unmount();
    trilho({ primary: null, secondary: [], ...semAndamento });
    expect(screen.queryByText('Em andamento')).toBeNull();
  });
});

describe('getRailCardActions: matriz de ações do trilho', () => {
  it('pendente tem Confirmar como principal e as quatro secundárias', () => {
    expect(getRailCardActions('pendente', true)).toEqual({
      primary: 'confirmar',
      secondary: ['anamnese', 'whatsapp', 'reagendar', 'cancelar'],
      emAndamento: false,
    });
  });

  it('confirmado só inicia atendimento quando pode iniciar a anamnese', () => {
    expect(getRailCardActions('confirmado', true).primary).toBe('iniciar');
    expect(getRailCardActions('confirmado', false).primary).toBeNull();
    expect(getRailCardActions('confirmado', false).secondary).toContain('cancelar');
  });

  it('canCancelar false tira o cancelar; status final nunca o tem', () => {
    expect(getRailCardActions('confirmado', true, false).secondary).not.toContain('cancelar');
    expect(getRailCardActions('realizado', true).secondary).toEqual(['anamnese', 'whatsapp', 'reagendar']);
  });

  it('consulta minha em andamento vira Voltar e perde cancelar e reagendar', () => {
    const acoes = getRailCardActions('confirmado', true, true, {
      emAndamento: true,
      minha: true,
      atendimentoId: 'at-9',
    });
    expect(acoes).toMatchObject({ primary: 'voltar', emAndamento: true, atendimentoId: 'at-9' });
    expect(acoes.secondary).toEqual(['anamnese', 'whatsapp']);
  });

  it('consulta de outra profissional fica sem principal', () => {
    const acoes = getRailCardActions('confirmado', true, true, {
      emAndamento: true,
      minha: false,
      atendimentoId: 'at-9',
    });
    expect(acoes.primary).toBeNull();
  });
});

describe('ProfissionalSubstituidoBadge', () => {
  it('não desenha nada sem o nome do profissional original', () => {
    const { container } = render(<ProfissionalSubstituidoBadge profissionalOriginalNome="  " />);
    expect(container).toBeEmptyDOMElement();
  });

  it('mostra o nome original e leva o motivo da troca no title', () => {
    render(<ProfissionalSubstituidoBadge profissionalOriginalNome="Dra. Marta" motivoTrocaProfissional="Licença" />);
    const selo = screen.getByText(/Dra\. Marta/);
    expect(selo.getAttribute('title')).toContain('Dra. Marta');
    expect(selo.getAttribute('title')).toContain('Licença');
  });

  it('sem motivo, o title não cita motivo', () => {
    render(<ProfissionalSubstituidoBadge profissionalOriginalNome="Dra. Marta" />);
    expect(screen.getByText(/Dra\. Marta/).getAttribute('title')).not.toMatch(/motivo/i);
  });
});

describe('AgendaRailCardActions — consulta em andamento (Camada 2)', () => {
  const appt = { id: 'appt-2', status: 'confirmado', pacienteNome: 'Ana' };

  it('mostra "Em andamento" e "Voltar à consulta" quando a consulta é minha', () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: 'voltar', secondary: ['anamnese', 'whatsapp'], emAndamento: true, atendimentoId: 'at-7' }}
      />
    );
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Voltar à consulta' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reagendar/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancelar/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /whatsapp/i })).toBeInTheDocument();
  });

  it('clique em "Voltar à consulta" chama onVoltarConsulta(atendimentoId) mesmo com onPrimaryClick presente', () => {
    const onVoltar = vi.fn();
    const onPrimary = vi.fn();
    const onIniciar = vi.fn();
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: 'voltar', secondary: [], emAndamento: true, atendimentoId: 'at-7' }}
        onVoltarConsulta={onVoltar}
        onPrimaryClick={onPrimary}
        onIniciarAtendimento={onIniciar}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à consulta' }));
    expect(onVoltar).toHaveBeenCalledTimes(1);
    expect(onVoltar).toHaveBeenCalledWith('at-7');
    expect(onPrimary).not.toHaveBeenCalled();
    expect(onIniciar).not.toHaveBeenCalled();
  });

  it('outra profissional: chip "Em andamento" sem botão principal', () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: null, secondary: ['anamnese', 'whatsapp'], emAndamento: true, atendimentoId: 'at-7' }}
        onVoltarConsulta={vi.fn()}
      />
    );
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /voltar à consulta/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /iniciar atendimento/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^confirmar$/i })).not.toBeInTheDocument();
  });

  it('sem andamento: sem chip, com "Iniciar atendimento"', () => {
    render(
      <AgendaRailCardActions
        appointment={appt}
        actions={{ primary: 'iniciar', secondary: ['whatsapp'], emAndamento: false }}
      />
    );
    expect(screen.queryByText('Em andamento')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar atendimento' })).toBeInTheDocument();
  });

  it('não titular: "Iniciar atendimento" habilitado e chama onIniciarAtendimento direto, sem modal', () => {
    const onIniciar = vi.fn();
    const naoTitular = { id: 'appt-1', status: 'confirmado', profissionalRoleUserId: 'outro' };
    render(
      <AgendaRailCardActions
        appointment={naoTitular}
        actions={getRailCardActions('confirmado', true, true, { emAndamento: false, minha: false, atendimentoId: null })}
        onIniciarAtendimento={onIniciar}
      />
    );
    const btn = screen.getByRole('button', { name: /iniciar atendimento/i });
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(onIniciar).toHaveBeenCalledWith(naoTitular);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
