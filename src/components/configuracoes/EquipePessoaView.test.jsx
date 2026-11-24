import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import fixtures from "../../test/fixtures/equipePrototype.json";
import { summarizeModules } from "./perfis/regrasPerfil";
import EquipePessoaView from "./EquipePessoaView";

const api = vi.hoisted(() => ({
  buscar: vi.fn(),
  atualizar: vi.fn(),
  update: vi.fn(),
  get: vi.fn(),
  inativos: vi.fn(),
  list: vi.fn(),
  sessao: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: api.buscar, atualizar: api.atualizar },
  equipeApi: { update: api.update, get: api.get },
  pacientesApi: { inativos: api.inativos, listInativos: api.inativos, list: api.list, get: vi.fn() },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (e, fallback) => e?.message || fallback,
  getOrgId: vi.fn(() => "org"),
  setOrgId: vi.fn(),
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
// toast estável entre renders: o modal de horários recarrega quando a função muda de identidade
vi.mock("../../contexts/useToast.js", () => { const toast = { success: vi.fn(), error: vi.fn() }; return { useToast: () => toast }; });
vi.mock("../../hooks/usePapel.js", async (orig) => ({ ...(await orig()), usePapel: () => ({ isDono: true }) }));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: api.sessao, signInWithPassword: vi.fn(async () => ({ error: null })) } },
}));
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => <div>Auditoria da clínica</div> }));
// Cartão falso do cadastro: só os três botões que a ficha usa.
vi.mock("./UsuarioCadastroModal", () => ({
  default: ({ pessoa, isSelf, onClose, onSaved, onAlterarAcesso }) => (
    <div role="dialog" aria-label={isSelf ? "Cadastro do usuário" : "Cadastro do colaborador"}>
      <p>{pessoa.nomeCompleto}</p>
      <button
        type="button"
        onClick={() =>
          onSaved({
            id: "outro-id",
            nomeCompleto: "Bruno Atualizado",
            telefone: "11999999999",
            dataNascimento: "1990-02-03",
          })
        }
      >
        Salvar cadastro
      </button>
      <button type="button" onClick={onClose}>
        Fechar cadastro
      </button>
      <button type="button" onClick={onAlterarAcesso}>
        Alterar Acesso & Permissões
      </button>
    </div>
  ),
}));

