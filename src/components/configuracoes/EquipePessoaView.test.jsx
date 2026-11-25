import { act, cleanup } from "@testing-library/react";
import { fireEvent, render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import fixtures from "../../test/fixtures/equipePrototype.json";
import { summarizeModules } from "./perfis/regrasPerfil";
import EquipePessoaView from "./EquipePessoaView";

const falsa = vi.hoisted(() => ({
  horarios: vi.fn(),
  salvarHorario: vi.fn(),
  gravar: vi.fn(),
  ficha: vi.fn(),
  inativos: vi.fn(),
  lista: vi.fn(),
  sessao: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  disponibilidadeApi: {
    buscar: falsa.horarios,
    atualizar: falsa.salvarHorario,
  },
  equipeApi: { update: falsa.gravar, get: falsa.ficha },
  pacientesApi: {
    inativos: falsa.inativos,
    listInativos: falsa.inativos,
    list: falsa.lista,
    get: falsa.ficha,
  },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  getOrgId: () => "org-teste",
  setOrgId: () => {},
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
// toast estável entre renders: o modal de horários recarrega quando a função muda de identidade
vi.mock("../../contexts/useToast.js", () => {
  const toast = { success: vi.fn(), error: vi.fn() };
  return { useToast: () => toast };
});
vi.mock("../../hooks/usePapel.js", async (orig) => ({
  ...(await orig()),
  usePapel: () => ({ isDono: true }),
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: falsa.sessao,
      signInWithPassword: vi.fn(async () => ({ error: null })),
    },
  },
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria da clínica</div>,
}));
const cadastroSalvo = Object.fromEntries([
  ["id", "outro-id"],
  ["nomeCompleto", "Bruno Atualizado"],
  ["telefone", "11999999999"],
  ["dataNascimento", "1990-02-03"],
]);
vi.mock("./UsuarioCadastroModal", () => ({
  default: (p) => (
    <div
      role="dialog"
      aria-label={
        p.canManageUsers ? "Cadastro do colaborador" : "Cadastro do usuário"
      }
    >
      {p.pessoa.nomeCompleto}
      <button onClick={p.onAlterarAcesso}>Alterar Acesso & Permissões</button>
      <button onClick={p.onClose}>Fechar cadastro</button>
      <button onClick={() => p.onSaved(cadastroSalvo)}>Salvar cadastro</button>
    </div>
  ),
}));

beforeEach(() => {
  [falsa.horarios, falsa.inativos, falsa.lista].forEach((f) =>
    f.mockResolvedValue([]),
  );
  falsa.ficha.mockResolvedValue({
    usuarioId: "usuario-id",
    roleId: "dentista",
  });
  falsa.gravar.mockResolvedValue({});
  falsa.salvarHorario.mockResolvedValue({});
  falsa.sessao.mockResolvedValue({
    data: { session: { user: { email: "dono@clinica.test" } } },
  });
});

afterEach(() => {
  [cleanup, vi.clearAllMocks, vi.unstubAllGlobals].forEach((f) => f());
});

const rotuloFuncao = (codigo) =>
  fixtures.catalog.find((p) => p.codigo === codigo).nome;
const clinico = {
  id: "clinico",
  nome: "Clínico",
  codigo: "CLINICO",
  organizacaoSaudeDonaId: "org",
};
const recepcao = {
  id: "recepcao",
  nome: "Recepção",
  codigo: "RECEPCAO",
  organizacaoSaudeDonaId: "org",
};
const dono = { id: "dono", nome: "Dono", codigo: "DONO" };
const identidade = Object.fromEntries([
  ["id", "member"],
  ["roleId", "dentista"],
  ["roleName", "DENTISTA"],
  ["perfilAcessoId", "clinico"],
]);
const pessoa = { ...identidade, nomeCompleto: "Bruno Silva", ativo: true };
pessoa.email = "bruno@clinica.test";
pessoa.apareceNaAgenda = true;
const props = {
  pessoa,
  orgId: "org-teste",
  perfil: clinico,
  roles: [
    { id: "dentista", nome: "DENTISTA" },
    { id: "secretaria", nome: "SECRETARIA" },
  ],
  perfisAcesso: [clinico, recepcao],
  hojeIso: "2026-10-05",
  canManageUsers: true,
  canSeeAgenda: true,
  canEditPerfis: true,
  onPeriodoChange: vi.fn(),
  agenda: [],
  permissoes: fixtures.catalog,
  permissoesPerfil: ["agenda:VER", "AGENDA_CRIAR"],
};
const botao = (nome) => screen.getByRole("button", { name: nome });
const semBotao = (nome) => screen.queryByRole("button", { name: nome });
const acharBotao = (nome) => screen.findByRole("button", { name: nome });
const texto = (t) => screen.getByText(t);
const semTexto = (t) => screen.queryByText(t);
const acharTexto = (t) => screen.findByText(t);
const clicar = (el) => fireEvent.click(el);
const montar = () => render(<EquipePessoaView {...props} />);
const agendamento = (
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
const atendido = (id, pacienteId, nome, dia, extra = {}) =>
  agendamento(id, pacienteId, nome, dia, "realizado", {
    horaInicio: "09:00:00",
    horaFim: "10:00:00",
    ...extra,
  });
const irParaAba = (nome) =>
  fireEvent.click(screen.getByRole("tab", { name: nome, exact: true }));
const irParaAcesso = () => irParaAba("Acesso");
const faixa = (diaSemana, horaInicio, horaFim, extra = {}) => ({
  diaSemana,
  horaInicio,
  horaFim,
  ...extra,
});
// Módulos que a matriz do Dono mostra: os que têm função no catálogo; a Agenda sempre entra.
const totalModulosDono = () =>
  summarizeModules(fixtures.catalog, []).filter(
    (m) => m.tot > 0 || m.key === "agenda",
  ).length;
const pendencia = () => {
  let liberar;
  const pronta = new Promise((ok) => {
    liberar = ok;
  });
  return { pronta, liberar };
};
const abrirModuloAgenda = () =>
  fireEvent.click(
    screen.getAllByRole("button", { name: /^Agenda .*liberadas/ })[0],
  );

it("mostra as seis abas, só a agenda da própria pessoa e o realizado que o servidor devolveu", async () => {
  render(
    <EquipePessoaView
      {...props}
      agenda={[
        atendido("a1", "pac1", "Maria", "2026-10-05"),
        atendido("a2", "pac2", "Joana", "2026-10-05", {
          profissionalRoleUserId: "outro-profissional",
        }),
      ]}
    />,
  );
  expect(
    screen
      .getAllByRole("tab")
      .map((aba) => aba.textContent)
      .join(" | "),
  ).toBe(
    "Visão geral | Agenda | Atendimentos | Pacientes | Acesso | Histórico",
  );
  await waitFor(() => {
    expect(texto("1 de 1 atendidos")).toBeInTheDocument();
  });
  expect(texto("Hoje")).toBeInTheDocument();
  expect(texto("Pacientes atendidos")).toBeInTheDocument();
  irParaAba("Atendimentos");
  expect(texto("60 min")).toBeInTheDocument();
  expect(texto("Maria")).toBeInTheDocument();
  expect(semTexto("Joana")).not.toBeInTheDocument();
});

it("quem não aparece na agenda não ganha agenda nem números inventados", () => {
  render(
    <EquipePessoaView
      {...props}
      pessoa={{ ...pessoa, apareceNaAgenda: false }}
    />,
  );
  expect(texto("Bruno não atende pacientes")).toBeInTheDocument();
  expect(semTexto("Atendimentos neste mês")).not.toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Agenda" })).toBeInTheDocument();
});

it("cargo e perfil só são gravados depois do clique em Salvar acesso, e inativar pede confirmação", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })),
  );
  const onSalvarAcesso = vi.fn(async () => {});
  const onDesativar = vi.fn(async () => {});
  render(
    <EquipePessoaView
      {...props}
      canDeleteUsers
      onSalvarAcesso={onSalvarAcesso}
      onDesativar={onDesativar}
    />,
  );
  irParaAcesso();
  fireEvent.change(screen.getByLabelText("Função / Cargo"), {
    target: { value: "secretaria" },
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
    target: { value: "recepcao" },
  });
  await screen.findByRole("region", { name: "Salvar acesso" });
  expect(onSalvarAcesso).not.toHaveBeenCalled();
  clicar(botao("Salvar acesso"));
  await waitFor(() =>
    expect(onSalvarAcesso).toHaveBeenCalledWith(
      expect.objectContaining({ id: "member" }),
      {
        roleId: "secretaria",
        perfilAcessoId: "recepcao",
      },
    ),
  );
  clicar(botao("Inativar colaborador"));
  expect(await acharBotao(/Desativar Bruno/)).toBeInTheDocument();
  expect(onDesativar).not.toHaveBeenCalled();
});

