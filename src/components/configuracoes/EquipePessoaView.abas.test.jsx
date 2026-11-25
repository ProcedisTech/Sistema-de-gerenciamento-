import EquipePessoaView from "./EquipePessoaView";
import { cleanup, render, screen } from "@testing-library/react";
import { fireEvent, waitFor, within } from "@testing-library/react";

const api = vi.hoisted(() => ({
  buscar: vi.fn(),
  inativos: vi.fn(),
  lista: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: api.buscar },
  equipeApi: { get: vi.fn(), update: vi.fn() },
  pacientesApi: { listInativos: api.inativos, list: api.lista },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  getOrgId: () => "org-abas",
  setOrgId: () => {},
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => <div /> }));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => <div /> }));

beforeEach(() => {
  api.buscar.mockReset().mockResolvedValue([]);
  api.inativos.mockReset().mockResolvedValue([]);
  api.lista.mockReset().mockResolvedValue([]);
});
afterEach(() => {
  vi.clearAllMocks();
  cleanup();
});

const bruno = {
  apareceNaAgenda: true,
  ativo: true,
  id: "member",
  nomeCompleto: "Bruno Silva",
  roleId: "dentista",
  roleName: "Dentista",
};
const clinico = { id: "clinico", nome: "Clínico", codigo: "CLINICO" };
const base = {
  canSeeAgenda: true,
  canManageUsers: true,
  hojeIso: "2026-10-05",
  pessoa: bruno,
  perfil: clinico,
  perfisAcesso: [clinico],
  roles: [{ id: "dentista", nome: "Dentista" }],
};
const ag = (
  id,
  pacienteId,
  pacienteNome,
  dataAgendamento,
  statusCodigo,
  extra = {},
) => ({
  id,
  profissionalRoleUserId: "member",
  pacienteId,
  pacienteNome,
  dataAgendamento,
  statusCodigo,
  ...extra,
});