beforeEach(() => {
  api.buscar.mockResolvedValue([]);
  api.atualizar.mockResolvedValue([]);
  api.update.mockResolvedValue({});
  api.inativos.mockResolvedValue([]);
  api.list.mockResolvedValue([]);
  api.sessao.mockResolvedValue({ data: { session: { user: { email: "dono@clinica.test" } } } });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const nomeDe = (codigo) => fixtures.catalog.find((p) => p.codigo === codigo).nome;
const clinico = { id: "clinico", nome: "Clínico", codigo: "CLINICO", organizacaoSaudeDonaId: "org" };
const recepcao = { id: "recepcao", nome: "Recepção", codigo: "RECEPCAO", organizacaoSaudeDonaId: "org" };
const dono = { id: "dono", nome: "Dono", codigo: "DONO" };
const pessoa = {
  id: "member",
  usuarioId: "usuario-id",
  nomeCompleto: "Bruno Silva",
  roleId: "dentista",
  roleName: "DENTISTA",
  perfilAcessoId: "clinico",
  perfilAcessoNome: "Clínico",
  email: "bruno@clinica.test",
  ativo: true,
  apareceNaAgenda: true,
};
const props = {
  pessoa,
  orgId: "org",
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
const ag = (id, pacienteId, pacienteNome, dataAgendamento, statusCodigo, extra = {}) => ({
  id,
  profissionalRoleUserId: "member",
  pacienteId,
  pacienteNome,
  dataAgendamento,
  statusCodigo,
  ...extra,
});
const feito = (id, pacienteId, nome, dia, extra = {}) =>
  ag(id, pacienteId, nome, dia, "realizado", { horaInicio: "09:00:00", horaFim: "10:00:00", ...extra });
const abrirAba = (nome) => fireEvent.click(screen.getByRole("tab", { name: nome, exact: true }));
const abrirAcesso = () => abrirAba("Acesso");
const turno = (diaSemana, horaInicio, horaFim, extra = {}) => ({ diaSemana, horaInicio, horaFim, ...extra });
// Módulos que a matriz do Dono mostra: os que têm função no catálogo; a Agenda sempre entra.
const modulosDoDono = () =>
  summarizeModules(fixtures.catalog, []).filter((m) => m.tot > 0 || m.key === "agenda").length;
const adiado = () => {
  let resolver;
  const promessa = new Promise((ok) => {
    resolver = ok;
  });
  return { promessa, resolver };
};
const expandirModuloAgenda = () => fireEvent.click(screen.getAllByRole("button", { name: /^Agenda .*liberadas/ })[0]);

it("mostra as seis abas, só a agenda da própria pessoa e o realizado que o servidor devolveu", async () => {
  render(
    <EquipePessoaView
      {...props}
      agenda={[feito("a1", "pac1", "Maria", "2026-10-05"), feito("a2", "pac2", "Joana", "2026-10-05", { profissionalRoleUserId: "outro" })]}
    />,
  );
  expect(screen.getAllByRole("tab").map((a) => a.textContent)).toEqual([
    "Visão geral",
    "Agenda",
    "Atendimentos",
    "Pacientes",
    "Acesso",
    "Histórico",
  ]);
  await waitFor(() => {
    expect(screen.getByText("1 de 1 atendidos")).toBeInTheDocument();
  });
  expect(screen.getByText("Hoje")).toBeInTheDocument();
  expect(screen.getByText("Pacientes atendidos")).toBeInTheDocument();
  abrirAba("Atendimentos");
  expect(screen.getByText("60 min")).toBeInTheDocument();
  expect(screen.getByText("Maria")).toBeInTheDocument();
  expect(screen.queryByText("Joana")).not.toBeInTheDocument();
});

it("quem não aparece na agenda não ganha agenda nem números inventados", () => {
  render(<EquipePessoaView {...props} pessoa={{ ...pessoa, apareceNaAgenda: false }} />);
  expect(screen.getByText("Bruno não atende pacientes")).toBeInTheDocument();
  expect(screen.queryByText("Atendimentos neste mês")).not.toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Agenda" })).toBeInTheDocument();
});

it("cargo e perfil só são gravados depois do clique em Salvar acesso, e inativar pede confirmação", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })));
  const onSalvarAcesso = vi.fn(async () => {});
  const onDesativar = vi.fn(async () => {});
  render(<EquipePessoaView {...props} canDeleteUsers onSalvarAcesso={onSalvarAcesso} onDesativar={onDesativar} />);
  abrirAcesso();
  fireEvent.change(screen.getByLabelText("Função / Cargo"), { target: { value: "secretaria" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), { target: { value: "recepcao" } });
  await screen.findByRole("region", { name: "Salvar acesso" });
  expect(onSalvarAcesso).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Salvar acesso" }));
  await waitFor(() =>
    expect(onSalvarAcesso).toHaveBeenCalledWith(expect.objectContaining({ id: "member" }), {
      roleId: "secretaria",
      perfilAcessoId: "recepcao",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Inativar colaborador" }));
  expect(await screen.findByRole("button", { name: /Desativar Bruno/ })).toBeInTheDocument();
  expect(onDesativar).not.toHaveBeenCalled();
});

it("o Dono não pode ser inativado e o histórico só abre com permissão", () => {
  const view = render(<EquipePessoaView {...props} canDeleteUsers canSeeConfigAuditoria={false} />);
  expect(screen.getByRole("button", { name: "Inativar colaborador" })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Acesso" })).toBeInTheDocument();
  abrirAba("Histórico");
  expect(screen.getByText("Você não tem permissão para consultar o histórico.")).toBeInTheDocument();
  view.unmount();
  render(<EquipePessoaView {...props} perfil={dono} canDeleteUsers canSeeConfigAuditoria />);
  expect(screen.queryByRole("button", { name: "Inativar colaborador" })).not.toBeInTheDocument();
  abrirAba("Histórico");
  expect(screen.getByText("Auditoria da clínica")).toBeInTheDocument();
});

it("falha na agenda esconde os números e sem permissão a consulta não aparece", () => {
  const agenda = [feito("a1", "pac1", "Maria", "2026-10-05")];
  const view = render(<EquipePessoaView {...props} agenda={agenda} agendaError="Agenda indisponível" />);
  expect(screen.getAllByText("Agenda indisponível").length).toBeGreaterThan(0);
  expect(screen.queryByText("Maria")).not.toBeInTheDocument();
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  view.unmount();
  render(<EquipePessoaView {...props} agenda={agenda} canSeeAgenda={false} />);
  expect(screen.getAllByText("Você não tem permissão para consultar a agenda.").length).toBeGreaterThan(0);
  expect(screen.queryByText("Maria")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Agendar com Bruno" })).not.toBeInTheDocument();
});

it("erro ao carregar as funções não vira acesso vazio", () => {
  render(
    <EquipePessoaView
      {...props}
      isSelf
      perfil={dono}
      permissoes={[]}
      permissoesPerfil={[]}
      permissoesError="Não foi possível carregar as funções."
    />,
  );
  abrirAcesso();
  expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível carregar as funções.");
  // Erro de carregamento não pode parecer acesso vazio: nada de "Sem acesso" nem de linhas de módulo.
  expect(screen.queryByText("Sem acesso")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Expandir configurações da agenda" })).not.toBeInTheDocument();
  expect(document.querySelectorAll(".lvrow")).toHaveLength(0);
});

it("o botão de cadastro aparece para quem gerencia a equipe ou é o próprio membro", () => {
  const semPermissao = render(<EquipePessoaView {...props} canManageUsers={false} />);
  expect(screen.queryByRole("button", { name: "Abrir cadastro do usuário" })).not.toBeInTheDocument();
  semPermissao.unmount();
  const gestor = render(<EquipePessoaView {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  expect(screen.getByRole("dialog", { name: "Cadastro do colaborador" })).toHaveTextContent("Bruno Silva");
  gestor.unmount();
  render(<EquipePessoaView {...props} canManageUsers={false} isSelf />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  expect(screen.getByRole("dialog", { name: "Cadastro do usuário" })).toHaveTextContent("Bruno Silva");
});

it("salvar o cadastro atualiza o topo sem trocar a identidade do membro", async () => {
  render(<EquipePessoaView {...props} agenda={[feito("a1", "pac1", "Maria", "2026-10-05")]} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar cadastro" }));
  expect(await screen.findByRole("heading", { name: /Bruno Atualizado/ })).toBeInTheDocument();
  expect(screen.getByText("11999999999")).toBeInTheDocument();
  expect(screen.getByText("Aniversário 03/02")).toBeInTheDocument();
  expect(screen.getByText("1 de 1 atendidos")).toBeInTheDocument();
});

it("trocar de pessoa fecha o cadastro que estava aberto", () => {
  const view = render(<EquipePessoaView {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  expect(screen.getByRole("dialog", { name: "Cadastro do colaborador" })).toBeInTheDocument();
  view.rerender(<EquipePessoaView {...props} pessoa={{ ...pessoa, id: "outra-pessoa", nomeCompleto: "Carla Dias" }} />);
  expect(screen.queryByRole("dialog", { name: "Cadastro do colaborador" })).not.toBeInTheDocument();
});

it("o Dono vê todas as funções operacionais e todos os módulos, mesmo sem ids de perfil", () => {
  render(<EquipePessoaView {...props} isSelf perfil={dono} permissoesPerfil={[]} />);
  const total = fixtures.catalog.filter((p) => p.codigo !== "AGENDA_APARECER").length;
  expect(total).toBe(fixtures.catalog.length - 1);
  expect(screen.getByText(`${total} de ${total} funções`)).toBeInTheDocument();
  abrirAcesso();
  const expandir = screen.queryByRole("button", { name: "Expandir configurações da agenda" });
  if (expandir) fireEvent.click(expandir);
  expect(document.querySelectorAll(".lvrow")).toHaveLength(modulosDoDono());
  expect(screen.getByRole("switch", { name: "Ver múltiplas agendas" })).toHaveAttribute("aria-checked", "false");
});

it("os horários reais incluem domingo, vários turnos e ignoram o intervalo inativo", async () => {
  api.buscar.mockResolvedValue([
    turno(1, "14:00:00", "18:00:00"),
    turno(1, "08:00:00", "12:00:00"),
    turno(0, "09:00:00", "11:00:00"),
    turno(2, "07:00:00", "09:00:00", { ativo: false }),
  ]);
  render(<EquipePessoaView {...props} />);
  const firstTurn = await screen.findByText("08:00 - 12:00");
  expect(screen.getByText("14:00 - 18:00")).toBeInTheDocument();
  expect(screen.getByText("09:00 - 11:00")).toBeInTheDocument();
  expect(firstTurn.parentElement).toHaveTextContent("08:00 - 12:00pausa14:00 - 18:00");
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(
    Array.from(document.querySelectorAll(".week-group-label b")).map((b) => b.textContent),
  ).toEqual(["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]);
  expect(screen.getAllByText("Folga")).toHaveLength(5);
  expect(screen.getByText("pausa")).toBeInTheDocument();
});

it("salvar no modal de horários recarrega sem reload e avisa a disponibilidade", async () => {
  const onDisponibilidadeInvalidate = vi.fn();
  api.buscar.mockResolvedValue([turno(1, "08:00", "12:00")]);
  render(
    <EquipePessoaView
      {...props}
      canManageDisponibilidade
      onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
    />,
  );
  await screen.findByText("08:00 - 12:00");
  fireEvent.click(screen.getByRole("button", { name: "editar" }));
  await screen.findByRole("dialog", { name: "Disponibilidade do profissional" });
  api.buscar.mockResolvedValue([turno(1, "10:00", "16:00")]);
  fireEvent.change(await screen.findByLabelText("Segunda-feira, fim do turno 1"), { target: { value: "16:00" } });
  fireEvent.change(await screen.findByLabelText("Segunda-feira, início do turno 1"), { target: { value: "10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar", exact: true }));
  await waitFor(() => expect(api.atualizar).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(onDisponibilidadeInvalidate).toHaveBeenCalled());
  expect(await screen.findByText("10:00 - 16:00")).toBeInTheDocument();
});

it("falha ao carregar horários mostra o erro com nova tentativa, e a tentativa vazia mostra o vazio", async () => {
  api.buscar.mockRejectedValueOnce(new Error("Horários indisponíveis"));
  render(<EquipePessoaView {...props} />);
  expect(await screen.findByText(/Horários indisponíveis/)).toBeInTheDocument();
  expect(screen.queryByText("Folga")).not.toBeInTheDocument();
  api.buscar.mockResolvedValue([]);
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(
    await screen.findByText("Horário de atendimento ainda não definido"),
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
        feito("a1", "pac1", "Maria", "2026-10-02", { pacienteCpf: "11122233344" }),
        feito("a2", "pac2", "Joana", "2026-10-03", { pacienteCpf: "55566677788" }),
      ]}
    />,
  );
  abrirAba("Pacientes");
  fireEvent.click(screen.getByRole("button", { name: "Abrir histórico de Maria" }));
  expect(onSelectPatient).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Ficha completa do paciente" }),
  );
  expect(onSelectPatient).toHaveBeenLastCalledWith(expect.objectContaining({ id: "pac1", cpf: "11122233344" }));
  onSelectPatient.mockClear();
  fireEvent.click(screen.getByRole("button", { name: /Pacientes de Bruno/ }));
  fireEvent.click(screen.getByRole("button", { name: "Abrir histórico de Joana" }));
  expect(onSelectPatient).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Ficha completa do paciente" }),
  );
  expect(onSelectPatient).toHaveBeenLastCalledWith(expect.objectContaining({ id: "pac2", cpf: "55566677788" }));
});

const pacientesDoMes = [feito("c1", "pacC", "Carlos Ativo", "2026-10-02"), feito("c2", "pacA", "André Inativo", "2026-10-03")];

it("a aba Pacientes esconde os inativos e permite incluí-los com o botão Incluir inativados", async () => {
  api.inativos.mockResolvedValue([{ id: "pacA", ativo: false }]);
  render(<EquipePessoaView {...props} agenda={pacientesDoMes} />);
  abrirAba("Pacientes");
  expect(await screen.findByRole("button", { name: "Abrir histórico de Carlos Ativo" })).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Abrir histórico de André Inativo" })).not.toBeInTheDocument(),
  );
  expect(screen.getByLabelText("Buscar paciente por nome")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Incluir inativados" }));
  expect(screen.getByRole("button", { name: "Abrir histórico de André Inativo" })).toHaveTextContent("INATIVO");
});

it("quando todos os atendidos são inativos mostra o vazio informativo e o botão para ver inativados", async () => {
  api.inativos.mockResolvedValue([{ id: "pacA", ativo: false }]);
  render(<EquipePessoaView {...props} agenda={[pacientesDoMes[1]]} />);
  abrirAba("Pacientes");
  expect(await screen.findByText("0 ativos · 1 inativo")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Ver inativado/ }));
  expect(screen.getByRole("button", { name: "Abrir histórico de André Inativo" })).toHaveTextContent("INATIVO");
});

it("reconhece o paciente inativo pela API de inativos mesmo quando a agenda não traz a marca", async () => {
  api.inativos.mockResolvedValue([{ id: "pacX", nomeCompleto: "Paciente Inativo da API", ativo: false }]);
  render(<EquipePessoaView {...props} agenda={[feito("x1", "pacX", "Paciente Inativo da API", "2026-10-02")]} />);
  abrirAba("Pacientes");
  fireEvent.click(await screen.findByRole("button", { name: /Ver inativado/ }));
  expect(screen.getByRole("button", { name: "Abrir histórico de Paciente Inativo da API" })).toHaveTextContent("INATIVO");
});

const donoComAgenda = (extra = {}) => <EquipePessoaView {...props} isSelf perfil={dono} permissoesPerfil={[]} {...extra} />;
const interruptor = (nome) => screen.getByRole("switch", { name: nome });
const expandirAgenda = () => fireEvent.click(screen.getByRole("button", { name: "Expandir configurações da agenda" }));

it("o Dono grava as opções da agenda, confirma o estado e avisa os callbacks", async () => {
  const onEquipeInvalidate = vi.fn();
  const onDisponibilidadeInvalidate = vi.fn();
  render(donoComAgenda({ onEquipeInvalidate, onDisponibilidadeInvalidate }));
  abrirAcesso();
  expandirAgenda();
  fireEvent.click(interruptor("Ver múltiplas agendas"));
  await waitFor(() =>
    expect(api.update).toHaveBeenNthCalledWith(1, "member", { usuarioId: "usuario-id", roleId: "dentista", agendaMultiVer: true }),
  );
  await waitFor(() => expect(interruptor("Ver múltiplas agendas")).toHaveAttribute("aria-checked", "true"));
  fireEvent.click(interruptor("Aparecer na agenda"));
  await waitFor(() =>
    expect(api.update).toHaveBeenNthCalledWith(2, "member", { usuarioId: "usuario-id", roleId: "dentista", apareceNaAgenda: false }),
  );
  await waitFor(() => expect(interruptor("Aparecer na agenda")).toHaveAttribute("aria-checked", "false"));
  expect(onEquipeInvalidate).toHaveBeenCalledTimes(2);
  expect(onDisponibilidadeInvalidate).toHaveBeenCalledWith({ scope: "role", roleUserId: "member" });
});

it("erro ao gravar a opção mantém o valor anterior e outra pessoa não altera o Dono", async () => {
  api.update.mockRejectedValue(new Error("Falha ao salvar opção"));
  const view = render(donoComAgenda());
  abrirAcesso();
  expandirAgenda();
  fireEvent.click(interruptor("Ver múltiplas agendas"));
  expect(await screen.findByText("Falha ao salvar opção")).toBeInTheDocument();
  expect(interruptor("Ver múltiplas agendas")).toHaveAttribute("aria-checked", "false");
  view.unmount();
  api.update.mockClear();
  render(donoComAgenda({ isSelf: false }));
  abrirAcesso();
  expandirAgenda();
  expect(interruptor("Ver múltiplas agendas")).toBeDisabled();
  fireEvent.click(interruptor("Ver múltiplas agendas"));
  expect(api.update).not.toHaveBeenCalled();
});

it("trocar de clínica descarta os horários antigos e cancela a consulta", async () => {
  api.buscar.mockResolvedValueOnce([turno(1, "11:00", "13:00")]);
  const pendente = adiado();
  api.buscar.mockReturnValueOnce(pendente.promessa);
  const view = render(<EquipePessoaView {...props} />);
  expect(await screen.findByText("11:00 - 13:00")).toBeInTheDocument();
  view.rerender(<EquipePessoaView {...props} orgId="outra-clinica" />);
  expect(screen.queryByText("11:00 - 13:00")).not.toBeInTheDocument();
  expect(api.buscar.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => {
    pendente.resolver([turno(1, "01:00", "02:00")]);
  });
  expect(screen.getByText("01:00 - 02:00")).toBeInTheDocument();
});

it("gravação pendente trava os interruptores e não atualiza a outra clínica ao concluir", async () => {
  const onEquipeInvalidate = vi.fn();
  const pendente = adiado();
  api.update.mockReturnValueOnce(pendente.promessa);
  const view = render(donoComAgenda({ onEquipeInvalidate }));
  abrirAcesso();
  expandirAgenda();
  fireEvent.click(interruptor("Ver múltiplas agendas"));
  await waitFor(() => expect(interruptor("Aparecer na agenda")).toBeDisabled());
  expect(interruptor("Ver múltiplas agendas")).toBeDisabled();
  view.rerender(donoComAgenda({ onEquipeInvalidate, orgId: "outra-clinica" }));
  await act(async () => {
    pendente.resolver({});
  });
  expect(onEquipeInvalidate).not.toHaveBeenCalled();
});

it("as opções da agenda começam recolhidas, abrem logo abaixo da linha Agenda e não ficam no menu", () => {
  render(donoComAgenda());
  abrirAcesso();
  expect(screen.queryByRole("group", { name: "Opções da agenda" })).not.toBeInTheDocument();
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  expandirAgenda();
  const grupo = screen.getByRole("group", { name: "Opções da agenda" });
  const linhaAgenda = screen.getByText("Agenda", { selector: ".lvrow-name" }).closest(".lvrow");
  expect(linhaAgenda.nextElementSibling).toContainElement(grupo);
  expect(within(screen.getByLabelText("O menu de Bruno")).queryByText("Opções da agenda")).not.toBeInTheDocument();
});

it("mostra uma linha por dia: Segunda com dois turnos e Terça a Sexta repetidas", async () => {
  api.buscar.mockResolvedValue([
    turno(1, "13:00", "19:00"),
    turno(1, "08:00", "12:00"),
    ...[2, 3, 4, 5].map((dia) => turno(dia, "08:00", "18:00")),
  ]);
  render(<EquipePessoaView {...props} />);
  const monday = (await screen.findByText("Segunda")).closest(".week-group-row");
  expect(monday).toHaveTextContent("08:00 - 12:00pausa13:00 - 19:00");
  expect(screen.getAllByText("08:00 - 18:00")).toHaveLength(4);
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(screen.queryByText("Terça a Sexta")).not.toBeInTheDocument();
  expect(screen.getAllByText("Folga")).toHaveLength(2);
  expect(screen.getByText("Sábado").closest(".week-group-row")).toHaveTextContent("Folga");
  expect(screen.getByText("Domingo").closest(".week-group-row")).toHaveTextContent("Folga");
});

it("cada dia mostra o seu próprio horário, com folga nos dias sem turno", async () => {
  api.buscar.mockResolvedValue([
    turno(1, "08:00", "18:00"),
    turno(3, "08:00", "18:00"),
    turno(4, "08:00", "17:00"),
    turno(5, "08:00", "16:00"),
  ]);
  render(<EquipePessoaView {...props} />);
  await screen.findByText("Quinta");
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(screen.getByText("Quinta").closest(".week-group-row")).toHaveTextContent("08:00 - 17:00");
  expect(screen.getAllByText("Folga")).toHaveLength(3);
  ["Terça", "Sábado", "Domingo"].forEach((dia) =>
    expect(screen.getByText(dia).closest(".week-group-row")).toHaveTextContent("Folga"),
  );
});

it("ordena os turnos de cada dia, com pausa entre eles", async () => {
  api.buscar.mockResolvedValue([
    turno(1, "14:00", "18:00"),
    turno(1, "08:00", "12:00"),
    turno(2, "14:00", "18:00"),
    turno(2, "08:00", "12:00"),
    turno(3, "14:00", "19:00"),
    turno(3, "08:00", "12:00"),
  ]);
  render(<EquipePessoaView {...props} />);
  const monday = (await screen.findByText("Segunda")).closest(".week-group-row");
  expect(monday).toHaveTextContent("08:00 - 12:00pausa14:00 - 18:00");
  expect(screen.getByText("Terça").closest(".week-group-row")).toHaveTextContent(
    "08:00 - 12:00pausa14:00 - 18:00",
  );
  expect(screen.getByText("Quarta").closest(".week-group-row")).toHaveTextContent(
    "08:00 - 12:00pausa14:00 - 19:00",
  );
  expect(screen.getAllByText("pausa")).toHaveLength(3);
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
});

it("sem folga quando há atendimento em todos os dias, inclusive Domingo", async () => {
  api.buscar.mockResolvedValue([0, 1, 2, 3, 4, 5, 6].map((dia) => turno(dia, "08:00", "18:00")));
  render(<EquipePessoaView {...props} />);
  await screen.findByText("Domingo");
  expect(document.querySelectorAll(".week-group-row")).toHaveLength(7);
  expect(screen.getAllByText("08:00 - 18:00")).toHaveLength(7);
  expect(screen.queryByText("Folga")).not.toBeInTheDocument();
});

it("sem horários ativos mostra o vazio com Definir horário, sem linhas de dia", async () => {
  render(<EquipePessoaView {...props} canManageDisponibilidade />);
  expect(
    await screen.findByText("Horário de atendimento ainda não definido"),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Definir horário" })).toBeInTheDocument();
  expect(screen.queryByText("Folga")).not.toBeInTheDocument();
});

it("Alterar Acesso do cadastro com alteração não salva na aba Acesso mantém a aba e o rascunho, sem confirmação", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })));
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), { target: { value: "recepcao" } });
  await screen.findByRole("region", { name: "Salvar acesso" });
  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  fireEvent.click(screen.getByRole("button", { name: "Alterar Acesso & Permissões" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Acesso", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("region", { name: "Salvar acesso" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue("recepcao");
  vi.unstubAllGlobals();
});

it("perfil comum não mostra o chevron nem as opções da agenda", () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expect(screen.queryByRole("button", { name: "Expandir configurações da agenda" })).not.toBeInTheDocument();
  expect(screen.queryByRole("switch")).not.toBeInTheDocument();
});

it("o modal de inativação exige a senha e pode ser cancelado", async () => {
  const onDesativar = vi.fn(async () => {});
  render(<EquipePessoaView {...props} canDeleteUsers onDesativar={onDesativar} />);
  fireEvent.click(screen.getByRole("button", { name: "Inativar colaborador" }));
  expect(await screen.findByText("Inativar colaborador?")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Desativar Bruno/ }));
  expect(await screen.findByText("Informe sua senha para confirmar a inativação.")).toBeInTheDocument();
  expect(onDesativar).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByText("Inativar colaborador?")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Inativar colaborador" })).toBeInTheDocument();
});

it("a aba Acesso é uma coluna só, com Cargo e Perfil e sem cartões laterais redundantes", () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expect(screen.getByText("Cargo na Clínica")).toBeInTheDocument();
  expect(screen.getByText("Perfil e Níveis de Acesso")).toBeInTheDocument();
  expect(document.querySelector(".acesso-side-column")).toBeNull();
  expect(document.querySelector(".acesso-tree-container")).toBeNull();
});

