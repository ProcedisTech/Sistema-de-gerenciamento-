import { vi, describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { CalendarDays, Users } from 'lucide-react';
import { PageSlot } from "./PageSlot.jsx";
import { GlobalHeader } from "./GlobalHeader.jsx";

// Quem usa pode agendar, cadastrar, configurar e ver notificações; não é nível 1.
vi.mock('../../hooks/usePapel', () => {
  const flags = ['canCreatePacientes', 'canWriteAgenda', 'canSeeConfig', 'canSeeNotificacoes'];
  const liberado = Object.fromEntries(flags.map((flag) => [flag, true]));
  return { usePapel: () => liberado };
});

// Sino e busca falam com a API; aqui só importa onde o cabeçalho os coloca.
vi.mock('./NotificationBell.jsx', () => ({ default: () => <span data-testid="notification-bell" /> }));
vi.mock('../agenda/PacienteSearchInput.jsx', () => ({ PacienteSearchInput: () => <span /> }));

const ID_DO_TRECHO = 'global-header-page-slot';

describe('trecho da página (PageSlot)', () => {
  it('desenha o ícone decorativo ao lado do nome da tela, sem seta', () => {
    render(<PageSlot icon={CalendarDays} title="Agenda do dia" />);

    const trecho = screen.getByTestId(ID_DO_TRECHO);
    expect(trecho).toHaveTextContent(/^Agenda do dia$/);
    const icones = trecho.querySelectorAll('svg');
    expect(icones).toHaveLength(1);
    expect(icones[0]).toHaveClass('lucide-calendar-days');
    expect(icones[0]).toHaveAttribute('aria-hidden', 'true');
  });

  it('põe a trilha depois do título, separada por uma seta', () => {
    render(<PageSlot icon={Users} title="Pacientes" breadcrumb="Ficha cadastral" />);

    const trilha = screen.getByText('Ficha cadastral');
    expect(trilha.previousElementSibling).toHaveClass('lucide-chevron-right');
    expect(screen.getByTestId(ID_DO_TRECHO)).toHaveTextContent(/^PacientesFicha cadastral$/);
  });

  it.each([
    ['vazio', { title: '' }],
    ['ausente', {}],
  ])('com título %s não desenha nada', (_caso, props) => {
    const { container } = render(<PageSlot icon={Users} breadcrumb="Ficha cadastral" {...props} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('cabeçalho e o trecho da página', () => {
  it('recebe o trecho pronto e o mostra dentro do <header>, sem a marca', () => {
    const doDia = <PageSlot icon={CalendarDays} title="Agenda do dia" />;
    render(<GlobalHeader activeView="agenda" clinicaNome="Clínica Teste" pageSlot={doDia} />);

    const trecho = within(screen.getByRole('banner')).getByTestId(ID_DO_TRECHO);
    expect(trecho).toHaveTextContent('Agenda do dia');
    expect(screen.queryByText('Procedi')).not.toBeInTheDocument();
  });

  it('sem pageSlot não sobra nem a caixa nem o divisor', () => {
    render(<GlobalHeader activeView="agenda" clinicaNome="Clínica Teste" />);

    expect(screen.queryByTestId(ID_DO_TRECHO)).not.toBeInTheDocument();
    expect(screen.getByRole('banner').querySelector('.w-px')).toBeNull();
  });

  it('o nome da tela e o divisor ficam escondidos abaixo de 1280px', () => {
    render(
      <GlobalHeader
        activeView="agenda"
        clinicaNome="Clínica Teste"
        pageSlot={<PageSlot icon={CalendarDays} title="Agenda" />}
      />
    );

    const wrapper = screen.getByTestId('global-header-page-slot').parentElement;
    expect(wrapper).toHaveClass('hidden', 'min-w-0', 'xl:flex');
    expect(wrapper.previousElementSibling).toHaveClass('hidden', 'xl:block');
  });
});

describe('GlobalHeader com identidade', () => {
  it('a marca Procedi não aparece no header', () => {
    render(<GlobalHeader activeView="pacientes" clinicaNome="Clínica Teste" />);

    expect(screen.queryByTestId('global-header-brand')).not.toBeInTheDocument();
    expect(screen.queryByText('Procedi')).not.toBeInTheDocument();
  });

  it('mostra o bloco da clínica em todas as larguras, com logo de 36px e 40px a partir de lg', () => {
    const { container } = render(<GlobalHeader activeView="pacientes" clinicaNome="Clínica Teste" />);

    const nome = screen.getByRole('heading', { level: 1, name: 'Clínica Teste' });
    const bloco = nome.parentElement.parentElement;
    expect(bloco).not.toHaveClass('hidden', 'xl:flex');
    expect(bloco.parentElement).toHaveClass('min-w-0', 'flex-1', 'lg:flex-initial');
    const caixa = container.querySelector('svg').parentElement;
    expect(caixa).toHaveClass('h-9', 'w-9', 'lg:h-10', 'lg:w-10');
  });

  it('mostra a foto do usuário em todas as larguras, com o texto só a partir de 1440px', () => {
    render(
      <GlobalHeader
        activeView="pacientes"
        clinicaNome="Clínica Teste"
        perfilNomeCompleto="Maria Souza"
      />
    );

    const nome = screen.getByRole('heading', { level: 2, name: 'Maria Souza' });
    const texto = nome.parentElement;
    expect(texto).toHaveClass('hidden', 'min-[1440px]:block');
    const cartao = texto.parentElement;
    expect(cartao).not.toHaveClass('hidden', 'xl:flex');
    expect(cartao).toHaveClass('min-w-0', 'p-1.5', 'lg:p-0');
    expect(screen.getByText('MS')).toHaveClass('h-8', 'w-8', 'lg:h-10', 'lg:w-10', 'shrink-0');
  });

  it('Agendamento: só o ícone abaixo de 1280px, com aria-label e title', () => {
    render(<GlobalHeader activeView="pacientes" clinicaNome="Clínica Teste" />);

    const botao = screen.getByRole('button', { name: 'Agendamento' });
    expect(botao).toHaveAttribute('title', 'Agendamento');
    expect(botao).toHaveClass('h-10', 'w-10', 'xl:w-auto', 'shrink-0');
    expect(within(botao).getByText('Agendamento')).toHaveClass('hidden', 'xl:inline');
  });

  it('botões e sino não encolhem; o grupo da direita pode encolher', () => {
    render(<GlobalHeader activeView="pacientes" clinicaNome="Clínica Teste" />);

    expect(screen.getByRole('button', { name: 'Novo Paciente' })).toHaveClass('shrink-0');
    const sinoWrapper = screen.getByTestId('notification-bell').parentElement;
    expect(sinoWrapper).toHaveClass('shrink-0');
    expect(sinoWrapper.parentElement).toHaveClass('ml-auto', 'min-w-0');
    expect(sinoWrapper.parentElement).not.toHaveClass('shrink-0');
  });

  it('mantém o pageSlot recebido igual ao de hoje', () => {
    render(
      <GlobalHeader
        activeView="pacientes"
        clinicaNome="Clínica Teste"
        pageSlot={<PageSlot icon={Users} title="Pacientes" />}
      />
    );

    const slot = screen.getByTestId('global-header-page-slot');
    expect(within(slot).getByText('Pacientes')).toBeInTheDocument();
  });

  it('não mostra o subtítulo fixo', () => {
    render(<GlobalHeader activeView="pacientes" clinicaNome="Clínica Teste" />);

    expect(screen.queryByText('Harmonização Premium')).not.toBeInTheDocument();
  });
});