describe("EquipePessoaView · abas", () => {
  it("aba Pacientes segue o período", () => {
    const onPeriodoChange = vi.fn();
    render(
      <EquipePessoaView
        {...base}
        onPeriodoChange={onPeriodoChange}
        agenda={[
          ag("a", "pacA", "Ana Antiga", "2026-08-20", "realizado"),
          ag("b", "pacB", "Bia Recente", "2026-10-03", "realizado"),
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Pacientes" }));
    const historico = (nome) =>
      screen.queryByRole("button", { name: `Abrir histórico de ${nome}` });
    expect(screen.getByText("Pacientes atendidos · Este mês")).toBeTruthy();
    expect(historico("Bia Recente")).not.toBeNull();
    expect(historico("Ana Antiga")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Últimos 3 meses" }));
    expect(onPeriodoChange).toHaveBeenCalledWith("3m");
    expect(
      screen.getByText("Pacientes atendidos · Últimos 3 meses"),
    ).toBeTruthy();
    expect(historico("Bia Recente")).not.toBeNull();
    expect(historico("Ana Antiga")).not.toBeNull();
  });

  it("abrir paciente lista só os realizados dele com o profissional", () => {
    const onSelectPatient = vi.fn();
    const hora = { horaInicio: "09:00", horaFim: "10:00" };
    const feito = (id, pac, nome, dia, extra) =>
      ag(id, pac, nome, dia, "realizado", { ...hora, ...extra });
    render(
      <EquipePessoaView
        {...base}
        onSelectPatient={onSelectPatient}
        agenda={[
          feito("m1", "pac1", "Maria", "2026-10-04", {
            horaFim: "09:30",
            catalogoProcedimentoNome: "Limpeza",
          }),
          feito("m2", "pac1", "Maria", "2026-10-02", {
            catalogoProcedimentoNome: "Avaliação",
          }),
          ag("m3", "pac1", "Maria", "2026-10-03", "agendado", {
            ...hora,
            catalogoProcedimentoNome: "Anamnese",
          }),
          feito("j1", "pac2", "Joana", "2026-10-01", {}),
          feito("o1", "pac1", "Maria", "2026-10-02", {
            profissionalRoleUserId: "outro",
            catalogoProcedimentoNome: "Retorno",
          }),
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Pacientes" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir histórico de Maria" }),
    );
    expect(onSelectPatient).not.toHaveBeenCalled();
    const linhas = screen.getAllByRole("listitem");
    expect(linhas).toHaveLength(2);
    // mais recente primeiro
    expect(linhas[0]).toHaveTextContent("04/10");
    expect(linhas[0]).toHaveTextContent("Limpeza");
    expect(linhas[0]).toHaveTextContent("30 min");
    expect(linhas[1]).toHaveTextContent("02/10");
    expect(linhas[1]).toHaveTextContent("Avaliação");
    expect(linhas[1]).toHaveTextContent("60 min");
    expect(screen.queryByText(/03\/10/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Anamnese/)).not.toBeInTheDocument();
    expect(screen.queryByText("Joana")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Ficha completa do paciente" }),
    );
    expect(onSelectPatient).toHaveBeenCalledTimes(1);
    expect(onSelectPatient).toHaveBeenCalledWith(
      expect.objectContaining({ id: "pac1" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Pacientes de Bruno/ }));
    expect(
      screen.getByRole("button", { name: "Abrir histórico de Joana" }),
    ).toBeInTheDocument();
  });

  it("horário dia a dia: sete linhas, pausa entre turnos e folga", async () => {
    api.buscar.mockResolvedValue([
      { diaSemana: 1, horaInicio: "13:00", horaFim: "18:00" },
      { diaSemana: 1, horaInicio: "08:00:00", horaFim: "12:00:00" },
      { diaSemana: 0, horaInicio: "09:00", horaFim: "12:00" },
    ]);
    render(<EquipePessoaView {...base} />);
    await screen.findByText("13:00 - 18:00");
    expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
    expect(screen.getAllByText("pausa")).toHaveLength(1);
    expect(screen.getAllByText("Folga")).toHaveLength(5);
    const segunda = screen.getByText("Segunda").closest(".week-group-row");
    expect(segunda).toHaveTextContent("08:00 - 12:00");
    expect(segunda).toHaveTextContent("pausa");
    expect(segunda).toHaveTextContent("13:00 - 18:00");
    expect(
      screen.getByText("09:00 - 12:00").closest(".week-group-row"),
    ).toHaveTextContent("Domingo");
  });

  describe("quem não atende", () => {
    const catalogo = [
      {
        permissaoId: "c1",
        codigo: "PACIENTE_VER",
        nome: "Ver pacientes",
        modulo: "Pacientes",
      },
      {
        permissaoId: "c2",
        codigo: "ACESSO_CONFIGURACOES_VER",
        nome: "Ver a equipe",
        modulo: "Acesso",
      },
    ];
    const naoAtende = { ...bruno, apareceNaAgenda: false };
    const menu = () => screen.getByTestId("ficha-caixa-menu");

    it("sem a função da equipe o menu não tem Gestão de Equipe", () => {
      render(
        <EquipePessoaView
          {...base}
          pessoa={naoAtende}
          permissoes={catalogo}
          permissoesPerfil={["c1"]}
        />,
      );
      expect(
        screen.getByText("Bruno não atende pacientes"),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: /O que Bruno pode fazer/ }),
      ).toBeInTheDocument();
      expect(screen.getByText("Não tem acesso a")).toBeInTheDocument();
      expect(within(menu()).getByText("Pacientes")).toBeInTheDocument();
      expect(
        within(menu()).queryByText("Gestão de Equipe"),
      ).not.toBeInTheDocument();
    });

    it("com a função da equipe o menu tem Gestão de Equipe", () => {
      render(
        <EquipePessoaView
          {...base}
          pessoa={naoAtende}
          permissoes={catalogo}
          permissoesPerfil={["c1", "c2"]}
        />,
      );
      expect(within(menu()).getByText("Pacientes")).toBeInTheDocument();
      expect(within(menu()).getByText("Gestão de Equipe")).toBeInTheDocument();
    });
  });

  it("Atendimentos: busca por paciente, chips por procedimento e totais", () => {
    const dia = (id, pac, nome, status, proc, fim) =>
      ag(id, pac, nome, "2026-10-03", status, {
        horaInicio: "08:00",
        horaFim: fim,
        catalogoProcedimentoNome: proc,
      });
    render(
      <EquipePessoaView
        {...base}
        agenda={[
          dia("a", "p1", "Maria", "realizado", "Avaliação", "09:00"),
          dia("b", "p1", "Maria", "realizado", "Limpeza", "08:30"),
          dia("c", "p2", "João", "realizado", "Avaliação", "08:45"),
          dia("d", "p3", "Carla", "falta", "Limpeza", "09:00"),
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Atendimentos" }));
    const totais = () => screen.getByRole("group", { name: "Totais" });
    // 3 realizados (60+30+45 = 135 min), 2 pacientes, 1 falta
    expect(totais()).toHaveTextContent("3 realizados");
    expect(totais()).toHaveTextContent("2 pacientes");
    expect(totais()).toHaveTextContent("2 h 15 min em atendimento");
    expect(totais()).toHaveTextContent("1 falta");
    expect(
      screen.getByRole("button", { name: /^Todos 4$/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Avaliação 2$/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^Limpeza 2$/ }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Buscar paciente"), {
      target: { value: "mar" },
    });
    expect(screen.queryByText("João")).not.toBeInTheDocument();
    expect(screen.queryByText("Carla")).not.toBeInTheDocument();
    expect(totais()).toHaveTextContent("2 realizados");
    expect(totais()).toHaveTextContent("1 paciente");
    expect(totais()).toHaveTextContent("1 h 30 min em atendimento");
    expect(totais()).not.toHaveTextContent("falta");

    fireEvent.change(screen.getByLabelText("Buscar paciente"), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Avaliação 2$/ }));
    expect(totais()).toHaveTextContent("2 realizados");
    expect(totais()).toHaveTextContent("2 pacientes");
    expect(totais()).toHaveTextContent("1 h 45 min em atendimento");
    expect(screen.queryByText("Carla")).not.toBeInTheDocument();
  });

  it("Agenda mostra a semana de segunda a domingo e troca de dia sem chamada nova", async () => {
    // 2026-10-05 é segunda-feira
    const marcado = (id, pac, nome, data) =>
      ag(id, pac, nome, data, "agendado", { horaInicio: "09:00" });
    render(
      <EquipePessoaView
        {...base}
        agenda={[
          marcado("s1", "p1", "Maria", "2026-10-05"),
          marcado("s2", "p2", "João", "2026-10-07"),
          marcado("s3", "p3", "Carla", "2026-10-11"),
        ]}
      />,
    );
    await waitFor(() => expect(api.buscar).toHaveBeenCalled());
    const chamadas = api.buscar.mock.calls.length;
    fireEvent.click(screen.getByRole("tab", { name: "Agenda", exact: true }));
    const dias = within(
      screen.getByRole("group", { name: "Dias da semana" }),
    ).getAllByRole("button");
    expect(dias).toHaveLength(7);
    expect(dias[0]).toHaveTextContent("Seg");
    expect(dias[6]).toHaveTextContent("Dom");
    expect(screen.getByText("Maria")).toBeInTheDocument();
    expect(screen.queryByText("João")).not.toBeInTheDocument();
    fireEvent.click(dias[2]);
    expect(screen.getByText("João")).toBeInTheDocument();
    fireEvent.click(dias[6]);
    expect(screen.getByText("Carla")).toBeInTheDocument();
    expect(api.buscar.mock.calls.length).toBe(chamadas);
  });

  it("Visão geral resume o dia: N de M atendidos e o próximo", () => {
    const hoje = (id, pac, nome, status, inicio) =>
      ag(id, pac, nome, "2026-10-05", status, { horaInicio: inicio });
    render(
      <EquipePessoaView
        {...base}
        agenda={[
          hoje("h1", "p1", "Maria", "realizado", "09:00"),
          hoje("h2", "p2", "João", "agendado", "10:30"),
          hoje("h3", "p3", "Carla", "cancelado", "11:00"),
        ]}
      />,
    );
    expect(screen.getByText("1 de 2 atendidos")).toBeInTheDocument();
    expect(screen.getByText(/Próximo:/)).toHaveTextContent("10:30 · João");
  });

  it("Agenda: dia fora do período carregado mostra — e 'Fora do período carregado', sem livre nem Nada marcado", () => {
    api.buscar.mockResolvedValue([
      { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" },
    ]);
    render(<EquipePessoaView {...base} />);
    fireEvent.click(screen.getByRole("tab", { name: "Agenda", exact: true }));
    // sinal positivo: hoje (05/10, dentro de 01/10..31/10) é carregado
    expect(screen.getByText("Nada marcado para este dia.")).toBeInTheDocument();
    expect(
      screen.queryByText("Fora do período carregado"),
    ).not.toBeInTheDocument();
    // semana anterior (28/09 a 04/10): 28/09 a 30/09 antes do período
    fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    const dias = within(
      screen.getByRole("group", { name: "Dias da semana" }),
    ).getAllByRole("button");
    expect(dias[0]).toHaveTextContent("28");
    expect(dias[0]).toHaveTextContent("—");
    expect(dias[0]).not.toHaveTextContent(/livre|folga/);
    expect(dias[3]).toHaveTextContent("1"); // 01/10 já carregado
    expect(dias[3]).not.toHaveTextContent("—");
    fireEvent.click(dias[0]);
    expect(screen.getByText("Fora do período carregado")).toBeInTheDocument();
    expect(
      screen.queryByText("Nada marcado para este dia."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Folga", { selector: ".day small, .day small *" }),
    ).not.toBeInTheDocument();
    // depois do fim do mês: semana de 02/11 (5 semanas à frente de 28/09)
    for (let i = 0; i < 5; i += 1)
      fireEvent.click(screen.getByRole("button", { name: "Próxima semana" }));
    const depois = within(
      screen.getByRole("group", { name: "Dias da semana" }),
    ).getAllByRole("button");
    expect(depois[0]).toHaveTextContent("—");
    expect(screen.getByText("Fora do período carregado")).toBeInTheDocument();
    expect(screen.queryByText(/livre/)).not.toBeInTheDocument();
  });

  it("Agenda: dia fora do período carregado de quem não atende nele: o texto de .day não termina em '·'", async () => {
    // atende so as segundas (diaSemana 1); 29/09 (terça) e antes de 01/10 e nao tem turno
    api.buscar.mockResolvedValue([
      { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" },
    ]);
    render(<EquipePessoaView {...base} />);
    fireEvent.click(screen.getByRole("tab", { name: "Agenda", exact: true }));
    // sinal positivo 1: a disponibilidade carregou (hoje, segunda 05/10, tem turno no .day)
    await waitFor(() =>
      expect(document.querySelector(".day small")).toHaveTextContent(
        "08:00-12:00",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Semana anterior" }));
    const dias = within(
      screen.getByRole("group", { name: "Dias da semana" }),
    ).getAllByRole("button");
    // sinal positivo 2: segunda 28/09, tambem fora do periodo mas COM turno, mostra o horario no .day
    fireEvent.click(dias[0]);
    expect(document.querySelector(".day")).toHaveTextContent("08:00-12:00");
    fireEvent.click(dias[1]);
    const dia = document.querySelector(".day");
    expect(dia).toHaveTextContent(/^Ter/); // o dia aparece
    expect(dia).toHaveTextContent("29");
    expect(dia.querySelector("small")).toBeNull();
    expect(dia.textContent.trim().endsWith("·")).toBe(false);
    expect(screen.getByText("Fora do período carregado")).toBeInTheDocument();
  });

  it("card do topo 'Pacientes atendidos' não muda ao trocar o período da aba Pacientes", () => {
    render(
      <EquipePessoaView
        {...base}
        agenda={[
          ag("a", "pacA", "Ana Antiga", "2026-08-20", "realizado"),
          ag("b", "pacB", "Bia Recente", "2026-10-03", "realizado"),
        ]}
      />,
    );
    const topo = () =>
      screen.getByText("Pacientes atendidos", { exact: true }).parentElement;
    expect(topo()).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("tab", { name: "Pacientes" }));
    fireEvent.click(screen.getByRole("button", { name: "Últimos 3 meses" }));
    expect(
      screen.getByRole("button", { name: "Abrir histórico de Ana Antiga" }),
    ).toBeInTheDocument();
    expect(topo()).toHaveTextContent("1");
    expect(topo()).not.toHaveTextContent("2");
  });
});