it("a aba Atendimentos tem botão do paciente e chama onSelectPatient", () => {
  const onSelectPatient = vi.fn();
  render(
    <EquipePessoaView {...props} onSelectPatient={onSelectPatient} agenda={[feito("t1", "pacCA", "Carlos Alberto", "2026-10-02")]} />,
  );
  abrirAba("Atendimentos");
  fireEvent.click(screen.getByRole("button", { name: "Abrir histórico de Carlos Alberto" }));
  expect(onSelectPatient).toHaveBeenCalledWith(expect.objectContaining({ id: "pacCA", name: "Carlos Alberto" }));
});

it("mostra a grade da clínica quando a resposta manda seguir o horário da clínica", async () => {
  api.buscar.mockResolvedValue({
    seguirHorarioClinica: true,
    turnos: [],
    gradeClinica: [turno(1, "08:00", "17:00", { ativo: true })],
  });
  render(<EquipePessoaView {...props} />);
  expect(await screen.findByText("08:00 - 17:00")).toBeInTheDocument();
});

it("sem canManageDisponibilidade não há botão para editar o horário", async () => {
  api.buscar.mockResolvedValue([turno(1, "08:00", "12:00")]);
  render(<EquipePessoaView {...props} canManageDisponibilidade={false} />);
  await screen.findByText("08:00 - 12:00");
  expect(screen.getByText("Horário de atendimento")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "editar" })).not.toBeInTheDocument();
});

