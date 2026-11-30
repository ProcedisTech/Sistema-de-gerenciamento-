import * as React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ConfigDetailView as DetalheDaConfig } from "./ConfigDetailView";
import { ConfiguracoesView as TelaDeConfig } from "./ConfiguracoesView";
import { MeuPerfilConfigPanel as PainelDoPerfil } from "./MeuPerfilConfigPanel";

const mocks = vi.hoisted(() => {
  const novo = () => vi.fn();
  return {
    org: null,
    access: null,
    catalog: novo(),
    perfilBuscar: novo(),
    byRange: novo(),
    equipeUpdate: novo(),
    equipeGet: novo(),
  };
});

vi.mock("../../contexts/OrgContext", () => {
  return { useOrg: () => mocks.org };
});
vi.mock("../../hooks/usePapel", async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, usePapel: () => mocks.access };
});
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const relogio = { pronto: true, fuso: "America/Sao_Paulo" };
  return { useAgoraDaClinica: () => ({ ...relogio, hojeIso: "2026-10-08" }) };
});
vi.mock("./UsuarioCadastroModal", () => {
  const [nomeNovo, foneNovo] = ["Ana Atualizada", "11999999999"];
  const novosDados = {
    id: "id-que-nao-pode-subir",
    nomeCompleto: nomeNovo,
    telefone: foneNovo,
    fotoUrl: "https://exemplo.test/foto-nova.webp",
  };
  return {
    default: ({ onSaved }) => (
      <section role="dialog" aria-label="Cadastro do Usuário">
        <input
          type="button"
          value="Gravar cadastro"
          onClick={() => onSaved(novosDados)}
        />
      </section>
    ),
  };
});
vi.mock("./AuditoriaView", () => {
  return { AuditoriaView: (p) => <p>{`Histórico de ${p.roleUserId}`}</p> };
});
vi.mock("../../services/api", () => {
  const vazio = () => vi.fn().mockResolvedValue([]);
  return {
    pacientesApi: { inativos: vazio(), listInativos: vazio() },
    termosApi: { list: vazio() },
    clinicaApi: { buscar: vi.fn().mockResolvedValue({}) },
    perfilApi: { buscar: (...a) => mocks.perfilBuscar(...a) },
    permissoesApi: { list: (...a) => mocks.catalog(...a) },
    disponibilidadeApi: { buscar: vi.fn().mockResolvedValue({ turnos: [] }) },
    agendasApi: { byRange: (...a) => mocks.byRange(...a) },
    equipeApi: { update: mocks.equipeUpdate, get: mocks.equipeGet },
    getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  };
});

const ROTULO_CARGA = "Carregando meu perfil";
const IDENTIDADE = { id: "user-id", nomeCompleto: "Ana Souza" };
const PERFIL = {
  ...IDENTIDADE,
  email: "ana@clinica.test",
  telefone: "11988887777",
};

const DIA = "2026-10-08";
const [HORA_DE, HORA_ATE] = ["09:00:00", "09:30:00"];
const novaConsulta = (
  id,
  pacienteId,
  profissionalRoleUserId,
  pacienteNome,
) => ({
  id,
  pacienteId,
  profissionalRoleUserId,
  pacienteNome,
  dataAgendamento: DIA,
  horaInicio: HORA_DE,
  horaFim: HORA_ATE,
  ...{ statusCodigo: "REALIZADO", statusNome: "Realizado" },
  pacienteAtivo: true,
});

const AGENDA = [
  novaConsulta("ag-1", "patient", "self-role", "Paciente atendido"),
  novaConsulta("ag-2", "outro", "colega-role", "Paciente de terceiro"),
];

const FUNCAO_PACIENTE = {
  permissaoId: "pv",
  codigo: "PACIENTE_VER",
  modulo: "Pacientes",
};

const aguardarFicha = (nome = "Ana Souza") => screen.findAllByText(nome);
const clicarAba = (nome) =>
  fireEvent.click(screen.getByRole("tab", { name: nome }));