it("o Dono não pode ser inativado e o histórico só abre com permissão", () => {
  const tela = render(
    <EquipePessoaView
      {...props}
      canDeleteUsers
      canSeeConfigAuditoria={false}
    />,
  );
  expect(botao("Inativar colaborador")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Acesso" })).toBeInTheDocument();
  irParaAba("Histórico");
  expect(
    texto("Você não tem permissão para consultar o histórico."),
  ).toBeInTheDocument();
  tela.unmount();
  render(
    <EquipePessoaView
      {...props}
      perfil={dono}
      canDeleteUsers
      canSeeConfigAuditoria
    />,
  );
  expect(semBotao("Inativar colaborador")).not.toBeInTheDocument();
  irParaAba("Histórico");
  expect(texto("Auditoria da clínica")).toBeInTheDocument();
});

it("falha na agenda esconde os números e sem permissão a consulta não aparece", () => {
  const agenda = [atendido("a1", "pac1", "Maria", "2026-10-05")];
  const tela = render(
    <EquipePessoaView
      {...props}
      agenda={agenda}
      agendaError="Agenda indisponível"
    />,
  );
  expect(screen.getAllByText("Agenda indisponível").length).toBeGreaterThan(0);
  expect(semTexto("Maria")).not.toBeInTheDocument();
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  tela.unmount();
  render(<EquipePessoaView {...props} agenda={agenda} canSeeAgenda={false} />);
  expect(
    screen.getAllByText("Você não tem permissão para consultar a agenda.")
      .length,
  ).toBeGreaterThan(0);
  expect(semTexto("Maria")).not.toBeInTheDocument();
  expect(semBotao("Agendar com Bruno")).not.toBeInTheDocument();
});

it("erro ao carregar as funções não vira acesso vazio", () => {
  render(
    <EquipePessoaView
      {...props}
      isSelf
      perfil={dono}
      permissoesError="Não foi possível carregar as funções."
    />,
  );
  irParaAcesso();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Não foi possível carregar as funções.",
  );
  // Erro de carregamento não pode parecer acesso vazio: nada de "Sem acesso" nem de linhas de módulo.
  expect(semTexto("Sem acesso")).not.toBeInTheDocument();
  expect(semBotao("Expandir configurações da agenda")).not.toBeInTheDocument();
  expect(screen.queryAllByTestId("acesso-dono-linha")).toHaveLength(0);
});

