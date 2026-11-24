import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { MeuPerfilConfigPanel } from "./MeuPerfilConfigPanel";
import { ConfigDetailView } from "./ConfigDetailView";
import { ConfiguracoesView } from "./ConfiguracoesView";

const mocks = vi.hoisted(() => ({
  org: {},
  access: {},
  catalog: vi.fn(),
  perfilBuscar: vi.fn(),
  byRange: vi.fn(),
  equipeUpdate: vi.fn(),
  equipeGet: vi.fn(),
}));

vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => mocks.org }));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()),
  usePapel: () => mocks.access,
}));

vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ pronto: true, hojeIso: "2026-10-08", fuso: "America/Sao_Paulo" }),
}));

vi.mock("./UsuarioCadastroModal", () => ({
  default: ({ onSaved }) => (
    <div role="dialog" aria-label="Cadastro do Usuário">
      <button
        type="button"
        onClick={() =>
          onSaved({
            id: "user-id",
            nomeCompleto: "Ana Atualizada",
            telefone: "11999999999",
            fotoUrl: "https://exemplo.test/foto-nova.webp",
          })
        }
      >
        Salvar cadastro
      </button>
    </div>
  ),
}));

vi.mock("./AuditoriaView", () => ({
  AuditoriaView: (props) => (
    <div>
      Histórico de {props.roleUserId ?? props.pessoaId ?? props.alvoId ?? props.usuarioId}
    </div>
  ),
}));

vi.mock("../../services/api", () => ({
  pacientesApi: { inativos: vi.fn().mockResolvedValue([]), listInativos: vi.fn().mockResolvedValue([]) },
  termosApi: { list: vi.fn().mockResolvedValue([]) },
  clinicaApi: { buscar: vi.fn().mockResolvedValue({}) },
  perfilApi: { buscar: (...args) => mocks.perfilBuscar(...args) },
  permissoesApi: { list: (...args) => mocks.catalog(...args) },
  disponibilidadeApi: { buscar: vi.fn().mockResolvedValue({ turnos: [] }) },
  agendasApi: { byRange: (...args) => mocks.byRange(...args) },
  equipeApi: { update: mocks.equipeUpdate, get: mocks.equipeGet },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));

const PERFIL = {
  id: "user-id",
  email: "ana@clinica.test",
  nomeCompleto: "Ana Souza",
  telefone: "11988887777",
  cargoNome: "DENTISTA",
};

const consulta = (id, paciente, profissional, pacienteNome) => ({
  id,
  dataAgendamento: "2026-10-08",
  horaInicio: "09:00:00",
  horaFim: "09:30:00",
  statusCodigo: "REALIZADO",
  statusNome: "Realizado",
  profissionalRoleUserId: profissional,
  pacienteId: paciente,
  pacienteNome,
  pacienteAtivo: true,
});

const AGENDA = [
  consulta("ag-1", "patient", "self-role", "Paciente atendido"),
  consulta("ag-2", "outro", "colega-role", "Paciente de terceiro"),
];

const FUNCAO_PACIENTE = { permissaoId: "pv", codigo: "PACIENTE_VER", modulo: "Pacientes" };

const esperarFicha = (nome = "Ana Souza") => screen.findAllByText(nome);
const abrirAba = (nome) => fireEvent.click(screen.getByRole("tab", { name: nome }));
const abrirHistoricoDoPaciente = () =>
  fireEvent.click(screen.getByRole("button", { name: "Abrir histórico de Paciente atendido" }));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  mocks.org = {
    orgId: "org-a",
    roleUserId: "self-role",
    roleNome: "DENTISTA",
    perfilNome: "Dentista",
    papel: "PROFISSIONAL_CLINICO",
    apareceNaAgenda: true,
    permissoes: ["PACIENTE_VER"],
    recarregarContextoOrg: vi.fn(),
  };
  mocks.access = {
    isDono: false,
    canManageUsers: false,
    canSeeAgenda: true,
    canSeeConfigPerfil: true,
    canSeeConfigAuditoria: true,
    canManageBloqueiosAgenda: false,
  };
  mocks.catalog.mockReset().mockResolvedValue([FUNCAO_PACIENTE]);
  mocks.perfilBuscar.mockReset().mockResolvedValue(PERFIL);
  mocks.byRange.mockReset().mockResolvedValue(AGENDA);
  mocks.equipeUpdate.mockReset();
  mocks.equipeGet.mockReset();
});