const botao = (name) => screen.getByRole("button", { name });
const talvezBotao = (name) => screen.queryByRole("button", { name });
const carga = () => screen.queryByRole("status", { name: ROTULO_CARGA });
const abrirCadastro = () => fireEvent.click(botao("Abrir cadastro do usuário"));
const abrirHistoricoDoPaciente = () =>
  fireEvent.click(botao("Abrir histórico de Paciente atendido"));
// o clique no histórico não sobe o paciente; só a "Ficha completa" sobe, uma vez
const subirFichaDoPaciente = (aoSelecionar) => {
  abrirHistoricoDoPaciente();
  expect(aoSelecionar).not.toHaveBeenCalled();
  fireEvent.click(botao("Ficha completa do paciente"));
  expect(aoSelecionar).toHaveBeenCalledTimes(1);
};
const montarPainel = (props = {}) => render(<PainelDoPerfil {...props} />);
const comoDono = () => {
  mocks.access = { ...mocks.access, isDono: true };
  mocks.org = { ...mocks.org, papel: "DONO" };
};

beforeEach(function prepararCenario() {
  const ouvinte = ["addEventListener", "removeEventListener", "dispatchEvent"];
  window.matchMedia = vi.fn((media) => ({
    media,
    ...{ matches: false, onchange: null },
    ...Object.fromEntries(ouvinte.map((nome) => [nome, vi.fn()])),
  }));
  const contextoDaClinica = {
    recarregarContextoOrg: vi.fn(),
    orgId: "clinica-7t",
    roleUserId: ["self", "role"].join("-"),
    ...{ apareceNaAgenda: true },
    roleName: "Cirurgiã-dentista",
    perfilNome: "Dentista",
    papel: "PROFISSIONAL_CLINICO",
    permissoes: ["PACIENTE_VER"],
  };
  const ligadas = [
    "canSeeAgenda",
    "canSeeConfigPerfil",
    "canSeeConfigAuditoria",
  ];
  const desligadas = ["isDono", "canManageUsers", "canManageBloqueiosAgenda"];
  const acessos = {
    ...Object.fromEntries(ligadas.map((k) => [k, true])),
    ...Object.fromEntries(desligadas.map((k) => [k, false])),
  };
  mocks.org = contextoDaClinica;
  mocks.access = acessos;
  mocks.catalog.mockReset().mockResolvedValue([FUNCAO_PACIENTE]);
  mocks.perfilBuscar.mockReset().mockResolvedValue(PERFIL);
  mocks.byRange.mockReset().mockResolvedValue(AGENDA);
  mocks.equipeUpdate.mockReset();
  mocks.equipeGet.mockReset();
});

it("enquanto o cadastro não chega só há o esqueleto, e a leitura leva sinal de cancelamento", async () => {
  let liberar;
  mocks.perfilBuscar.mockReturnValue(
    new Promise((ok) => {
      liberar = ok;
    }),
  );
  montarPainel();

  expect(carga()).toBeInTheDocument();
  const [argumentos] = mocks.perfilBuscar.mock.calls;
  expect(argumentos[0].signal).toBeInstanceOf(AbortSignal);

  liberar(PERFIL);
  await aguardarFicha();
  expect(carga()).not.toBeInTheDocument();
});

it("se a pessoa não tem vínculo, mostra o esqueleto e nenhuma busca sai", () => {
  mocks.org = { ...mocks.org, roleUserId: "" };
  render(<PainelDoPerfil />);

  expect(carga()).toBeInTheDocument();
  for (const busca of [mocks.perfilBuscar, mocks.catalog, mocks.byRange]) {
    expect(busca).not.toHaveBeenCalled();
  }
});

it("a ficha própria vem sem migalha interna e o cadastro abre pelo botão", async () => {
  const { container } = render(<PainelDoPerfil />);
  await aguardarFicha();

  const hero = screen.getByTestId("ficha-hero");
  expect(hero).toBeInTheDocument();
  expect(container.firstElementChild).toContainElement(hero);
  const abas = "Visão geral|Agenda|Atendimentos|Pacientes|Acesso|Histórico";
  abas.split("|").forEach((aba) => {
    expect(screen.getByRole("tab", { name: aba })).toBeInTheDocument();
  });
  expect(talvezBotao("Configurações")).not.toBeInTheDocument();

  abrirCadastro();
  expect(
    screen.getByRole("dialog", { name: "Cadastro do Usuário" }),
  ).toBeInTheDocument();
});