it("o botão de cadastro aparece para quem gerencia a equipe ou é o próprio membro", () => {
  const semAcesso = render(
    <EquipePessoaView {...props} canManageUsers={false} />,
  );
  expect(semBotao("Abrir cadastro do usuário")).not.toBeInTheDocument();
  semAcesso.unmount();
  const gerente = montar();
  clicar(botao("Abrir cadastro do usuário"));
  expect(
    screen.getByRole("dialog", { name: "Cadastro do colaborador" }),
  ).toHaveTextContent("Bruno Silva");
  gerente.unmount();
  render(<EquipePessoaView {...props} canManageUsers={false} isSelf />);
  clicar(botao("Abrir cadastro do usuário"));
  expect(
    screen.getByRole("dialog", { name: "Cadastro do usuário" }),
  ).toHaveTextContent("Bruno Silva");
});

it("salvar o cadastro atualiza o topo sem trocar a identidade do membro", async () => {
  render(
    <EquipePessoaView
      {...props}
      agenda={[atendido("a1", "pac1", "Maria", "2026-10-05")]}
    />,
  );
  clicar(botao("Abrir cadastro do usuário"));
  clicar(botao("Salvar cadastro"));
  expect(
    await screen.findByRole("heading", { name: /Bruno Atualizado/ }),
  ).toBeInTheDocument();
  expect(texto("11999999999")).toBeInTheDocument();
  expect(texto("Aniversário 03/02")).toBeInTheDocument();
  expect(texto("1 de 1 atendidos")).toBeInTheDocument();
});

it("trocar de pessoa fecha o cadastro que estava aberto", () => {
  const tela = montar();
  clicar(botao("Abrir cadastro do usuário"));
  expect(
    screen.getByRole("dialog", { name: "Cadastro do colaborador" }),
  ).toBeInTheDocument();
  tela.rerender(
    <EquipePessoaView
      {...props}
      pessoa={{ ...pessoa, id: "outra-pessoa", nomeCompleto: "Carla Dias" }}
    />,
  );
  expect(
    screen.queryByRole("dialog", { name: "Cadastro do colaborador" }),
  ).not.toBeInTheDocument();
});

it("o Dono vê todas as funções operacionais e todos os módulos, mesmo sem ids de perfil", () => {
  render(
    <EquipePessoaView {...props} isSelf perfil={dono} permissoesPerfil={[]} />,
  );
  const total = fixtures.catalog.filter(
    (p) => p.codigo !== "AGENDA_APARECER",
  ).length;
  expect(total).toBe(fixtures.catalog.length - 1);
  expect(texto(`${total} de ${total} funções`)).toBeInTheDocument();
  irParaAcesso();
  const expandir = semBotao("Expandir configurações da agenda");
  if (expandir) fireEvent.click(expandir);
  expect(screen.getAllByTestId("acesso-dono-linha")).toHaveLength(
    totalModulosDono(),
  );
  expect(
    screen.getByRole("switch", { name: "Ver múltiplas agendas" }),
  ).toHaveAttribute("aria-checked", "false");
});

it("os horários reais incluem domingo, vários turnos e ignoram o intervalo inativo", async () => {
  falsa.horarios.mockResolvedValue([
    faixa(1, "14:00:00", "18:00:00"),
    faixa(1, "08:00:00", "12:00:00"),
    faixa(0, "09:00:00", "11:00:00"),
    faixa(2, "07:00:00", "09:00:00", { ativo: false }),
  ]);
  montar();
  const primeiroTurno = await acharTexto("08:00 - 12:00");
  expect(texto("14:00 - 18:00")).toBeInTheDocument();
  expect(texto("09:00 - 11:00")).toBeInTheDocument();
  expect(primeiroTurno.parentElement).toHaveTextContent(
    "08:00 - 12:00pausa14:00 - 18:00",
  );
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(
    Array.from(document.querySelectorAll(".week-group-label b")).map(
      (b) => b.textContent,
    ),
  ).toEqual([
    "Segunda",
    "Terça",
    "Quarta",
    "Quinta",
    "Sexta",
    "Sábado",
    "Domingo",
  ]);
  expect(screen.getAllByText("Folga")).toHaveLength(5);
  expect(texto("pausa")).toBeInTheDocument();
});

it("salvar no modal de horários recarrega sem reload e avisa a disponibilidade", async () => {
  const onDisponibilidadeInvalidate = vi.fn();
  falsa.horarios.mockResolvedValue([faixa(1, "08:00", "12:00")]);
  render(
    <EquipePessoaView
      {...props}
      canManageDisponibilidade
      onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
    />,
  );
  await acharTexto("08:00 - 12:00");
  clicar(botao("editar"));
  await screen.findByRole("dialog", {
    name: "Disponibilidade do profissional",
  });
  falsa.horarios.mockResolvedValue([faixa(1, "10:00", "16:00")]);
  fireEvent.change(
    await screen.findByLabelText("Segunda-feira, fim do turno 1"),
    { target: { value: "16:00" } },
  );
  fireEvent.change(
    await screen.findByLabelText("Segunda-feira, início do turno 1"),
    { target: { value: "10:00" } },
  );
  clicar(screen.getByRole("button", { name: "Salvar", exact: true }));
  await waitFor(() => expect(falsa.salvarHorario).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(onDisponibilidadeInvalidate).toHaveBeenCalled());
  expect(await acharTexto("10:00 - 16:00")).toBeInTheDocument();
});