it("mostra o esqueleto enquanto o cadastro não chega e pede a leitura com sinal de cancelamento", async () => {
  let responder;
  mocks.perfilBuscar.mockReturnValue(new Promise((resolve) => (responder = resolve)));
  render(<MeuPerfilConfigPanel />);

  expect(screen.getByRole("status", { name: "Carregando meu perfil" })).toBeInTheDocument();
  expect(mocks.perfilBuscar.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);

  responder(PERFIL);
  await esperarFicha();
  expect(screen.queryByRole("status", { name: "Carregando meu perfil" })).not.toBeInTheDocument();
});

it("sem o vínculo da pessoa só mostra o esqueleto e não consulta nada", () => {
  mocks.org = { ...mocks.org, roleUserId: "" };
  render(<MeuPerfilConfigPanel />);

  expect(screen.getByRole("status", { name: "Carregando meu perfil" })).toBeInTheDocument();
  expect(mocks.perfilBuscar).not.toHaveBeenCalled();
  expect(mocks.catalog).not.toHaveBeenCalled();
  expect(mocks.byRange).not.toHaveBeenCalled();
});

it("monta a ficha própria sem a migalha interna e abre o cadastro pelo botão", async () => {
  const { container } = render(<MeuPerfilConfigPanel />);
  await esperarFicha();

  expect(container.querySelector(".prototype-equipe")).toBeInTheDocument();
  for (const aba of ["Visão geral", "Agenda", "Atendimentos", "Pacientes", "Acesso", "Histórico"]) {
    expect(screen.getByRole("tab", { name: aba })).toBeInTheDocument();
  }
  expect(screen.queryByRole("button", { name: "Configurações" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  expect(screen.getByRole("dialog", { name: "Cadastro do Usuário" })).toBeInTheDocument();
});

it("lê só a agenda do próprio vínculo no mês, sem cancelados, e leva à Agenda e à ficha do paciente", async () => {
  const onNavigateAgenda = vi.fn();
  const onSelectPatient = vi.fn();
  render(<MeuPerfilConfigPanel onNavigateAgenda={onNavigateAgenda} onSelectPatient={onSelectPatient} />);
  await esperarFicha();

  await waitFor(() => expect(mocks.byRange).toHaveBeenCalled());
  expect(mocks.byRange).toHaveBeenCalledWith(
    "2026-10-01",
    "2026-10-31",
    expect.objectContaining({ profissionalRoleUserId: "self-role", excluirCancelado: true }),
  );

  fireEvent.click(screen.getByRole("button", { name: "Agendar com Ana" }));
  expect(onNavigateAgenda).toHaveBeenCalledTimes(1);

  abrirAba("Pacientes");
  expect(await screen.findByText("Paciente atendido")).toBeInTheDocument();
  expect(screen.queryByText("Paciente de terceiro")).not.toBeInTheDocument();
  abrirHistoricoDoPaciente();
  expect(onSelectPatient).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Ficha completa do paciente" }),
  );
  expect(onSelectPatient).toHaveBeenCalledTimes(1);

  abrirAba("Histórico");
  expect(await screen.findByText("Histórico de self-role")).toBeInTheDocument();
});

it("sem permissão de agenda não consulta a agenda e mantém o cadastro à mão", async () => {
  mocks.access = { ...mocks.access, canSeeAgenda: false };
  render(<MeuPerfilConfigPanel onNavigateAgenda={vi.fn()} />);
  await esperarFicha();

  expect(mocks.byRange).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Abrir cadastro do usuário" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Agendar com Ana" })).not.toBeInTheDocument();
});