it("a agenda lida é só a do próprio vínculo, no mês e sem cancelados; leva à Agenda e à ficha do paciente", async () => {
  const onSelectPatient = vi.fn(),
    onNavigateAgenda = vi.fn();
  const navegacao = { onSelectPatient, onNavigateAgenda };
  render(<PainelDoPerfil {...navegacao} />);
  await aguardarFicha();

  await waitFor(() => expect(mocks.byRange).toHaveBeenCalled());
  const [mesDe, mesAte] = ["2026-10-01", "2026-10-31"];
  const soMeu = { profissionalRoleUserId: "self-role", excluirCancelado: true };
  expect(mocks.byRange).toHaveBeenLastCalledWith(
    mesDe,
    mesAte,
    expect.objectContaining(soMeu),
  );

  fireEvent.click(botao("Agendar com Ana"));
  expect(onNavigateAgenda).toHaveBeenCalledTimes(1);

  clicarAba("Pacientes");
  expect(await screen.findByText("Paciente atendido")).toBeInTheDocument();
  expect(screen.queryByText("Paciente de terceiro")).not.toBeInTheDocument();
  subirFichaDoPaciente(onSelectPatient);

  clicarAba("Histórico");
  expect(await screen.findByText("Histórico de self-role")).toBeInTheDocument();
});

it("quem não vê a agenda não dispara a busca dela e continua com o cadastro à mão", async () => {
  mocks.access = { ...mocks.access, canSeeAgenda: false };
  render(<PainelDoPerfil onNavigateAgenda={vi.fn()} />);
  await aguardarFicha();

  expect(mocks.byRange.mock.calls).toEqual([]);
  expect(botao("Abrir cadastro do usuário")).toBeInTheDocument();
  expect(talvezBotao("Agendar com Ana")).not.toBeInTheDocument();
});

it("erro ao ler o cadastro deixa só o alerta; tentar de novo repete a leitura", async () => {
  mocks.perfilBuscar.mockRejectedValueOnce(new Error(""));
  montarPainel();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Não foi possível carregar seu cadastro.",
  );
  expect(talvezBotao("Abrir cadastro do usuário")).not.toBeInTheDocument();

  fireEvent.click(botao("Tentar novamente"));
  await aguardarFicha();
  expect(mocks.perfilBuscar).toHaveBeenCalledTimes(2);
});

it("erro na agenda mantém o cadastro e os números ficam em travessão, sem sucesso inventado", async () => {
  mocks.byRange.mockRejectedValue(new Error("Agenda indisponível"));
  montarPainel();
  await aguardarFicha();

  const alertas = await screen.findAllByRole("alert");
  expect(alertas[0]).toHaveTextContent("Agenda indisponível");
  expect(botao("Abrir cadastro do usuário")).toBeInTheDocument();
  expect(screen.queryAllByText("—")).not.toHaveLength(0);
});

it("salvar o cadastro atualiza topo e contato e avisa o pai, sem trocar o id do vínculo", async () => {
  const avisarPai = vi.fn();
  montarPainel({ onPerfilAtualizado: avisarPai });
  await aguardarFicha();

  abrirCadastro();
  fireEvent.click(botao("Gravar cadastro"));

  expect((await screen.findAllByText("Ana Atualizada")).length).toBeGreaterThan(
    0,
  );
  expect(screen.getAllByText("11999999999").length).toBeGreaterThan(0);
  expect(avisarPai).toHaveBeenCalledTimes(1);
  const [enviado] = avisarPai.mock.calls[0];
  expect(enviado).toMatchObject({
    nomeCompleto: expect.stringMatching(/^Ana Atualizada$/),
    fotoUrl: "https://exemplo.test/foto-nova.webp",
  });
  expect(enviado).not.toHaveProperty("id");

  clicarAba("Histórico");
  expect(await screen.findByText("Histórico de self-role")).toBeInTheDocument();
});