it("falha ao carregar horários mostra o erro com nova tentativa, e a tentativa vazia mostra o vazio", async () => {
  falsa.horarios.mockRejectedValueOnce(new Error("Horários indisponíveis"));
  montar();
  expect(await acharTexto(/Horários indisponíveis/)).toBeInTheDocument();
  expect(semTexto("Folga")).not.toBeInTheDocument();
  falsa.horarios.mockResolvedValue([]);
  clicar(botao("Tentar novamente"));
  expect(
    await acharTexto("Horário de atendimento ainda não definido"),
  ).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("pacientes atendidos são botões acessíveis e a ficha completa repassa o id e o CPF", async () => {
  const onSelectPatient = vi.fn();
  render(
    <EquipePessoaView
      {...props}
      onSelectPatient={onSelectPatient}
      agenda={[
        atendido("a1", "pac1", "Maria", "2026-10-05", {
          pacienteCpf: "11122233344",
        }),
        atendido("a2", "pac2", "Joana", "2026-10-02", {
          pacienteCpf: "55566677788",
        }),
      ]}
    />,
  );
  irParaAba("Pacientes");
  clicar(botao("Abrir histórico de Maria"));
  expect(onSelectPatient).not.toHaveBeenCalled();
  clicar(botao("Ficha completa do paciente"));
  expect(onSelectPatient).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: "pac1", cpf: "11122233344" }),
  );
  onSelectPatient.mockClear();
  clicar(botao(/Pacientes de Bruno/));
  clicar(botao("Abrir histórico de Joana"));
  expect(onSelectPatient).not.toHaveBeenCalled();
  clicar(botao("Ficha completa do paciente"));
  expect(onSelectPatient).toHaveBeenLastCalledWith(
    expect.objectContaining({ id: "pac2", cpf: "55566677788" }),
  );
});

const doMes = [
  atendido("c1", "pacC", "Carlos Ativo", "2026-10-02"),
  atendido("c2", "pacA", "André Inativo", "2026-10-03"),
];

it("a aba Pacientes esconde os inativos e permite incluí-los com o botão Incluir inativados", async () => {
  falsa.inativos.mockResolvedValue([{ id: "pacA", ativo: false }]);
  render(<EquipePessoaView {...props} agenda={doMes} />);
  irParaAba("Pacientes");
  expect(
    await acharBotao("Abrir histórico de Carlos Ativo"),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(
      semBotao("Abrir histórico de André Inativo"),
    ).not.toBeInTheDocument(),
  );
  expect(screen.getByLabelText("Buscar paciente por nome")).toBeInTheDocument();
  clicar(botao("Incluir inativados"));
  expect(botao("Abrir histórico de André Inativo")).toHaveTextContent(
    "INATIVO",
  );
});

it("quando todos os atendidos são inativos mostra o vazio informativo e o botão para ver inativados", async () => {
  falsa.inativos.mockResolvedValue([{ id: "pacA", ativo: false }]);
  render(<EquipePessoaView {...props} agenda={[doMes[1]]} />);
  irParaAba("Pacientes");
  expect(await acharTexto("0 ativos · 1 inativo")).toBeInTheDocument();
  clicar(botao(/Ver inativado/));
  expect(botao("Abrir histórico de André Inativo")).toHaveTextContent(
    "INATIVO",
  );
});

it("reconhece o paciente inativo pela API de inativos mesmo quando a agenda não traz a marca", async () => {
  falsa.inativos.mockResolvedValue([
    { id: "pacX", nomeCompleto: "Paciente Inativo da API", ativo: false },
  ]);
  render(
    <EquipePessoaView
      {...props}
      agenda={[atendido("x1", "pacX", "Paciente Inativo da API", "2026-10-02")]}
    />,
  );
  irParaAba("Pacientes");
  fireEvent.click(await acharBotao(/Ver inativado/));
  expect(botao("Abrir histórico de Paciente Inativo da API")).toHaveTextContent(
    "INATIVO",
  );
});

const telaDono = (extra = {}) => (
  <EquipePessoaView
    {...props}
    isSelf
    perfil={dono}
    permissoesPerfil={[]}
    {...extra}
  />
);
const chave = (nome) => screen.getByRole("switch", { name: nome });
const abrirOpcoesAgenda = () =>
  clicar(botao("Expandir configurações da agenda"));

it("o Dono grava as opções da agenda, confirma o estado e avisa os callbacks", async () => {
  const onEquipeInvalidate = vi.fn();
  const onDisponibilidadeInvalidate = vi.fn();
  render(telaDono({ onEquipeInvalidate, onDisponibilidadeInvalidate }));
  irParaAcesso();
  abrirOpcoesAgenda();
  fireEvent.click(chave("Ver múltiplas agendas"));
  await waitFor(() =>
    expect(falsa.gravar).toHaveBeenNthCalledWith(1, "member", {
      usuarioId: "usuario-id",
      roleId: "dentista",
      agendaMultiVer: true,
    }),
  );
  await waitFor(() =>
    expect(chave("Ver múltiplas agendas")).toHaveAttribute(
      "aria-checked",
      "true",
    ),
  );
  fireEvent.click(chave("Aparecer na agenda"));
  await waitFor(() =>
    expect(falsa.gravar).toHaveBeenNthCalledWith(2, "member", {
      usuarioId: "usuario-id",
      roleId: "dentista",
      apareceNaAgenda: false,
    }),
  );
  await waitFor(() =>
    expect(chave("Aparecer na agenda")).toHaveAttribute(
      "aria-checked",
      "false",
    ),
  );
  expect(onEquipeInvalidate).toHaveBeenCalledTimes(2);
  expect(onDisponibilidadeInvalidate).toHaveBeenCalledWith({
    scope: "role",
    roleUserId: "member",
  });
});