it("falha ao ler o cadastro mostra só o alerta e, ao tentar de novo, refaz a leitura", async () => {
  mocks.perfilBuscar.mockRejectedValueOnce(new Error(""));
  render(<MeuPerfilConfigPanel />);

  const alerta = await screen.findByRole("alert");
  expect(alerta).toHaveTextContent("Não foi possível carregar seu cadastro.");
  expect(screen.queryByRole("button", { name: "Abrir cadastro do usuário" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  await esperarFicha();
  expect(mocks.perfilBuscar).toHaveBeenCalledTimes(2);
});

it("falha na agenda deixa o cadastro de pé e não inventa números de sucesso", async () => {
  mocks.byRange.mockRejectedValue(new Error("Agenda indisponível"));
  render(<MeuPerfilConfigPanel />);
  await esperarFicha();

  const [primeiroAlerta] = await screen.findAllByRole("alert");
  expect(primeiroAlerta).toHaveTextContent("Agenda indisponível");
  expect(screen.getByRole("button", { name: "Abrir cadastro do usuário" })).toBeInTheDocument();
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
});

it("depois de salvar o cadastro atualiza o topo e o contato e avisa o pai sem trocar o id do vínculo", async () => {
  const onPerfilAtualizado = vi.fn();
  render(<MeuPerfilConfigPanel onPerfilAtualizado={onPerfilAtualizado} />);
  await esperarFicha();

  fireEvent.click(screen.getByRole("button", { name: "Abrir cadastro do usuário" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar cadastro" }));

  expect((await screen.findAllByText("Ana Atualizada")).length).toBeGreaterThan(0);
  expect(screen.getAllByText("11999999999").length).toBeGreaterThan(0);
  expect(onPerfilAtualizado).toHaveBeenCalledTimes(1);
  const campos = onPerfilAtualizado.mock.calls[0][0];
  expect(campos).toMatchObject({
    nomeCompleto: "Ana Atualizada",
    fotoUrl: "https://exemplo.test/foto-nova.webp",
  });
  expect(campos).not.toHaveProperty("id");

  abrirAba("Histórico");
  expect(await screen.findByText("Histórico de self-role")).toBeInTheDocument();
});

it("ao escolher três meses nos atendimentos a agenda é pedida desde agosto", async () => {
  render(<MeuPerfilConfigPanel />);
  await esperarFicha();
  await waitFor(() => expect(mocks.byRange).toHaveBeenCalledTimes(1));

  abrirAba("Atendimentos");
  fireEvent.click(screen.getByText("Últimos 3 meses"));

  await waitFor(() => expect(mocks.byRange).toHaveBeenCalledTimes(2));
  expect(mocks.byRange.mock.calls[1].slice(0, 2)).toEqual(["2026-08-01", "2026-10-31"]);
});

it("ao trocar de clínica cancela a leitura antiga e ignora a resposta que chegar atrasada", async () => {
  let responderAntigo;
  mocks.perfilBuscar.mockReturnValueOnce(new Promise((resolve) => (responderAntigo = resolve)));
  const view = render(<MeuPerfilConfigPanel />);
  const sinalAntigo = mocks.perfilBuscar.mock.calls[0][0].signal;

  mocks.org = { ...mocks.org, orgId: "org-b", roleUserId: "role-b" };
  mocks.perfilBuscar.mockResolvedValue({ ...PERFIL, nomeCompleto: "Pessoa na nova clínica" });
  view.rerender(<MeuPerfilConfigPanel />);

  await esperarFicha("Pessoa na nova clínica");
  expect(sinalAntigo.aborted).toBe(true);

  responderAntigo(PERFIL);
  await Promise.resolve();
  expect(screen.queryByText("Ana Souza")).not.toBeInTheDocument();
});

it("dentro das Configurações mantém a migalha, não oferece a equipe e repassa as navegações", async () => {
  const onNavigateAgenda = vi.fn();
  const onSelectPatient = vi.fn();
  const onBackToHub = vi.fn();
  render(
    <ConfigDetailView
      configSection="perfil"
      canSeePerfil
      irParaSecao={vi.fn()}
      onBackToHub={onBackToHub}
      onNavigateAgenda={onNavigateAgenda}
      onSelectPatient={onSelectPatient}
    />,
  );
  await esperarFicha();

  expect(screen.getAllByText("Meu Perfil").length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Gestão de Equipe" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Agendar com Ana" }));
  expect(onNavigateAgenda).toHaveBeenCalledTimes(1);

  abrirAba("Pacientes");
  await screen.findByText("Paciente atendido");
  abrirHistoricoDoPaciente();
  expect(onSelectPatient).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Ficha completa do paciente" }),
  );
  expect(onSelectPatient).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Configurações" }));
  expect(onBackToHub).toHaveBeenCalledTimes(1);
});

it("Dono vê todas as funções do catálogo, sem mostrar 0 de 0", async () => {
  mocks.access = { ...mocks.access, isDono: true };
  mocks.org = { ...mocks.org, papel: "DONO" };
  render(<MeuPerfilConfigPanel />);
  await esperarFicha();

  expect(await screen.findByText(/1 de 1 funções/)).toBeInTheDocument();
  expect(mocks.catalog.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
});

it("falha ao carregar o catálogo oferece nova tentativa em vez de uma contagem vazia", async () => {
  mocks.access = { ...mocks.access, isDono: true };
  mocks.org = { ...mocks.org, papel: "DONO" };
  mocks.catalog.mockRejectedValueOnce(new Error("Falha no catálogo"));
  render(<MeuPerfilConfigPanel />);
  await esperarFicha();

  const [alerta] = await screen.findAllByRole("alert");
  expect(alerta).toHaveTextContent("Falha no catálogo");
  expect(screen.queryByText(/0 de 0 funções/)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(await screen.findByText(/1 de 1 funções/)).toBeInTheDocument();
});

it("a escolha do paciente atendido sobe para a aplicação", async () => {
  const onSelectPatient = vi.fn();
  render(<MeuPerfilConfigPanel onSelectPatient={onSelectPatient} />);
  await esperarFicha();

  abrirAba("Pacientes");
  await screen.findByText("Paciente atendido");
  abrirHistoricoDoPaciente();
  expect(onSelectPatient).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Ficha completa do paciente" }),
  );
  expect(onSelectPatient).toHaveBeenCalledTimes(1);
});

it("acompanha o deep-link depois da montagem e limpa a seção ao voltar", async () => {
  const irParaSecao = vi.fn();
  const view = render(<ConfiguracoesView canSeePerfil configSection={null} irParaSecao={irParaSecao} />);
  expect(screen.getAllByText("Selecione uma área para configurar").length).toBeGreaterThan(0);
  view.rerender(<ConfiguracoesView canSeePerfil configSection="perfil" irParaSecao={irParaSecao} />);
  await esperarFicha();
  fireEvent.click(screen.getAllByRole("button", { name: "Configurações" })[0]);
  expect(irParaSecao).toHaveBeenCalledWith(null);
  view.rerender(<ConfiguracoesView canSeePerfil configSection={null} irParaSecao={irParaSecao} />);
  expect((await screen.findAllByText("Selecione uma área para configurar")).length).toBeGreaterThan(0);
  view.rerender(<ConfiguracoesView canSeePerfil configSection={null} irParaSecao={irParaSecao} />);
  expect(screen.getAllByText("Selecione uma área para configurar").length).toBeGreaterThan(0);
  view.rerender(<ConfiguracoesView canSeePerfil configSection="perfil" irParaSecao={irParaSecao} />);
  await esperarFicha();
});

it("quem só enxerga o Meu Perfil entra sem tela branca", async () => {
  render(
    <ConfiguracoesView
      configSection="perfil"
      canSeePerfil
      irParaSecao={vi.fn()}
    />,
  );

  await esperarFicha();
  expect(screen.getAllByText("Seus dados e assinatura profissional").length).toBeGreaterThan(0);
});

it("monta dentro de React.StrictMode e termina com um único cadastro na tela", async () => {
  render(
    <React.StrictMode>
      <MeuPerfilConfigPanel />
    </React.StrictMode>,
  );

  await esperarFicha();
  expect(screen.queryByRole("status", { name: "Carregando meu perfil" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Abrir cadastro do usuário" })).toHaveLength(1);
  expect(mocks.perfilBuscar).toHaveBeenCalled();
});

it("Dono liga e desliga Ver múltiplas agendas em Meu Perfil e cada clique chama equipeApi.update", async () => {
  mocks.access = { ...mocks.access, isDono: true, canManageUsers: true };
  mocks.org = {
    ...mocks.org,
    papel: "DONO",
    permissoes: ["PACIENTE_VER", "AGENDA_APARECER"],
  };
  mocks.catalog.mockResolvedValue([
    FUNCAO_PACIENTE,
    { permissaoId: "ap", codigo: "AGENDA_APARECER", modulo: "Agenda" },
    { permissaoId: "mv", codigo: "AGENDA_MULTI_VER", modulo: "Agenda" },
  ]);
  mocks.equipeUpdate.mockResolvedValue({});
  mocks.equipeGet.mockResolvedValue({ usuarioId: "user-id", roleId: "role-dentista" });
  render(<MeuPerfilConfigPanel />);
  await esperarFicha();
  abrirAba("Acesso");
  const trigger = await screen.findByRole("button", { name: "Expandir configurações da agenda" });
  fireEvent.click(trigger);
  const sw = () => screen.getByRole("switch", { name: "Ver múltiplas agendas" });
  expect(sw()).toHaveAttribute("aria-checked", "false");
  fireEvent.click(sw());
  await waitFor(() =>
    expect(mocks.equipeUpdate).toHaveBeenNthCalledWith(1, "self-role", {
      usuarioId: "user-id",
      roleId: "role-dentista",
      agendaMultiVer: true,
    }),
  );
  await waitFor(() => expect(sw()).toHaveAttribute("aria-checked", "true"));
  fireEvent.click(sw());
  await waitFor(() =>
    expect(mocks.equipeUpdate).toHaveBeenNthCalledWith(2, "self-role", {
      usuarioId: "user-id",
      roleId: "role-dentista",
      agendaMultiVer: false,
    }),
  );
  await waitFor(() => expect(sw()).toHaveAttribute("aria-checked", "false"));
  expect(mocks.equipeUpdate).toHaveBeenCalledTimes(2);
});