it("escolher três meses em Atendimentos pede a agenda desde agosto", async () => {
  montarPainel();
  await aguardarFicha();
  await waitFor(() => expect(mocks.byRange).toHaveBeenCalledTimes(1));

  clicarAba("Atendimentos");
  fireEvent.click(screen.getByText("Últimos 3 meses"));

  await waitFor(() => expect(mocks.byRange).toHaveBeenCalledTimes(2));
  const [inicio, fim] = mocks.byRange.mock.calls[1];
  expect([inicio, fim]).toEqual(["2026-08-01", "2026-10-31"]);
});

it("trocar de clínica aborta a leitura antiga e descarta a resposta atrasada dela", async () => {
  let responderAntigo;
  mocks.perfilBuscar.mockReturnValueOnce(
    new Promise((ok) => {
      responderAntigo = ok;
    }),
  );
  const { rerender: repintar } = montarPainel();
  const sinalAntigo = mocks.perfilBuscar.mock.calls[0][0].signal;

  mocks.org = { ...mocks.org, orgId: "clinica-vizinha" };
  mocks.perfilBuscar.mockResolvedValue({
    ...PERFIL,
    nomeCompleto: "Pessoa na nova clínica",
  });
  repintar(<PainelDoPerfil />);

  await aguardarFicha("Pessoa na nova clínica");
  expect(sinalAntigo.aborted).toBe(true);

  responderAntigo(PERFIL);
  await Promise.resolve();
  expect(screen.queryByText("Ana Souza")).not.toBeInTheDocument();
});

it("nas Configurações a migalha fica, a equipe não é oferecida e as navegações são repassadas", async () => {
  const [onNavigateAgenda, onSelectPatient, onBackToHub] = [
    vi.fn(),
    vi.fn(),
    vi.fn(),
  ];
  const secao = { categoryKey: "meu-perfil", configSection: "perfil" };
  const repasses = { onBackToHub, onNavigateAgenda, onSelectPatient };
  render(
    <DetalheDaConfig
      {...secao}
      {...repasses}
      irParaSecao={vi.fn()}
      canSeePerfil
    />,
  );
  await aguardarFicha();

  expect(screen.getAllByText("Meu Perfil").length).toBeGreaterThan(0);
  expect(talvezBotao("Gestão de Equipe")).not.toBeInTheDocument();

  fireEvent.click(botao("Agendar com Ana"));
  expect(onNavigateAgenda).toHaveBeenCalledTimes(1);

  clicarAba("Pacientes");
  await screen.findByText("Paciente atendido");
  subirFichaDoPaciente(onSelectPatient);

  fireEvent.click(botao("Configurações"));
  expect(onBackToHub).toHaveBeenCalledTimes(1);
});