it("erro ao gravar a opção mantém o valor anterior e outra pessoa não altera o Dono", async () => {
  falsa.gravar.mockRejectedValue(new Error("Falha ao salvar opção"));
  const tela = render(telaDono());
  irParaAcesso();
  abrirOpcoesAgenda();
  fireEvent.click(chave("Ver múltiplas agendas"));
  expect(await acharTexto("Falha ao salvar opção")).toBeInTheDocument();
  expect(chave("Ver múltiplas agendas")).toHaveAttribute(
    "aria-checked",
    "false",
  );
  tela.unmount();
  falsa.gravar.mockClear();
  render(telaDono({ isSelf: false }));
  irParaAcesso();
  abrirOpcoesAgenda();
  expect(chave("Ver múltiplas agendas")).toBeDisabled();
  fireEvent.click(chave("Ver múltiplas agendas"));
  expect(falsa.gravar).not.toHaveBeenCalled();
});

it("trocar de clínica descarta os horários antigos e cancela a consulta", async () => {
  falsa.horarios.mockResolvedValueOnce([faixa(1, "11:00", "13:00")]);
  const pendente = pendencia();
  falsa.horarios.mockReturnValueOnce(pendente.pronta);
  const tela = montar();
  expect(await acharTexto("11:00 - 13:00")).toBeInTheDocument();
  tela.rerender(<EquipePessoaView {...props} orgId="outra-clinica" />);
  expect(semTexto("11:00 - 13:00")).not.toBeInTheDocument();
  expect(falsa.horarios.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => {
    pendente.liberar([faixa(1, "01:00", "02:00")]);
  });
  expect(texto("01:00 - 02:00")).toBeInTheDocument();
});

it("gravação pendente trava os interruptores e não atualiza a outra clínica ao concluir", async () => {
  const onEquipeInvalidate = vi.fn();
  const pendente = pendencia();
  falsa.gravar.mockReturnValueOnce(pendente.pronta);
  const tela = render(telaDono({ onEquipeInvalidate }));
  irParaAcesso();
  abrirOpcoesAgenda();
  fireEvent.click(chave("Ver múltiplas agendas"));
  await waitFor(() => expect(chave("Aparecer na agenda")).toBeDisabled());
  expect(chave("Ver múltiplas agendas")).toBeDisabled();
  tela.rerender(telaDono({ onEquipeInvalidate, orgId: "outra-clinica" }));
  await act(async () => {
    pendente.liberar({});
  });
  expect(onEquipeInvalidate).not.toHaveBeenCalled();
});