it("com canManageDisponibilidade o botão aparece, sem depender do tipo da organização, e abre o modal", async () => {
  api.buscar.mockResolvedValue([turno(1, "08:00", "12:00")]);
  render(<EquipePessoaView {...props} tipoOrg="autonomo" canManageDisponibilidade />);
  await screen.findByText("08:00 - 12:00");
  fireEvent.click(screen.getByRole("button", { name: "editar" }));
  expect(await screen.findByRole("dialog", { name: "Disponibilidade do profissional" })).toBeInTheDocument();
});

it("o topo não tem o botão Mudar acesso; o acesso se muda pelo cadastro e pela aba Acesso", () => {
  render(<EquipePessoaView {...props} />);
  expect(screen.queryByRole("button", { name: /Mudar acesso/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  expect(screen.getByRole("button", { name: "Alterar Acesso & Permissões" })).toBeInTheDocument();
});

it("a aba Acesso separa o Cargo do Perfil e mostra a matriz de módulos", () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expect(screen.getByText("Cargo na Clínica")).toBeInTheDocument();
  expect(screen.getByText("Perfil e Níveis de Acesso")).toBeInTheDocument();
  expect(screen.getByText("Ações rápidas:")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Função / Cargo"), { target: { value: "secretaria" } });
  expect(screen.getByRole("button", { name: "Salvar cargo" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Módulos do perfil" })).toBeInTheDocument();
});

it("a aba Acesso mostra o cartão do perfil com Alterar perfil e a lista flutuante de perfis", () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  fireEvent.click(screen.getByRole("button", { name: "Alterar perfil" }));
  const lista = screen.getByRole("listbox", { name: "Perfis Disponíveis" });
  expect(within(lista).getByText("Recepção")).toBeInTheDocument();
});

it("o nome amigável completo mantém o tratamento dos médicos", async () => {
  render(
    <EquipePessoaView
      {...props}
      pessoa={{ ...pessoa, nomeCompleto: "Dra. Amanda Souza" }}
      agenda={[feito("m1", "pacM", "Maria", "2026-10-02")]}
    />,
  );
  abrirAba("Pacientes");
  expect(screen.getByText("Pacientes atendidos · Este mês")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Abrir histórico de Maria" }));
  expect(screen.getByText("Dra. Amanda com")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /Pacientes de Dra\. Amanda/ }),
  ).toBeInTheDocument();
});

it("ao personalizar as funções e clicar em Salvar acesso abre o modal de decisão", async () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expandirModuloAgenda();
  fireEvent.click(screen.getByRole("checkbox", { name: nomeDe("AGENDA_EDITAR") }));
  expect(screen.getByRole("group", { name: "Módulos do perfil" })).toBeInTheDocument();
  expect(screen.getByRole("group", { name: "Nível em Agenda" })).toHaveTextContent("Tudo");
  expect(screen.getByRole("button", { name: "Restaurar" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Salvar acesso" }));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Confirmar e salvar" })).toBeInTheDocument();
});

const variados = [
  ["p1", "Ana Adulta", "2026-10-01", "1990-03-10", "Feminino", 1],
  ["p2", "Bia Menor", "2026-10-02", "2016-05-20", "Feminino", 1],
  ["p3", "Caio Frequente", "2026-10-03", "1992-01-15", "Masculino", 3],
  ["p4", "Davi Idoso", "2026-10-04", "1950-07-01", "Masculino", 1],
];
const agendaVariada = variados.flatMap(([id, nome, dia, , , vezes]) =>
  Array.from({ length: vezes }, (_, i) => feito(`${id}-${i}`, id, nome, dia)),
);
const fichasVariadas = variados.map(([id, nome, , nascimento, sexo]) => ({
  id,
  nomeCompleto: nome,
  dataNascimento: nascimento,
  sexo,
  ativo: true,
}));
const nomesNaLista = () =>
  screen
    .getAllByRole("button", { name: /^Abrir histórico de / })
    .map((b) => b.getAttribute("aria-label").replace("Abrir histórico de ", ""));

it("filtra os pacientes por sexo e faixa etária e ordena pelos que mais vieram", async () => {
  api.list.mockResolvedValue(fichasVariadas);
  render(<EquipePessoaView {...props} agenda={agendaVariada} />);
  abrirAba("Pacientes");
  await screen.findByRole("button", { name: "Abrir histórico de Ana Adulta" });
  expect(nomesNaLista()).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: "Filtros de pacientes" }));
  fireEvent.click(screen.getByRole("button", { name: "Mulher" }));
  expect(nomesNaLista().sort()).toEqual(["Ana Adulta", "Bia Menor"]);
  fireEvent.click(screen.getByRole("radio", { name: /Menores/ }));
  expect(nomesNaLista()).toEqual(["Bia Menor"]);
  fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
  expect(nomesNaLista()).toHaveLength(4);
  fireEvent.click(screen.getByRole("button", { name: "Homem" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Ordenar pacientes" }), { target: { value: "mais_atendimentos" } });
  expect(nomesNaLista()).toEqual(["Caio Frequente", "Davi Idoso"]);
});

it("o cartão do paciente mostra idade e sexo no subtítulo", async () => {
  api.list.mockResolvedValue([
    { id: "pedro", nomeCompleto: "Pedro Alcantara", dataNascimento: "1996-03-10", sexo: "Masculino", ativo: true },
  ]);
  render(<EquipePessoaView {...props} agenda={[feito("pe1", "pedro", "Pedro Alcantara", "2026-10-02")]} />);
  abrirAba("Pacientes");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Abrir histórico de Pedro Alcantara" })).toHaveTextContent("30 anos · Masculino"),
  );
});

it("ao customizar uma função o módulo ganha selo, a função ganha realce e a diferença aparece ao passar o mouse", () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expandirModuloAgenda();
  fireEvent.click(screen.getByRole("checkbox", { name: nomeDe("AGENDA_EDITAR") }));
  expect(document.querySelector(".mod.mod-has-diff .mod-diff-chip")).not.toBeNull();
  expect(document.querySelector(".perm-item.perm-item-added")).not.toBeNull();
  expect(screen.getByRole("group", { name: "Nível em Agenda" })).toHaveTextContent("Tudo");
  const pilula = screen.getByLabelText("Ver detalhes das diferenças aplicadas");
  fireEvent.mouseEnter(pilula.closest(".diff-pill-wrapper"));
  expect(screen.getAllByText(nomeDe("AGENDA_EDITAR")).length).toBeGreaterThan(1);
});

it("desmarcar uma função de base com dependentes pede confirmação, e marcar uma subfunção marca a base", () => {
  const view = render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expandirModuloAgenda();
  fireEvent.click(screen.getByRole("checkbox", { name: nomeDe("AGENDA_VER") }));
  const dialogo = screen.getByRole("dialog");
  expect(dialogo).toHaveTextContent("Desativar função de base?");
  expect(within(dialogo).getByText(nomeDe("AGENDA_CRIAR"))).toBeInTheDocument();
  expect(within(dialogo).getByRole("button", { name: "Desativar funções dependentes" })).toBeInTheDocument();
  fireEvent.click(within(dialogo).getByRole("button", { name: "Manter visualização" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: nomeDe("AGENDA_VER") })).toBeChecked();
  view.unmount();
  render(<EquipePessoaView {...props} permissoesPerfil={[]} />);
  abrirAcesso();
  expandirModuloAgenda();
  fireEvent.click(screen.getByRole("checkbox", { name: nomeDe("AGENDA_CRIAR") }));
  // O nome ganha a etiqueta "+ Adicionada" quando a função entra no rascunho.
  expect(screen.getByRole("checkbox", { name: new RegExp(`^${nomeDe("AGENDA_VER")}`) })).toBeChecked();
});

it("o modal de decisão lista e conta os colaboradores que usam o perfil", async () => {
  render(
    <EquipePessoaView
      {...props}
      pessoas={[
        pessoa,
        { ...pessoa, id: "p2", nomeCompleto: "Carla Dias" },
        { ...pessoa, id: "p3", nomeCompleto: "Dani Melo", perfilAcessoId: "recepcao" },
      ]}
    />,
  );
  abrirAcesso();
  expandirModuloAgenda();
  fireEvent.click(screen.getByRole("checkbox", { name: nomeDe("AGENDA_EDITAR") }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar acesso" }));
  const dialogo = await screen.findByRole("dialog");
  expect(dialogo).toHaveTextContent("Utilizado por 2 colaborador(es): Bruno Silva, Carla Dias");
  expect(screen.getByRole("button", { name: "Confirmar e salvar" })).toBeInTheDocument();
});

it("ao criar um perfil novo sugere um nome único e avisa na hora se o nome já existe", async () => {
  render(<EquipePessoaView {...props} />);
  abrirAcesso();
  expandirModuloAgenda();
  fireEvent.click(screen.getByRole("checkbox", { name: nomeDe("AGENDA_EDITAR") }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar acesso" }));
  fireEvent.click(await screen.findByRole("radio", { name: /Criar um novo perfil/ }));
  const campo = screen.getByLabelText("Nome do novo perfil *");
  expect(campo).toHaveValue("Clínico (Personalizado)");
  expect(screen.queryByText("Já existe um perfil com este nome nesta clínica.")).not.toBeInTheDocument();
  fireEvent.change(campo, { target: { value: "Recepção" } });
  expect(screen.getByText("Já existe um perfil com este nome nesta clínica.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Confirmar e salvar" })).toBeInTheDocument();
});

it("contagem única de funções: ignora AGENDA_APARECER e o Dono vê o total", () => {
  const permissoes = [
    { permissaoId: "p1", codigo: "AGENDA_APARECER", nome: "Aparecer na agenda", moduloCodigo: "AGENDA" },
    { permissaoId: "p2", codigo: "AGENDA_MULTI_VER", nome: "Ver agenda de todos", moduloCodigo: "AGENDA" },
    { permissaoId: "p3", codigo: "PACIENTE_VER", nome: "Ver pacientes", moduloCodigo: "PACIENTE" },
  ];
  const view = render(
    <EquipePessoaView {...props} permissoes={permissoes} permissoesPerfil={["p1", "p3"]} />,
  );
  expect(screen.getByText(/\d+ de \d+ funções/)).toHaveTextContent("1 de 2 funções");
  view.rerender(
    <EquipePessoaView
      {...props}
      perfil={{ id: "dono", nome: "Dono", codigo: "DONO" }}
      permissoes={permissoes}
      permissoesPerfil={[]}
    />,
  );
  expect(screen.getByText(/\d+ de \d+ funções/)).toHaveTextContent("2 de 2 funções");
});