it("o Dono enxerga todo o catálogo de funções e nunca '0 de 0'", async () => {
  comoDono();
  montarPainel();
  await aguardarFicha();

  expect(await screen.findByText(/1 de 1 funções/)).toBeInTheDocument();
  expect(mocks.catalog.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
});

it("catálogo que falha mostra o erro com nova tentativa, não uma contagem vazia", async () => {
  comoDono();
  const semCatalogo = new Error("Falha no catálogo");
  mocks.catalog.mockRejectedValueOnce(semCatalogo);
  montarPainel();
  await aguardarFicha();

  const alertas = await screen.findAllByRole("alert");
  expect(alertas[0]).toHaveTextContent("Falha no catálogo");
  expect(screen.queryByText(/0 de 0 funções/)).not.toBeInTheDocument();

  fireEvent.click(botao("Tentar novamente"));
  expect(await screen.findByText(/1 de 1 funções/)).toBeInTheDocument();
});

it("o paciente atendido escolhido chega ao callback da aplicação", async () => {
  const aoEscolher = vi.fn();
  render(<PainelDoPerfil onSelectPatient={aoEscolher} />);
  await aguardarFicha();

  clicarAba("Pacientes");
  await screen.findByText("Paciente atendido");
  subirFichaDoPaciente(aoEscolher);
});

it("o deep-link vale depois da montagem e a seção é limpa ao voltar", async () => {
  const irParaSecao = vi.fn();
  const AVISO = "Selecione uma área para configurar";
  const tela = (secao) => (
    <TelaDeConfig
      canSeePerfil
      irParaSecao={irParaSecao}
      configSection={secao}
    />
  );
  const verAviso = async () =>
    expect((await screen.findAllByText(AVISO)).length).toBeGreaterThan(0);

  const view = render(tela(null));
  await verAviso();

  view.rerender(tela("perfil"));
  await aguardarFicha();
  fireEvent.click(screen.getAllByRole("button", { name: "Configurações" })[0]);
  expect(irParaSecao).toHaveBeenCalledWith(null);

  view.rerender(tela(null));
  await verAviso();
  view.rerender(tela(null));
  await verAviso();

  view.rerender(tela("perfil"));
  await aguardarFicha();
});

it("quem só vê o Meu Perfil entra sem tela branca", async () => {
  const soPerfil = { canSeePerfil: true, configSection: "perfil" };
  render(<TelaDeConfig {...soPerfil} irParaSecao={vi.fn()} />);

  await aguardarFicha();
  expect(
    screen.getAllByText("Seus dados e assinatura profissional").length,
  ).toBeGreaterThan(0);
});

it("sob React.StrictMode termina com um único cadastro na tela", async () => {
  render(
    <React.StrictMode>
      <PainelDoPerfil />
    </React.StrictMode>,
  );

  await aguardarFicha();
  expect(carga()).not.toBeInTheDocument();
  expect(
    screen.getAllByRole("button", { name: "Abrir cadastro do usuário" }),
  ).toHaveLength(1);
  expect(mocks.perfilBuscar).toHaveBeenCalled();
});

it("o Dono liga e desliga Ver múltiplas agendas em Meu Perfil e cada clique chama equipeApi.update", async () => {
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
  mocks.equipeGet.mockResolvedValue({
    usuarioId: "user-id",
    roleId: "role-dentista",
  });
  render(<PainelDoPerfil />);
  await aguardarFicha();
  clicarAba("Acesso");
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Expandir configurações da agenda",
    }),
  );

  const chave = () =>
    screen.getByRole("switch", { name: "Ver múltiplas agendas" });
  const esperarChamada = (ordem, agendaMultiVer) =>
    waitFor(() =>
      expect(mocks.equipeUpdate).toHaveBeenNthCalledWith(ordem, "self-role", {
        usuarioId: "user-id",
        roleId: "role-dentista",
        agendaMultiVer,
      }),
    );
  const esperarLigada = (ligada) =>
    waitFor(() =>
      expect(chave()).toHaveAttribute("aria-checked", String(ligada)),
    );

  expect(chave()).toHaveAttribute("aria-checked", "false");
  fireEvent.click(chave());
  await esperarChamada(1, true);
  await esperarLigada(true);
  fireEvent.click(chave());
  await esperarChamada(2, false);
  await esperarLigada(false);
  expect(mocks.equipeUpdate).toHaveBeenCalledTimes(2);
});

it("raiz do Meu Perfil: anel de foco #00a88e 2px offset 2 para button (forte) e input (sem forcar o proprio)", async () => {
  const { container } = render(<PainelDoPerfil />);
  await aguardarFicha();
  const raiz = container.querySelector(".prototype-equipe");
  expect(raiz).not.toBeNull();
  const classes = (raiz.getAttribute("class") || "").split(/\s+/);
  const alvos = ["_button:focus-visible", "_:where(input:focus-visible)"];
  const efeitos = [
    "outline",
    "outline-2",
    "outline-offset-2",
    "outline-[#00a88e]",
  ];
  alvos.forEach((alvo) =>
    efeitos.forEach((efeito) =>
      expect(classes).toContain(`[&${alvo}]:${efeito}`),
    ),
  );
  expect(classes.some((k) => /select|\[&_a|\[&_:focus-visible/.test(k))).toBe(
    false,
  );
});