it("as opções da agenda começam recolhidas, abrem logo abaixo da linha Agenda e não ficam no menu", () => {
  render(telaDono());
  irParaAcesso();
  expect(
    screen.queryByRole("group", { name: "Opções da agenda" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  abrirOpcoesAgenda();
  const grupo = screen.getByRole("group", { name: "Opções da agenda" });
  const linhaAgenda = screen
    .getAllByTestId("acesso-dono-linha")
    .find((linha) => within(linha).queryByText("Agenda"));
  expect(linhaAgenda.nextElementSibling).toContainElement(grupo);
  expect(
    within(screen.getByLabelText("O menu de Bruno")).queryByText(
      "Opções da agenda",
    ),
  ).not.toBeInTheDocument();
});

it("mostra uma linha por dia: Segunda com dois turnos e Terça a Sexta repetidas", async () => {
  falsa.horarios.mockResolvedValue([
    faixa(1, "13:00", "19:00"),
    faixa(1, "08:00", "12:00"),
    ...[2, 3, 4, 5].map((dia) => faixa(dia, "08:00", "18:00")),
  ]);
  montar();
  const segunda = (await acharTexto("Segunda")).closest(".week-group-row");
  expect(segunda).toHaveTextContent("08:00 - 12:00pausa13:00 - 19:00");
  expect(screen.getAllByText("08:00 - 18:00")).toHaveLength(4);
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(semTexto("Terça a Sexta")).not.toBeInTheDocument();
  expect(screen.getAllByText("Folga")).toHaveLength(2);
  expect(texto("Sábado").closest(".week-group-row")).toHaveTextContent("Folga");
  expect(texto("Domingo").closest(".week-group-row")).toHaveTextContent(
    "Folga",
  );
});

it("cada dia mostra o seu próprio horário, com folga nos dias sem turno", async () => {
  falsa.horarios.mockResolvedValue([
    faixa(1, "08:00", "18:00"),
    faixa(3, "08:00", "18:00"),
    faixa(4, "08:00", "17:00"),
    faixa(5, "08:00", "16:00"),
  ]);
  montar();
  await acharTexto("Quinta");
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(texto("Quinta").closest(".week-group-row")).toHaveTextContent(
    "08:00 - 17:00",
  );
  expect(screen.getAllByText("Folga")).toHaveLength(3);
  ["Terça", "Sábado", "Domingo"].forEach((dia) =>
    expect(texto(dia).closest(".week-group-row")).toHaveTextContent("Folga"),
  );
});

it("ordena os turnos de cada dia, com pausa entre eles", async () => {
  falsa.horarios.mockResolvedValue([
    faixa(1, "14:00", "18:00"),
    faixa(1, "08:00", "12:00"),
    faixa(2, "14:00", "18:00"),
    faixa(2, "08:00", "12:00"),
    faixa(3, "14:00", "19:00"),
    faixa(3, "08:00", "12:00"),
  ]);
  montar();
  const segunda = (await acharTexto("Segunda")).closest(".week-group-row");
  expect(segunda).toHaveTextContent("08:00 - 12:00pausa14:00 - 18:00");
  expect(texto("Terça").closest(".week-group-row")).toHaveTextContent(
    "08:00 - 12:00pausa14:00 - 18:00",
  );
  expect(texto("Quarta").closest(".week-group-row")).toHaveTextContent(
    "08:00 - 12:00pausa14:00 - 19:00",
  );
  expect(screen.getAllByText("pausa")).toHaveLength(3);
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
});

it("sem folga quando há atendimento em todos os dias, inclusive Domingo", async () => {
  falsa.horarios.mockResolvedValue(
    [0, 1, 2, 3, 4, 5, 6].map((dia) => faixa(dia, "08:00", "18:00")),
  );
  montar();
  await acharTexto("Domingo");
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(screen.getAllByText("08:00 - 18:00")).toHaveLength(7);
  expect(semTexto("Folga")).not.toBeInTheDocument();
});

it("sem horários ativos mostra o vazio com Definir horário, sem linhas de dia", async () => {
  render(<EquipePessoaView {...props} canManageDisponibilidade />);
  expect(
    await acharTexto("Horário de atendimento ainda não definido"),
  ).toBeInTheDocument();
  expect(botao("Definir horário")).toBeInTheDocument();
  expect(semTexto("Folga")).not.toBeInTheDocument();
});

it("Alterar Acesso do cadastro com alteração não salva na aba Acesso mantém a aba e o rascunho, sem confirmação", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })),
  );
  montar();
  irParaAcesso();
  fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
    target: { value: "recepcao" },
  });
  await screen.findByRole("region", { name: "Salvar acesso" });
  clicar(botao("Abrir cadastro do usuário"));
  clicar(botao("Alterar Acesso & Permissões"));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("tab", { name: "Acesso", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expect(
    screen.getByRole("region", { name: "Salvar acesso" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue(
    "recepcao",
  );
  vi.unstubAllGlobals();
});

it("perfil comum não mostra o chevron nem as opções da agenda", () => {
  montar();
  irParaAcesso();
  expect(semBotao("Expandir configurações da agenda")).not.toBeInTheDocument();
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
});

it("o modal de inativação exige a senha e pode ser cancelado", async () => {
  const onDesativar = vi.fn(async () => {});
  render(
    <EquipePessoaView {...props} canDeleteUsers onDesativar={onDesativar} />,
  );
  clicar(botao("Inativar colaborador"));
  expect(await acharTexto("Inativar colaborador?")).toBeInTheDocument();
  clicar(botao(/Desativar Bruno/));
  expect(
    await acharTexto("Informe sua senha para confirmar a inativação."),
  ).toBeInTheDocument();
  expect(onDesativar).not.toHaveBeenCalled();
  clicar(botao("Cancelar"));
  expect(semTexto("Inativar colaborador?")).not.toBeInTheDocument();
  expect(botao("Inativar colaborador")).toBeInTheDocument();
});

it("a aba Acesso é uma coluna só, com Cargo e Perfil e sem cartões laterais redundantes", () => {
  montar();
  irParaAcesso();
  expect(texto("Cargo na Clínica")).toBeInTheDocument();
  expect(texto("Perfil e Níveis de Acesso")).toBeInTheDocument();
  // só os dois cartões (Cargo e Perfil): nenhum cartão lateral a mais
  expect(screen.getAllByTestId("acesso-card")).toHaveLength(2);
});

it("a aba Atendimentos tem botão do paciente e chama onSelectPatient", () => {
  const onSelectPatient = vi.fn();
  render(
    <EquipePessoaView
      {...props}
      onSelectPatient={onSelectPatient}
      agenda={[atendido("ca1", "pacCA", "Carlos Alberto", "2026-10-05")]}
    />,
  );
  irParaAba("Atendimentos");
  clicar(botao("Abrir histórico de Carlos Alberto"));
  expect(onSelectPatient).toHaveBeenCalledWith(
    expect.objectContaining({ id: "pacCA", name: "Carlos Alberto" }),
  );
});

it("mostra a grade da clínica quando a resposta manda seguir o horário da clínica", async () => {
  falsa.horarios.mockResolvedValue({
    seguirHorarioClinica: true,
    turnos: [],
    gradeClinica: [faixa(1, "08:00", "17:00", { ativo: true })],
  });
  montar();
  expect(await acharTexto("08:00 - 17:00")).toBeInTheDocument();
});

it("sem canManageDisponibilidade não há botão para editar o horário", async () => {
  falsa.horarios.mockResolvedValue([faixa(1, "08:00", "12:00")]);
  render(<EquipePessoaView {...props} canManageDisponibilidade={false} />);
  await acharTexto("08:00 - 12:00");
  expect(texto("Horário de atendimento")).toBeInTheDocument();
  expect(semBotao("editar")).not.toBeInTheDocument();
});

it("com canManageDisponibilidade o botão aparece, sem depender do tipo da organização, e abre o modal", async () => {
  falsa.horarios.mockResolvedValue([faixa(1, "08:00", "12:00")]);
  render(
    <EquipePessoaView {...props} tipoOrg="autonomo" canManageDisponibilidade />,
  );
  await acharTexto("08:00 - 12:00");
  clicar(botao("editar"));
  expect(
    await screen.findByRole("dialog", {
      name: "Disponibilidade do profissional",
    }),
  ).toBeInTheDocument();
});

it("o topo não tem o botão Mudar acesso; o acesso se muda pelo cadastro e pela aba Acesso", () => {
  montar();
  expect(semBotao(/Mudar acesso/i)).not.toBeInTheDocument();
  clicar(botao("Abrir cadastro do usuário"));
  expect(botao("Alterar Acesso & Permissões")).toBeInTheDocument();
});

it("a aba Acesso separa o Cargo do Perfil e mostra a matriz de módulos", () => {
  montar();
  irParaAcesso();
  expect(texto("Cargo na Clínica")).toBeInTheDocument();
  expect(texto("Perfil e Níveis de Acesso")).toBeInTheDocument();
  expect(texto("Ações rápidas:")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Função / Cargo"), {
    target: { value: "secretaria" },
  });
  expect(botao("Salvar cargo")).toBeInTheDocument();
  expect(
    screen.getByRole("group", { name: "Módulos do perfil" }),
  ).toBeInTheDocument();
});

it("a aba Acesso mostra o cartão do perfil com Alterar perfil e a lista flutuante de perfis", () => {
  montar();
  irParaAcesso();
  clicar(botao("Alterar perfil"));
  const lista = screen.getByRole("listbox", { name: "Perfis Disponíveis" });
  expect(within(lista).getByText("Recepção")).toBeInTheDocument();
});

it("o nome amigável completo mantém o tratamento dos médicos", async () => {
  render(
    <EquipePessoaView
      {...props}
      pessoa={{ ...pessoa, nomeCompleto: "Dra. Amanda Souza" }}
      agenda={[atendido("m1", "pacM", "Maria", "2026-10-02")]}
    />,
  );
  irParaAba("Pacientes");
  expect(texto("Pacientes atendidos · Este mês")).toBeInTheDocument();
  clicar(botao("Abrir histórico de Maria"));
  expect(texto("Dra. Amanda com")).toBeInTheDocument();
  expect(botao(/Pacientes de Dra\. Amanda/)).toBeInTheDocument();
});

it("ao personalizar as funções e clicar em Salvar acesso abre o modal de decisão", async () => {
  montar();
  irParaAcesso();
  abrirModuloAgenda();
  fireEvent.click(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EDITAR") }),
  );
  expect(
    screen.getByRole("group", { name: "Módulos do perfil" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("group", { name: "Nível em Agenda" }),
  ).toHaveTextContent("Tudo");
  expect(botao("Restaurar")).toBeInTheDocument();
  clicar(botao("Salvar acesso"));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(botao("Confirmar e salvar")).toBeInTheDocument();
});

const amostras = [
  ["p1", "Ana Adulta", "2026-10-01", "1990-03-10", "Feminino", 1],
  ["p2", "Bia Menor", "2026-10-02", "2016-05-20", "Feminino", 1],
  ["p3", "Caio Frequente", "2026-10-03", "1992-01-15", "Masculino", 3],
  ["p4", "Davi Idoso", "2026-10-04", "1950-07-01", "Masculino", 1],
];
const agendaAmostras = amostras.flatMap(([id, nome, dia, , , vezes]) =>
  Array.from({ length: vezes }, (_, i) =>
    atendido(`${id}-${i}`, id, nome, dia),
  ),
);
const fichasAmostras = amostras.map(([id, nome, , nascimento, sexo]) => ({
  id,
  nomeCompleto: nome,
  dataNascimento: nascimento,
  sexo,
  ativo: true,
}));
const nomesListados = () =>
  screen
    .getAllByRole("button", { name: /^Abrir histórico de / })
    .map((b) =>
      b.getAttribute("aria-label").replace("Abrir histórico de ", ""),
    );

it("filtra os pacientes por sexo e faixa etária e ordena pelos que mais vieram", async () => {
  falsa.lista.mockResolvedValue(fichasAmostras);
  render(<EquipePessoaView {...props} agenda={agendaAmostras} />);
  irParaAba("Pacientes");
  await acharBotao("Abrir histórico de Ana Adulta");
  expect(nomesListados()).toHaveLength(4);
  clicar(botao("Filtros de pacientes"));
  clicar(botao("Mulher"));
  expect(nomesListados().sort()).toEqual(["Ana Adulta", "Bia Menor"]);
  fireEvent.click(screen.getByRole("radio", { name: /Menores/ }));
  expect(nomesListados()).toEqual(["Bia Menor"]);
  clicar(botao("Limpar"));
  expect(nomesListados()).toHaveLength(4);
  clicar(botao("Homem"));
  fireEvent.change(
    screen.getByRole("combobox", { name: "Ordenar pacientes" }),
    { target: { value: "mais_atendimentos" } },
  );
  expect(nomesListados()).toEqual(["Caio Frequente", "Davi Idoso"]);
});

it("o cartão do paciente mostra idade e sexo no subtítulo", async () => {
  falsa.lista.mockResolvedValue([
    {
      id: "pacP",
      nomeCompleto: "Pedro Alcantara",
      dataNascimento: "1996-03-10",
      sexo: "Masculino",
      ativo: true,
    },
  ]);
  render(
    <EquipePessoaView
      {...props}
      agenda={[atendido("p1", "pacP", "Pedro Alcantara", "2026-10-05")]}
    />,
  );
  irParaAba("Pacientes");
  await waitFor(() =>
    expect(botao("Abrir histórico de Pedro Alcantara")).toHaveTextContent(
      "30 anos · Masculino",
    ),
  );
});

it("ao customizar uma função o módulo ganha selo, a função ganha realce e a diferença aparece ao passar o mouse", () => {
  montar();
  irParaAcesso();
  abrirModuloAgenda();
  fireEvent.click(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EDITAR") }),
  );
  const modulo = screen
    .getAllByTestId("acesso-modulo")
    .find((m) => within(m).queryByText("Agenda"));
  expect(
    within(modulo).getByTitle(/modificaç(ão|ões) neste módulo/),
  ).toBeInTheDocument();
  expect(within(modulo).getByText("+ Adicionada")).toBeInTheDocument();
  expect(
    screen.getByRole("group", { name: "Nível em Agenda" }),
  ).toHaveTextContent("Tudo");
  const pilula = screen.getByLabelText("Ver detalhes das diferenças aplicadas");
  fireEvent.mouseEnter(pilula.parentElement);
  expect(
    screen.getAllByText(rotuloFuncao("AGENDA_EDITAR")).length,
  ).toBeGreaterThan(1);
});

it("desmarcar uma função de base com dependentes pede confirmação, e marcar uma subfunção marca a base", () => {
  const tela = montar();
  irParaAcesso();
  abrirModuloAgenda();
  fireEvent.click(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_VER") }),
  );
  const janela = screen.getByRole("dialog");
  expect(janela).toHaveTextContent("Desativar função de base?");
  expect(
    within(janela).getByText(rotuloFuncao("AGENDA_CRIAR")),
  ).toBeInTheDocument();
  expect(
    within(janela).getByRole("button", {
      name: "Desativar funções dependentes",
    }),
  ).toBeInTheDocument();
  fireEvent.click(
    within(janela).getByRole("button", { name: "Manter visualização" }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_VER") }),
  ).toBeChecked();
  tela.unmount();
  render(<EquipePessoaView {...props} permissoesPerfil={[]} />);
  irParaAcesso();
  abrirModuloAgenda();
  fireEvent.click(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_CRIAR") }),
  );
  // O nome ganha a etiqueta "+ Adicionada" quando a função entra no rascunho.
  expect(
    screen.getByRole("checkbox", {
      name: new RegExp(`^${rotuloFuncao("AGENDA_VER")}`),
    }),
  ).toBeChecked();
});

it("o modal de decisão lista e conta os colaboradores que usam o perfil", async () => {
  render(
    <EquipePessoaView
      {...props}
      pessoas={[
        pessoa,
        { ...pessoa, id: "p2", nomeCompleto: "Carla Dias" },
        {
          ...pessoa,
          id: "p3",
          nomeCompleto: "Dani Melo",
          perfilAcessoId: "recepcao",
        },
      ]}
    />,
  );
  irParaAcesso();
  abrirModuloAgenda();
  fireEvent.click(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EDITAR") }),
  );
  clicar(botao("Salvar acesso"));
  const janela = await screen.findByRole("dialog");
  expect(janela).toHaveTextContent(
    "Utilizado por 2 colaborador(es): Bruno Silva, Carla Dias",
  );
  expect(botao("Confirmar e salvar")).toBeInTheDocument();
});

it("ao criar um perfil novo sugere um nome único e avisa na hora se o nome já existe", async () => {
  montar();
  irParaAcesso();
  abrirModuloAgenda();
  fireEvent.click(
    screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EDITAR") }),
  );
  clicar(botao("Salvar acesso"));
  fireEvent.click(
    await screen.findByRole("radio", { name: /Criar um novo perfil/ }),
  );
  const campo = screen.getByLabelText("Nome do novo perfil *");
  expect(campo).toHaveValue("Clínico (Personalizado)");
  expect(
    semTexto("Já existe um perfil com este nome nesta clínica."),
  ).not.toBeInTheDocument();
  fireEvent.change(campo, { target: { value: "Recepção" } });
  expect(
    texto("Já existe um perfil com este nome nesta clínica."),
  ).toBeInTheDocument();
  expect(botao("Confirmar e salvar")).toBeInTheDocument();
});

it("contagem única de funções: ignora AGENDA_APARECER e o Dono vê o total", () => {
  const permissoes = [
    {
      permissaoId: "p1",
      codigo: "AGENDA_APARECER",
      nome: "Aparecer na agenda",
      moduloCodigo: "AGENDA",
    },
    {
      permissaoId: "p2",
      codigo: "AGENDA_MULTI_VER",
      nome: "Ver agenda de todos",
      moduloCodigo: "AGENDA",
    },
    {
      permissaoId: "p3",
      codigo: "PACIENTE_VER",
      nome: "Ver pacientes",
      moduloCodigo: "PACIENTE",
    },
  ];
  const tela = render(
    <EquipePessoaView
      {...props}
      permissoes={permissoes}
      permissoesPerfil={["p1", "p3"]}
    />,
  );
  expect(texto(/\d+ de \d+ funções/)).toHaveTextContent("1 de 2 funções");
  tela.rerender(
    <EquipePessoaView
      {...props}
      perfil={{ id: "dono", nome: "Dono", codigo: "DONO" }}
      permissoes={permissoes}
      permissoesPerfil={[]}
    />,
  );
  expect(texto(/\d+ de \d+ funções/)).toHaveTextContent("2 de 2 funções");
});

it("raiz da ficha: anel de foco #00a88e 2px offset 2 para button (forte) e input (sem forcar o proprio)", () => {
  const { container } = montar();
  const raiz = container.querySelector(".equipe-pessoa");
  expect(raiz).not.toBeNull();
  const c = (raiz.getAttribute("class") || "").split(/\s+/);
  for (const seletor of [
    "_button:focus-visible",
    "_:where(input:focus-visible)",
  ])
    for (const k of [
      "outline",
      "outline-2",
      "outline-offset-2",
      "outline-[#00a88e]",
    ])
      expect(c).toContain(`[&${seletor}]:${k}`);
  // select e link ficam fora (o antes so cobria button e input)
  expect(c.some((k) => /select|\[&_a|\[&_:focus-visible/.test(k))).toBe(false);
});
