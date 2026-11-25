import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { waitFor, within, act } from "@testing-library/react";
import { GestaoUsuariosView } from "./GestaoUsuariosView";
import {
  montarComRoteador,
  ultimoRoteador,
} from "../../test/rotas/montarComRoteador.jsx";

const montar = (props, caminho = "/equipe") =>
  montarComRoteador(<GestaoUsuariosView {...props} />, { caminho });

// Estado que os falsos leem: o que cada teste muda antes de montar a tela.
const mocks = vi.hoisted(() => ({
  access: {},
  logadoId: "owner",
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  update: vi.fn(),
  buscarPerfil: vi.fn(),
  recarregarContexto: vi.fn(),
  porPeriodo: vi.fn(),
}));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()), // papelDe real: o menu da janela Atribuir perfil o usa
  usePapel: () => mocks.access,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));
vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({
    roleUserId: mocks.logadoId,
    recarregarContextoOrg: mocks.recarregarContexto,
  }),
}));
const RELOGIO_FIXO = { fuso: "America/Sao_Paulo", hojeIso: "2026-10-04" };
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => RELOGIO_FIXO,
}));
vi.mock("../../services/api", () => ({
  authHeadersForFetch: () => Promise.resolve({}),
  getApiErrorToastMessage: (erro, padrao) => (erro && erro.message) || padrao,
  agendasApi: { byRange: (...args) => mocks.porPeriodo(...args) },
  equipeApi: { update: (...args) => mocks.update(...args) },
  perfilApi: { buscar: (...args) => mocks.buscarPerfil(...args) },
}));
vi.mock("./InviteModal", () => ({
  InviteModal: ({ onClose }) => (
    <div role="dialog" aria-label="Convidar pessoa">
      <button type="button" onClick={onClose}>
        Fechar convite
      </button>
    </div>
  ),
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria: clínica</div>,
}));
vi.mock("./GestaoPerfisTab", () => ({
  GestaoPerfisTab: ({ criarNovoNonce, onBack }) => (
    <div>
      <p>Editor de perfis: {criarNovoNonce}</p>
      <button type="button" onClick={() => onBack()}>
        Voltar à equipe
      </button>
    </div>
  ),
}));
// A ficha da pessoa é de outro lote: o falso mostra só o que a lista repassa e testa.
vi.mock("./EquipePessoaView", async () => {
  const { useState } = await import("react");
  return {
    default: function FichaSimulada(props) {
      const [painel, setPainel] = useState(null);
      const { pessoa, permissoes, permissoesPerfil } = props;
      const abrir = (nome) => () => setPainel(nome);
      const textoDoPainel = {
        historico: `Auditoria: ${pessoa.id}`,
        acesso: `${permissoesPerfil.length} de ${permissoes.length} funções habilitadas`,
      }[painel];
      return (
        <section>
          <h2>{pessoa.nomeCompleto}</h2>
          <button type="button" onClick={() => props.onBack()}>
            Voltar da pessoa
          </button>
          {props.isSelf ? (
            <button
              type="button"
              onClick={() =>
                props.onPerfilAtualizado({
                  nomeCompleto: "Nome atualizado",
                  fotoUrl: "foto-nova.png",
                })
              }
            >
              Cadastro pessoal
            </button>
          ) : null}
          {props.canSeeConfigAuditoria ? (
            <button type="button" onClick={abrir("historico")}>
              Histórico
            </button>
          ) : null}
          <button type="button" onClick={abrir("acesso")}>
            Acesso
          </button>
          {props.canManageUsers ? (
            <button type="button">Editar pessoa</button>
          ) : null}
          {props.canDeleteUsers && props.perfil?.codigo !== "DONO" ? (
            <button type="button">Desativar acesso</button>
          ) : null}
          {textoDoPainel ? <p>{textoDoPainel}</p> : null}
        </section>
      );
    },
  };
});

// ---- Dados e ajudantes comuns ----
const acessoTotal = () =>
  Object.fromEntries(
    [
      "isDono",
      "canSeeConfigEquipe",
      "canCreateUsers",
      "canManageUsers",
      "canDeleteUsers",
      "canSeeConfigPerfil",
      "canEditConfigPerfil",
      "canSeeConfigAuditoria",
      "canSeeAgenda",
      "canSeeAgendaMulti",
      "canManageBloqueiosAgenda",
    ].map((flag) => [flag, true]),
  );
const EQUIPE_BASE = [
  {
    id: "owner",
    usuarioId: "u-owner",
    roleId: "r-den",
    roleName: "DENTISTA",
    nomeCompleto: "Ana Dono",
    email: "ana@clinica.test",
    ativo: true,
    apareceNaAgenda: false,
    perfilAcessoId: "dono",
    perfilAcessoCodigo: "DONO",
  },
  {
    id: "member",
    usuarioId: "u-member",
    roleId: "r-den",
    roleName: "DENTISTA",
    nomeCompleto: "Bruno Silva",
    email: "bruno@clinica.test",
    telefone: "11987654321",
    ativo: true,
    apareceNaAgenda: true,
    perfilAcessoId: "clin",
    perfilAcessoCodigo: "PROFISSIONAL_CLINICO",
  },
];
const PERFIS_BASE = [
  { id: "dono", nome: "Dono", codigo: "DONO" },
  { id: "clin", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
];
// Três funções, duas de agenda: o Dono só conta as de agenda que estiverem marcadas.
const catalogoAgendaDono = [
  {
    permissaoId: "ag-ap",
    codigo: "AGENDA_APARECER",
    nome: "Aparecer na agenda",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: "ag-mv",
    codigo: "AGENDA_MULTI_VER",
    nome: "Ver múltiplas agendas",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: "pa-ver",
    codigo: "PACIENTE_VER",
    nome: "Ver pacientes",
    moduloCodigo: "PACIENTES",
  },
];

// Responde às chamadas da tela por endereço; o que não é conhecido volta vazio.
const simularRede = ({
  catalogo = [],
  funcoesPorPerfil = {},
  falhaFuncoesDe = [],
} = {}) =>
  fetch.mockImplementation(async (url) => {
    const u = String(url);
    const doPerfil = u.match(/\/perfis-acesso\/([^/]+)\/permissoes$/);
    if (doPerfil) {
      return falhaFuncoesDe.includes(doPerfil[1])
        ? { ok: false, json: async () => ({}) }
        : { ok: true, json: async () => funcoesPorPerfil[doPerfil[1]] || [] };
    }
    const corpo = u.endsWith("/api/v1/permissoes")
      ? catalogo
      : u.endsWith("/api/v1/equipe")
        ? EQUIPE_BASE
        : u.endsWith("/api/v1/perfis-acesso")
          ? PERFIS_BASE
          : u.endsWith("/api/v1/dimensoes/roles")
            ? [{ id: "r-den", nome: "DENTISTA" }]
            : [];
    return { ok: true, json: async () => corpo };
  });

// Clica no perfil pelo nome (o primeiro botão que começa com ele é o do trilho).
const escolherPerfil = (nome) =>
  fireEvent.click(
    screen.getAllByRole("button", { name: new RegExp(`^${nome}`) })[0],
  );
const abrirAgendaDoDono = async () => {
  await screen.findAllByRole("button", { name: /^Dono/ });
  escolherPerfil("Dono");
  fireEvent.click(
    await screen.findByRole("button", { name: /Mais configurações/ }),
  );
};

beforeEach(() => {
  mocks.access = acessoTotal();
  mocks.logadoId = "owner";
  mocks.update.mockReset().mockResolvedValue({});
  mocks.buscarPerfil.mockReset();
  mocks.recarregarContexto.mockReset();
  mocks.porPeriodo.mockReset().mockResolvedValue([
    {
      id: "ag-1",
      profissionalRoleUserId: "member",
      dataAgendamento: "2026-10-04",
      horaInicio: "09:30",
      statusCodigo: "AGENDADO",
    },
  ]);
  vi.stubGlobal("fetch", vi.fn());
  simularRede();
});

afterEach(() => {
  cleanup();
  localStorage.removeItem("procedi_pinned_profiles_undefined"); // fixados gravados por um teste não vazam
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("busca por e-mail, filtra quem atende por campo real e o card 'Precisam de você' filtra sem toast", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Bruno Silva" });
  const cardAgenda = screen.getByRole("button", { name: /ATENDEM NA AGENDA/ });
  fireEvent.click(cardAgenda);
  expect(cardAgenda).toHaveAttribute("aria-pressed", "true");
  // só Bruno atende na agenda
  expect(
    screen.getByRole("button", { name: "Abrir ficha de Bruno Silva" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Abrir ficha de Ana Dono" }),
  ).not.toBeInTheDocument();
  // a busca casa pelo e-mail; um texto sem ninguém mostra a frase de vazio
  const busca = screen.getByLabelText("Buscar pessoa");
  fireEvent.change(busca, { target: { value: "bruno@clinica" } });
  expect(
    screen.getByRole("button", { name: "Abrir ficha de Bruno Silva" }),
  ).toBeInTheDocument();
  fireEvent.change(busca, { target: { value: "zzz-ninguem" } });
  expect(screen.getByText("Nenhuma pessoa encontrada")).toBeInTheDocument();
  fireEvent.change(busca, { target: { value: "" } });
  // "Convites pendentes" saiu; o card "Precisam de você" (ativos sem perfil) filtra, sem aviso
  const cardPrecisam = screen.getByRole("button", { name: /PRECISAM DE VOCÊ/ });
  expect(cardPrecisam).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(cardPrecisam);
  expect(cardPrecisam).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/Status: Sem perfil/)).toBeInTheDocument();
  expect(screen.getByText("Nenhuma pessoa encontrada")).toBeInTheDocument();
  expect(mocks.toast.info).not.toHaveBeenCalled();
});

it("a ficha do Dono não oferece desativar acesso e o histórico abre a auditoria dele", async () => {
  montar();
  fireEvent.click(
    await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" }),
  );
  expect(screen.getByRole("heading", { name: "Ana Dono" })).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Desativar acesso" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
  expect(screen.getByText("Auditoria: owner")).toBeInTheDocument();
});

it("criar perfil leva ao editor com o contador 1; voltar e convidar abrem o diálogo sem escrever nada", async () => {
  montar();
  fireEvent.click(
    await screen.findByRole("button", { name: "Criar perfil de acesso" }),
  );
  expect(screen.getByText("Editor de perfis: 1")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Voltar à equipe" }));
  const convidar = await screen.findByRole("button", {
    name: "Convidar pessoa",
  });
  fireEvent.click(convidar);
  expect(
    screen.getByRole("dialog", { name: "Convidar pessoa" }),
  ).toBeInTheDocument();
  // só leituras: nenhuma chamada de escrita
  const escritas = fetch.mock.calls.filter(
    ([, init]) => init?.method && init.method !== "GET",
  );
  expect(escritas).toEqual([]);
  expect(mocks.update).not.toHaveBeenCalled();
});

it("cabeçalho enxuto: botões nos lugares certos, cinco cartões com rótulo e selo, sem divisória no trilho", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  expect(
    screen.queryByRole("heading", {
      name: /Histórico \/ Auditoria|Gestão de Equipe/,
    }),
  ).toBeNull(); // sem bloco de cabeçalho
  expect(
    screen.queryByRole("button", { name: /Histórico/ }),
  ).not.toBeInTheDocument();
  expect(
    within(screen.getByTestId("barra-ferramentas")).getByRole("button", {
      name: "Convidar pessoa",
    }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByTestId("trilho-perfis")).getByRole("button", {
      name: "Criar perfil de acesso",
    }),
  ).toBeInTheDocument();
  const cartoes = within(screen.getByTestId("kpis")).getAllByTestId("kpi");
  expect(cartoes).toHaveLength(5);
  cartoes.forEach((c) => {
    const rotulo = within(c).getByTestId("kpi-rotulo");
    within(c).getByTestId("kpi-selo");
    const valor = within(c).getByTestId("kpi-valor");
    // sem subtexto: o cartão só diz o rótulo e o valor
    expect(c.textContent).toBe(rotulo.textContent + valor.textContent);
  });
  fireEvent.click(cartoes[0]);
  expect(cartoes[0]).toHaveAttribute("aria-pressed", "true");
  const trilho = screen.getByTestId("trilho-perfis");
  expect(trilho.querySelector("hr")).toBeNull();
  expect(within(trilho).queryByRole("separator")).toBeNull();
});

it("erro ao carregar a equipe: mostra o alerta, não mostra o vazio e 'Tentar novamente' repete a carga", async () => {
  fetch.mockImplementation(async (url) =>
    String(url).endsWith("/api/v1/equipe")
      ? { ok: false, json: async () => ({ message: "Equipe fora do ar" }) }
      : { ok: true, json: async () => [] },
  );
  montar();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Equipe fora do ar",
  );
  expect(screen.queryByText("Nenhuma pessoa encontrada")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(5);
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(10));
});

it("acesso só de leitura: não convida, não vê histórico, não consulta a agenda e a ficha não tem 'Editar pessoa'", async () => {
  mocks.access = {
    ...mocks.access,
    canCreateUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canSeeConfigAuditoria: false,
    canSeeAgenda: false,
  };
  montar();
  const linhaBruno = await screen.findByRole("button", {
    name: "Abrir ficha de Bruno Silva",
  });
  expect(screen.queryByRole("button", { name: "Convidar pessoa" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Histórico" })).toBeNull();
  expect(mocks.porPeriodo).not.toHaveBeenCalled();
  fireEvent.click(linhaBruno);
  expect(
    await screen.findByRole("heading", { name: "Bruno Silva" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Editar pessoa" })).toBeNull();
});

it("aba Acesso da ficha do Dono conta as funções do perfil sobre o catálogo (1 de 3)", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  montar();
  fireEvent.click(
    await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Acesso" }));
  expect(screen.getByText("1 de 3 funções habilitadas")).toBeInTheDocument();
});

it("agenda do Dono: ligar e desligar 'Aparecer na agenda' grava só esse campo e avisa", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  montar();
  await abrirAgendaDoDono();
  const aparecer = () =>
    screen.getByRole("switch", { name: "Aparecer na agenda" });
  await waitFor(() => expect(aparecer()).toBeEnabled());
  expect(aparecer()).not.toBeChecked();
  const verVarias = () =>
    screen.getByRole("switch", { name: "Ver múltiplas agendas" });
  expect(verVarias()).not.toBeChecked();
  fireEvent.click(aparecer());
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledWith("owner", {
      usuarioId: "u-owner",
      roleId: "r-den",
      apareceNaAgenda: true,
    }),
  );
  await waitFor(() => expect(aparecer()).toBeChecked());
  expect(mocks.recarregarContexto).toHaveBeenCalled();
  expect(mocks.toast.success).toHaveBeenCalledWith(
    "Opção da agenda atualizada.",
  );
  expect(verVarias()).not.toBeChecked();
  await waitFor(() => expect(aparecer()).toBeEnabled());
  fireEvent.click(aparecer());
  await waitFor(() =>
    expect(mocks.update).toHaveBeenLastCalledWith("owner", {
      usuarioId: "u-owner",
      roleId: "r-den",
      apareceNaAgenda: false,
    }),
  );
});

it("agenda do Dono: falha ao gravar 'Ver múltiplas agendas' avisa, mantém o interruptor e não recarrega o contexto", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  mocks.update.mockRejectedValue(new Error("Agenda indisponível"));
  montar();
  await abrirAgendaDoDono();
  const multi = () =>
    screen.getByRole("switch", { name: "Ver múltiplas agendas" });
  await waitFor(() => expect(multi()).toBeEnabled());
  fireEvent.click(multi());
  await waitFor(() =>
    expect(mocks.toast.error).toHaveBeenCalledWith("Agenda indisponível"),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Agenda indisponível",
  );
  expect(multi()).not.toBeChecked();
  expect(mocks.recarregarContexto).not.toHaveBeenCalled();
});

it("agenda do Dono: quem não é o Dono logado não vê a seção nem os interruptores", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  mocks.logadoId = "member";
  montar();
  await screen.findAllByRole("button", { name: /^Dono/ });
  escolherPerfil("Dono");
  expect(
    await screen.findByText("Fixo: o dono sempre tem acesso total"),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Mais configurações/ }),
  ).toBeNull();
  for (const rotulo of ["Aparecer na agenda", "Ver múltiplas agendas"]) {
    expect(screen.queryByRole("switch", { name: rotulo })).toBeNull();
  }
});

it("agenda do Dono: se as funções do perfil não carregam, mostra o erro e o interruptor fica travado", async () => {
  simularRede({ catalogo: catalogoAgendaDono, falhaFuncoesDe: ["dono"] });
  montar();
  await abrirAgendaDoDono();
  const aparecer = screen.getByRole("switch", { name: "Aparecer na agenda" });
  expect(
    (
      await screen.findAllByText(
        "Não foi possível carregar as funções dos perfis.",
      )
    ).length,
  ).toBeGreaterThan(0);
  expect(aparecer).toBeDisabled();
  fireEvent.click(aparecer);
  expect(mocks.update).not.toHaveBeenCalled();
});

it("agenda do Dono: a seção começa fechada, abre com um clique e fecha com outro", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  montar();
  await screen.findAllByRole("button", { name: /^Dono/ });
  escolherPerfil("Dono");
  const abrir = await screen.findByRole("button", {
    name: /Mais configurações/,
  });
  const interruptores = () =>
    ["Aparecer na agenda", "Ver múltiplas agendas"].map((n) =>
      screen.queryByRole("switch", { name: n }),
    );
  expect(interruptores()).toEqual([null, null]);
  fireEvent.click(abrir);
  expect(interruptores().every(Boolean)).toBe(true);
  fireEvent.click(abrir);
  expect(interruptores()).toEqual([null, null]);
});

it("agenda do Dono: o resumo do topo é o mesmo cartão do módulo na lista de nove, antes e depois de ligar a opção", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  montar();
  await abrirAgendaDoDono();
  const resumo = () =>
    within(screen.getByTestId("resumo-agenda-dono")).getByTestId("area-modulo");
  const naLista = () =>
    within(screen.getByTestId("areas-perfil")).getAllByTestId("area-modulo");
  const mesmoNaLista = () =>
    naLista().find(
      (a) =>
        a.querySelector("b").textContent ===
        resumo().querySelector("b").textContent,
    );
  const classes = (el) => [...el.classList];
  const confere = () => {
    expect(resumo().textContent).toBe(mesmoNaLista().textContent);
    // o className antigo era idêntico; agora o resumo é a variante sem moldura do mesmo cartão:
    // toda classe do resumo (texto 12.5px, slate-800) vale também no cartão da lista, e o cabeçalho (ícone + nome) é o mesmo
    expect(classes(resumo())).toEqual(
      expect.arrayContaining(["text-[12.5px]", "text-slate-800"]),
    );
    expect(classes(mesmoNaLista())).toEqual(
      expect.arrayContaining(classes(resumo())),
    );
    expect(resumo().firstElementChild.outerHTML).toBe(
      mesmoNaLista().firstElementChild.outerHTML,
    );
    expect(resumo().title).toBe(mesmoNaLista().title);
  };
  const multi = () =>
    screen.getByRole("switch", { name: "Ver múltiplas agendas" });
  await waitFor(() => expect(multi()).toBeEnabled());
  expect(naLista()).toHaveLength(9);
  confere();
  const antes = resumo().textContent;
  fireEvent.click(multi());
  await waitFor(() => expect(multi()).toBeChecked());
  confere();
  expect(resumo().textContent).not.toBe(antes);
});

it("endereço do próprio perfil abre o cadastro pessoal e propaga atualização para lista e cabeçalho", async () => {
  const onPerfilAtualizado = vi.fn();
  montar({ onPerfilAtualizado }, "/equipe/owner");
  fireEvent.click(
    await screen.findByRole("button", { name: "Cadastro pessoal" }),
  );
  expect(onPerfilAtualizado).toHaveBeenCalledWith({
    nomeCompleto: "Nome atualizado",
    fotoUrl: "foto-nova.png",
  });
  expect(
    await screen.findByRole("heading", { name: "Nome atualizado" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Voltar da pessoa" }));
  expect(ultimoRoteador().state.location.pathname).toBe("/equipe");
  expect(
    await screen.findByRole("button", { name: "Ver Nome atualizado" }),
  ).toBeInTheDocument();
});

it("a ficha de outra pessoa não tem 'Cadastro pessoal'", async () => {
  montar({}, "/equipe/member");
  expect(
    await screen.findByRole("heading", { name: "Bruno Silva" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Cadastro pessoal" })).toBeNull();
});

it("sem permissão de equipe, 'me' abre a própria ficha pelo perfil: uma leitura, nenhuma chamada de rede e sem 'Editar pessoa'", async () => {
  mocks.access = { ...mocks.access, canSeeConfigEquipe: false };
  mocks.buscarPerfil.mockResolvedValue({
    id: "pf-1",
    nomeCompleto: "Ana Dono",
    cargoNome: "Dentista",
  });
  montar({}, "/equipe/me");
  const titulo = await screen.findByRole("heading", { name: "Ana Dono" });
  expect(titulo).toBeInTheDocument();
  expect(
    screen.getAllByRole("button", { name: "Cadastro pessoal" }),
  ).toHaveLength(1);
  expect(mocks.buscarPerfil).toHaveBeenCalledTimes(1);
  expect(fetch).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Editar pessoa" })).toBeNull();
});

it("sem permissão de equipe, o endereço de outra pessoa mostra o aviso e não chama nada", async () => {
  mocks.access = { ...mocks.access, canSeeConfigEquipe: false };
  montar({}, "/equipe/member");
  expect(
    await screen.findByText("Você não tem permissão para visualizar a equipe."),
  ).toBeInTheDocument();
  expect(mocks.buscarPerfil).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});

it("abre a folha 'Filtrar pessoas', filtra por status e agenda, e limpa filtros com badge reativo", async () => {
  const { container } = montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  expect(
    screen.queryByRole("dialog", { name: "Filtrar pessoas" }),
  ).not.toBeInTheDocument();
  // Abre a folha (portal no body, fora do container da tela)
  fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
  const folha = screen.getByRole("dialog", { name: "Filtrar pessoas" });
  expect(folha).toBeInTheDocument();
  expect(container.contains(folha)).toBe(false);
  expect(
    screen.getByRole("button", { name: "Ver 2 pessoas" }),
  ).toBeInTheDocument();
  // Marca Ativos
  fireEvent.click(within(folha).getByLabelText("Ativos"));
  expect(screen.getByTestId("contador-filtros")).toHaveTextContent("1");
  // Filtra por Não atendem na agenda: só Ana Dono
  fireEvent.click(within(folha).getByLabelText("Não atendem"));
  expect(
    screen.getByRole("button", { name: "Ver 1 pessoa" }),
  ).toBeInTheDocument();
  expect(screen.getByTestId("contador-filtros")).toHaveTextContent("2");
  // Fecha a folha com o botão Fechar filtros
  fireEvent.click(screen.getByRole("button", { name: "Fechar filtros" }));
  expect(
    screen.queryByRole("dialog", { name: "Filtrar pessoas" }),
  ).not.toBeInTheDocument();
  // as pílulas dos filtros ligados aparecem na barra; cada uma tem o seu ✕
  expect(screen.getByText("Status: Ativos")).toBeInTheDocument();
  expect(screen.getByText("Agenda: Não atendem")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Remover filtro de ativos" }),
  );
  expect(screen.queryByText("Status: Ativos")).not.toBeInTheDocument();
  expect(screen.getByText("Agenda: Não atendem")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Limpar todos" }));
  expect(
    screen.queryByRole("group", { name: "Filtros ativos" }),
  ).not.toBeInTheDocument();
});

it("menu de ordenação: lista as cinco opções na ordem e cada escolha troca o rótulo do botão e fecha o menu", async () => {
  montar();
  const sortBtn = await screen.findByRole("button", {
    name: "Opções de ordenação",
  });
  fireEvent.click(sortBtn);
  expect(sortBtn).toHaveTextContent("Hierarquia");
  const menu = screen.getByRole("menu", { name: "Menu de ordenação" });
  expect(
    within(menu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent.trim()),
  ).toEqual([
    expect.stringContaining("Hierarquia"),
    expect.stringContaining("Nome (A–Z)"),
    expect.stringContaining("Nome (Z–A)"),
    expect.stringContaining("Perfil de acesso"),
    expect.stringContaining("Mais atendimentos"),
  ]);
  // escolher uma opção fecha o menu e troca o rótulo do botão
  fireEvent.click(within(menu).getByRole("menuitem", { name: /Nome \(Z–A\)/ }));
  expect(sortBtn).toHaveTextContent("Nome (Z–A)");
  expect(
    screen.queryByRole("menu", { name: "Menu de ordenação" }),
  ).not.toBeInTheDocument();
  fireEvent.click(sortBtn);
  fireEvent.click(screen.getByRole("menuitem", { name: /Perfil de acesso/ }));
  expect(sortBtn).toHaveTextContent("Perfil de acesso");

  // Nome (A–Z) e Mais atendimentos também ficam selecionáveis
  fireEvent.click(sortBtn);
  fireEvent.click(screen.getByRole("menuitem", { name: /Nome \(A–Z\)/ }));
  expect(sortBtn).toHaveTextContent("Nome (A–Z)");
  fireEvent.click(sortBtn);
  fireEvent.click(screen.getByRole("menuitem", { name: /Mais atendimentos/ }));
  expect(sortBtn).toHaveTextContent("Mais atendimentos");
});

it("permite filtrar equipe usando os indicadores (cards) do topo", async () => {
  const { container } = montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  const grupo = screen.getByLabelText("Filtros rápidos de status");
  expect(grupo).toBeInTheDocument();
  // os botões rápidos (.quick-chip) saíram: o filtro vive nos indicadores
  expect(container.querySelector(".quick-chip")).toBeNull();
  // Clica no card "Ativos"
  const cardAtivos = within(grupo).getByRole("button", { name: /^ATIVOS/ });
  expect(cardAtivos).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(cardAtivos);
  expect(cardAtivos).toHaveAttribute("aria-pressed", "true");
  // Clica de novo no mesmo card para desligar
  fireEvent.click(cardAtivos);
  expect(cardAtivos).toHaveAttribute("aria-pressed", "false");
});

it("aplica filtros de forma acumulativa entre múltiplos indicadores e pílulas ativas", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  const grupo = screen.getByLabelText("Filtros rápidos de status");
  const cardAtivos = within(grupo).getByRole("button", { name: /^ATIVOS/ });
  const cardAgenda = within(grupo).getByRole("button", {
    name: /ATENDEM NA AGENDA/,
  });
  fireEvent.click(cardAtivos);
  expect(cardAtivos).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(cardAgenda);
  expect(cardAtivos).toHaveAttribute("aria-pressed", "true");
  expect(cardAgenda).toHaveAttribute("aria-pressed", "true");
  // tirar a pílula de Ativos deixa só o filtro de agenda
  fireEvent.click(
    screen.getByRole("button", { name: "Remover filtro de ativos" }),
  );
  expect(cardAtivos).toHaveAttribute("aria-pressed", "false");
  expect(cardAgenda).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Limpar todos" }));
  expect(cardAgenda).toHaveAttribute("aria-pressed", "false");
});

it("clicar no bloco da linha abre a ficha da pessoa", async () => {
  montar();
  fireEvent.click(
    await screen.findByRole("button", { name: "Abrir ficha de Bruno Silva" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Bruno Silva" }),
  ).toBeInTheDocument();
  expect(ultimoRoteador().state.location.pathname).toBe("/equipe/member");
});

it("clicar na célula do perfil da linha também abre a ficha", async () => {
  montar();
  const linha = await screen.findByRole("button", {
    name: "Abrir ficha de Bruno Silva",
  });
  fireEvent.click(within(linha).getByTestId("coluna-perfil"));
  expect(
    await screen.findByRole("heading", { name: "Bruno Silva" }),
  ).toBeInTheDocument();
});

it("Enter na linha abre a ficha", async () => {
  montar();
  const linha = await screen.findByRole("button", {
    name: "Abrir ficha de Bruno Silva",
  });
  fireEvent.keyDown(linha, { key: "Enter" });
  expect(
    await screen.findByRole("heading", { name: "Bruno Silva" }),
  ).toBeInTheDocument();
});

it("clicar no link de WhatsApp não abre a ficha e a lista continua", async () => {
  montar();
  const link = await screen.findByRole("link", {
    name: "Conversar com Bruno Silva no WhatsApp",
  });
  link.addEventListener("click", (e) => e.preventDefault()); // o jsdom não navega
  fireEvent.click(link);
  expect(
    screen.queryByRole("heading", { name: "Bruno Silva" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Abrir ficha de Bruno Silva" }),
  ).toBeInTheDocument();
});

it("escolher o perfil Clínico: 'Adicionar membros' vem antes de 'Usar como base' e o diálogo não lista o Dono", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  fireEvent.click(
    within(screen.getByTestId("chips-perfis")).getByRole("button", {
      name: /^Clínico/,
    }),
  );
  const faixa = await screen.findByRole("region", { name: "Perfil Clínico" });
  const adicionar = within(faixa).getByRole("button", {
    name: "Adicionar membros",
  });
  const base = within(faixa).getByRole("button", { name: "Usar como base" });
  expect(
    adicionar.compareDocumentPosition(base) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  fireEvent.click(adicionar);
  const dialogo = screen.getByRole("dialog", {
    name: "Adicionar Membros ao Perfil",
  });
  expect(within(dialogo).getByText("Bruno Silva")).toBeInTheDocument();
  expect(within(dialogo).queryByText("Ana Dono")).not.toBeInTheDocument();
});

it("o perfil Clínico do trilho abre a faixa e a pílula; o ✕ da faixa remove as duas", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  fireEvent.click(
    within(screen.getByTestId("trilho-perfis")).getByRole("button", {
      name: /^Clínico/,
    }),
  );
  const faixa = await screen.findByRole("region", { name: "Perfil Clínico" });
  expect(screen.getByText("Perfil: Clínico")).toBeInTheDocument();
  fireEvent.click(
    within(faixa).getByRole("button", {
      name: "Fechar ficha do perfil e remover filtro",
    }),
  );
  expect(
    screen.queryByRole("region", { name: "Perfil Clínico" }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Perfil: Clínico")).not.toBeInTheDocument();
});

it("abre a janela 'Todos os perfis de acesso', permite busca, fixar/desafixar perfil no rail e abrir ficha", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  fireEvent.click(screen.getByRole("button", { name: "Todos os perfis (2)" }));
  // a busca pelo nome deixa uma linha só
  fireEvent.change(screen.getByLabelText("Buscar perfil na lista completa"), {
    target: { value: "Clínico" },
  });
  expect(screen.getAllByTestId("nome-perfil-janela")).toHaveLength(1);
  const janela = screen.getByRole("dialog", {
    name: "Todos os perfis de acesso",
  });
  const pinBtn = within(janela).getByRole("button", {
    name: /^(Fixar|Desafixar) Clínico$/,
  });
  const estavaFixado = /^Desafixar/.test(pinBtn.getAttribute("aria-label"));
  fireEvent.click(pinBtn);
  expect(
    within(janela).getByRole("button", {
      name: estavaFixado ? "Fixar Clínico" : "Desafixar Clínico",
    }),
  ).toBeInTheDocument();
  // Clica em "Ver ficha de Clínico" para abrir a ficha do perfil
  const fichaBtn = screen.getByRole("button", { name: "Ver ficha de Clínico" });
  fireEvent.click(fichaBtn);
  expect(
    screen.queryByRole("dialog", { name: "Todos os perfis de acesso" }),
  ).not.toBeInTheDocument();
  expect(screen.getByTestId("faixa-perfil")).toHaveTextContent("Clínico");
});

// ---- Onda 3: barra de perfis, fixados, janela "Todos os perfis de acesso" ----
const catalogo7 = [1, 2, 3, 4, 5, 6].map((n) => ({
  permissaoId: `p${n}`,
  codigo: `PERM_${n}`,
  modulo: "PACIENTES",
  nome: `Função ${n}`,
}));
const perfis7 = [
  { id: "dono", nome: "Dono", codigo: "DONO" },
  { id: "sec3", nome: "Secretaria-3" },
  { id: "clin", nome: "Profissional Clínico" },
  { id: "sec1", nome: "Secretaria-1" },
  { id: "adm", nome: "Administrador" },
  { id: "socio", nome: "Sócio / Investidor" },
  { id: "sec2", nome: "Secretaria-2" },
];
const funcoes7 = {
  dono: ["p1", "p2", "p3", "p4", "p5", "p6"],
  adm: ["p1", "p2", "p3", "p4", "p5"],
  socio: ["p1", "p2", "p3", "p4"],
  clin: ["p1", "p2", "p3"],
  sec1: ["p1", "p2"],
  sec2: ["p1", "p2"],
  sec3: ["p1"],
};
const ordem7 = [
  "Dono",
  "Administrador",
  "Sócio / Investidor",
  "Profissional Clínico",
  "Secretaria-1",
  "Secretaria-2",
  "Secretaria-3",
];
function mockSetePerfis() {
  fetch.mockImplementation(async (url) => {
    const u = String(url);
    const id = u.match(/\/perfis-acesso\/([^/]+)\/permissoes$/);
    if (id) return { ok: true, json: async () => funcoes7[id[1]] || [] };
    if (u.endsWith("/perfis-acesso"))
      return { ok: true, json: async () => perfis7 };
    if (u.endsWith("/permissoes"))
      return { ok: true, json: async () => catalogo7 };
    return { ok: true, json: async () => [] };
  });
}

const nomesBarra = () =>
  within(screen.getByTestId("chips-perfis"))
    .getAllByTestId("nome-chip")
    .map((n) => n.textContent);

it("barra de perfis: Dono, depois quem tem mais funções, empate pelo nome", async () => {
  mockSetePerfis();
  montar();
  await waitFor(() =>
    expect(nomesBarra()).toEqual(["Toda a equipe", ...ordem7]),
  );
});

it("barra de perfis abaixo de 1280 px: etiqueta que não coube fica hidden, 'Todos os perfis' à vista e sem overflow-x", async () => {
  mockSetePerfis();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  // três linhas simuladas: filhos 0-2 na linha 1, 3-5 na linha 2, 6-7 na linha 3 (não cabe)
  Object.defineProperty(HTMLElement.prototype, "offsetTop", {
    configurable: true,
    get() {
      const i = [...(this.parentElement?.children || [])].indexOf(this);
      return this.parentElement?.dataset.testid === "chips-perfis"
        ? Math.floor(i / 3) * 40
        : 0;
    },
  });
  try {
    montar();
    await waitFor(() => expect(nomesBarra()).toContain("Secretaria-3"));
    const chip = (nome) =>
      screen
        .getAllByTestId("chip-perfil")
        .find((b) => within(b).getByTestId("nome-chip").textContent === nome);
    await waitFor(() => expect(chip("Secretaria-3")).toHaveAttribute("hidden"));
    expect(chip("Secretaria-2")).toHaveAttribute("hidden");
    expect(chip("Secretaria-1")).not.toHaveAttribute("hidden");
    const todos = screen.getByRole("button", { name: "Todos os perfis (7)" });
    expect(todos).toBeVisible();
    expect(todos.closest("[hidden]")).toBeNull();
    expect(screen.getByTestId("barra-chips-perfis").style.overflowX).toBe("");
    expect(screen.getByTestId("chips-perfis").style.overflowX).toBe("");
  } finally {
    delete HTMLElement.prototype.offsetTop;
  }
});

it("fixados guardados: ids que não existem mais saem do navegador ao carregar", async () => {
  const chave = "procedi_pinned_profiles_undefined";
  localStorage.setItem(chave, JSON.stringify(["clin", "apagado"]));
  mockSetePerfis();
  montar();
  await waitFor(() =>
    expect(nomesBarra()).toEqual(["Toda a equipe", "Profissional Clínico"]),
  );
  expect(JSON.parse(localStorage.getItem(chave))).toEqual(["clin"]);
  localStorage.removeItem(chave);
});

it("janela 'Todos os perfis de acesso': busca, Fixar todos / Desafixar todos, Ver ficha e Criar perfil", async () => {
  const chave = "procedi_pinned_profiles_undefined";
  localStorage.removeItem(chave);
  mockSetePerfis();
  montar();
  await waitFor(() => expect(nomesBarra()).toContain("Secretaria-3"));
  fireEvent.click(screen.getByRole("button", { name: "Todos os perfis (7)" }));
  const janela = screen.getByRole("dialog", {
    name: "Todos os perfis de acesso",
  });
  const nomes = () =>
    within(janela)
      .getAllByTestId("nome-perfil-janela")
      .map((n) => n.textContent);
  // a ordem depende das contagens por perfil, que chegam depois: espera todas na tela
  const contagens = () =>
    (janela.textContent.match(/(\d+) de 6 funções/g) ?? [])
      .map((t) => parseInt(t, 10))
      .filter((n) => n <= 5)
      .sort()
      .join();
  await waitFor(() => expect(contagens()).toBe("1,2,2,3,4,5"));
  expect(nomes()).toEqual(ordem7);
  expect(janela.textContent).toContain("5 de 6 funções");
  fireEvent.change(screen.getByLabelText("Buscar perfil na lista completa"), {
    target: { value: "secretaria" },
  });
  expect(nomes()).toEqual(["Secretaria-1", "Secretaria-2", "Secretaria-3"]);
  fireEvent.change(screen.getByLabelText("Buscar perfil na lista completa"), {
    target: { value: "" },
  });
  fireEvent.click(
    within(janela).getByRole("button", { name: "Desafixar todos" }),
  );
  expect(JSON.parse(localStorage.getItem(chave))).toEqual(["dono"]);
  expect(nomesBarra()).toEqual(["Toda a equipe", "Dono"]);
  fireEvent.click(within(janela).getByRole("button", { name: "Fixar todos" }));
  expect(JSON.parse(localStorage.getItem(chave))).toHaveLength(7);
  fireEvent.click(
    within(janela).getByRole("button", { name: "Ver ficha de Administrador" }),
  );
  expect(
    screen.queryByRole("dialog", { name: "Todos os perfis de acesso" }),
  ).toBeNull();
  expect(screen.getByTestId("faixa-perfil")).toHaveTextContent("Administrador");
  fireEvent.click(screen.getByRole("button", { name: "Todos os perfis (7)" }));
  fireEvent.click(screen.getByRole("button", { name: "Criar perfil" }));
  expect(screen.getByText("Editor de perfis: 1")).toBeInTheDocument();
  localStorage.removeItem(chave);
});

it("janela 'Todos os perfis de acesso' não oferece Criar perfil sem canEditConfigPerfil", async () => {
  mocks.access.canEditConfigPerfil = false;
  mockSetePerfis();
  montar();
  fireEvent.click(
    await screen.findByRole("button", { name: "Todos os perfis (7)" }),
  );
  const janela = screen.getByRole("dialog", {
    name: "Todos os perfis de acesso",
  });
  expect(
    within(janela).getByRole("button", { name: "Pronto" }),
  ).toBeInTheDocument();
  expect(
    within(janela).queryByRole("button", { name: "Criar perfil" }),
  ).toBeNull();
});

it("cartão do Dono escolhido na barra: ligar 'Aparecer na agenda' faz PUT com apareceNaAgenda:true", async () => {
  simularRede({ catalogo: catalogoAgendaDono, funcoesPorPerfil: { dono: [] } });
  montar();
  await screen.findAllByRole("button", { name: /^Dono/ });
  const chipDono = screen
    .getAllByTestId("chip-perfil")
    .find((b) => b.textContent.includes("Dono"));
  fireEvent.click(chipDono);
  fireEvent.click(
    await screen.findByRole("button", { name: /Mais configurações/ }),
  );
  const aparecer = await screen.findByRole("switch", {
    name: "Aparecer na agenda",
  });
  await waitFor(() => expect(aparecer).toBeEnabled());
  fireEvent.click(aparecer);
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledWith("owner", {
      usuarioId: "u-owner",
      roleId: "r-den",
      apareceNaAgenda: true,
    }),
  );
});

// ---- Onda 3 (lista, folha e Atribuir perfil) ----
// Esperado escrito à mão. Catálogo no formato real; 4 funções contam (AGENDA_APARECER não).
const catalogoO3 = [
  {
    permissaoId: "f1",
    codigo: "PACIENTE_VER",
    nome: "Ver pacientes",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: "f2",
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: "f3",
    codigo: "PRONTUARIO_VER",
    nome: "Ver prontuário",
    moduloCodigo: "PRONTUARIO",
  },
  {
    permissaoId: "f4",
    codigo: "USUARIO_VER",
    nome: "Ver usuários",
    moduloCodigo: "ACESSO",
  },
  {
    permissaoId: "f5",
    codigo: "AGENDA_APARECER",
    nome: "Aparecer na agenda",
    moduloCodigo: "AGENDA",
  },
];
const perfisO3 = [
  { id: "dono", nome: "Dono", codigo: "DONO" }, // 4 funções (todas), usada por Ana
  { id: "ger", nome: "Gerente" }, // 3 funções, ninguém usa
  { id: "rec", nome: "Recepção" }, // 2 funções
  { id: "aux", nome: "Auxiliar" }, // 1 função
];
const permsO3 = {
  dono: ["f1", "f2", "f3", "f4"],
  ger: ["f1", "f2", "f3"],
  rec: ["f1", "f2"],
  aux: ["f1"],
};
const equipeO3 = [
  {
    id: "owner",
    usuarioId: "u0",
    nomeCompleto: "Ana Dono",
    perfilAcessoId: "dono",
    perfilAcessoCodigo: "DONO",
    roleId: "r",
    roleName: "DENTISTA",
    ativo: true,
    apareceNaAgenda: false,
  },
  {
    id: "bia",
    usuarioId: "u1",
    nomeCompleto: "Bia Recepção",
    perfilAcessoId: "rec",
    roleId: "r",
    roleName: "SECRETARIA",
    ativo: true,
    apareceNaAgenda: false,
  },
  {
    id: "carla",
    usuarioId: "u2",
    nomeCompleto: "Carla Souza",
    roleId: "r",
    roleName: "SECRETARIA",
    ativo: true,
    apareceNaAgenda: false,
  },
  {
    id: "davi",
    usuarioId: "u3",
    nomeCompleto: "Davi Lima",
    roleId: "r",
    roleName: "SECRETARIA",
    ativo: false,
    apareceNaAgenda: false,
  },
  {
    id: "edu",
    usuarioId: "u4",
    nomeCompleto: "Eduardo Auxiliar",
    perfilAcessoId: "aux",
    roleId: "r",
    roleName: "AUXILIAR",
    ativo: true,
    apareceNaAgenda: false,
  },
];
const respostaO3 = (url) => {
  const u = String(url);
  const ids = u.match(/\/perfis-acesso\/([^/]+)\/permissoes$/);
  if (ids) return permsO3[ids[1]] || [];
  if (u.endsWith("/api/v1/permissoes")) return catalogoO3;
  if (u.endsWith("/equipe")) return equipeO3;
  if (u.endsWith("/perfis-acesso")) return perfisO3;
  if (u.endsWith("/roles")) return [{ id: "r", nome: "DENTISTA" }];
  return [];
};
const montarO3 = async () => {
  fetch.mockImplementation(async (url) => ({
    ok: true,
    json: async () => respostaO3(url),
  }));
  const r = montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  // sinal positivo: as funções dos perfis chegaram (a ordem de hierarquia depende delas)
  await waitFor(() =>
    expect(screen.getByTestId("trilho-perfis")).toHaveTextContent("3 de 4"),
  );
  return r;
};
// cabeçalhos de coluna que ordenam (os três do cabeçalho da lista)
const colunasOrdenaveis = () =>
  within(screen.getByTestId("cabecalho-lista"))
    .getAllByRole("columnheader")
    .filter((h) => within(h).queryByTestId("ordenar-coluna"));
const nomesDasLinhas = () =>
  screen
    .getAllByRole("button", { name: /^Abrir ficha de / })
    .map((b) => b.getAttribute("aria-label").replace("Abrir ficha de ", ""));

it("Precisam de você: conta só ativa sem perfil, clicar filtra e não há aviso de convite", async () => {
  await montarO3();
  const card = within(screen.getByTestId("kpis")).getByRole("button", {
    name: /PRECISAM DE VOCÊ/,
  });
  expect(within(card).getByTestId("kpi-valor")).toHaveTextContent("1"); // Carla; Davi é inativo
  expect(
    screen.queryByRole("button", { name: /convites pendentes/i }),
  ).not.toBeInTheDocument();
  expect(screen.getByTestId("kpis")).toHaveAttribute(
    "aria-label",
    "Filtros rápidos de status",
  );
  fireEvent.click(card);
  expect(card).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("button", { name: "Abrir ficha de Carla Souza" }),
  ).toBeInTheDocument();
  expect(nomesDasLinhas()).toEqual(["Carla Souza"]);
  expect(mocks.toast.info).not.toHaveBeenCalled();
});

it("Folha de filtros: nasce no body, a lista muda com ela aberta e a primeira opção é perfil em uso", async () => {
  const { container } = await montarO3();
  expect(nomesDasLinhas()).toHaveLength(5);
  fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
  const folha = screen.getByRole("dialog", { name: "Filtrar pessoas" });
  expect(container.contains(folha)).toBe(false);
  expect(folha.parentElement.parentElement).toBe(document.body);
  fireEvent.click(within(folha).getByRole("checkbox", { name: "Ativos" }));
  expect(
    screen.getByRole("dialog", { name: "Filtrar pessoas" }),
  ).toBeInTheDocument(); // continua aberta
  expect(nomesDasLinhas()).toHaveLength(4); // Davi (desativado) saiu
  const secao = within(folha).getByRole("region", { name: "Perfil de acesso" });
  const nomes = within(secao)
    .getAllByRole("checkbox")
    .map((c) => c.getAttribute("aria-label"));
  expect(nomes[0]).toBe("Dono"); // em uso (Ana)
  expect(nomes.indexOf("Gerente")).toBeGreaterThan(nomes.indexOf("Auxiliar")); // ninguém usa: depois dos em uso
  expect(within(folha).getByText("3 de 4 funções")).toBeInTheDocument();
  expect(
    within(folha).getByRole("button", { name: "Ver 4 pessoas" }),
  ).toBeInTheDocument();
});

it("Folha de filtros: Esc fecha e devolve o foco ao botão Filtros; Tab fica preso dentro", async () => {
  await montarO3();
  const botao = screen.getByRole("button", { name: "Filtros" });
  fireEvent.click(botao);
  const folha = screen.getByRole("dialog", { name: "Filtrar pessoas" });
  const ultimo = within(folha).getByRole("button", {
    name: /^Ver \d+ pessoas$/,
  });
  ultimo.focus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(folha.contains(document.activeElement)).toBe(true);
  expect(document.activeElement).not.toBe(ultimo); // voltou ao primeiro
  fireEvent.keyDown(document, { key: "Escape" });
  expect(
    screen.queryByRole("dialog", { name: "Filtrar pessoas" }),
  ).not.toBeInTheDocument();
  expect(document.activeElement).toBe(botao);
});

it("Ordem: padrão Hierarquia, cabeçalho com aria-sort e Nome (A–Z) reordena", async () => {
  await montarO3();
  expect(
    screen.getByRole("button", { name: "Opções de ordenação" }),
  ).toHaveTextContent("Hierarquia");
  const cab = colunasOrdenaveis();
  expect(cab.map((b) => b.textContent.replace(/[↑↓]/g, ""))).toEqual([
    "Pessoa e cargo",
    "Perfil de acesso",
    "Atendimentos",
  ]);
  expect(cab.map((b) => b.getAttribute("aria-sort"))).toEqual([
    "none",
    "descending",
    "none",
  ]);
  expect(
    screen
      .getAllByTestId("ordenar-coluna")
      .filter((b) => b.hasAttribute("aria-sort")),
  ).toHaveLength(0); // aria-sort só no columnheader
  // Dono, Recepção, Auxiliar; sem perfil por último, pelo nome
  expect(nomesDasLinhas()).toEqual([
    "Ana Dono",
    "Bia Recepção",
    "Eduardo Auxiliar",
    "Carla Souza",
    "Davi Lima",
  ]);
  fireEvent.click(screen.getByRole("button", { name: "Opções de ordenação" }));
  fireEvent.click(screen.getByRole("menuitem", { name: /Nome \(A–Z\)/ }));
  expect(nomesDasLinhas()).toEqual([
    "Ana Dono",
    "Bia Recepção",
    "Carla Souza",
    "Davi Lima",
    "Eduardo Auxiliar",
  ]);
  expect(cab[0]).toHaveAttribute("aria-sort", "ascending");
  expect(cab[1]).toHaveAttribute("aria-sort", "none");
  fireEvent.click(within(cab[0]).getByTestId("ordenar-coluna"));
  expect(nomesDasLinhas()).toEqual([
    "Eduardo Auxiliar",
    "Davi Lima",
    "Carla Souza",
    "Bia Recepção",
    "Ana Dono",
  ]);
});

it("Atribuir perfil: só a pessoa ativa sem perfil tem o botão; a janela mostra o que muda e grava pelo salvar existente", async () => {
  await montarO3();
  const linha = (nome) =>
    screen.getByRole("button", { name: `Abrir ficha de ${nome}` });
  expect(linha("Carla Souza")).toHaveAttribute(
    "data-testid",
    "linha-sem-perfil",
  );
  expect(linha("Bia Recepção")).toHaveAttribute("data-testid", "linha-pessoa");
  const botaoCarla = within(
    within(linha("Carla Souza")).getByTestId("coluna-perfil"),
  ).getByRole("button", { name: "Atribuir perfil" });
  expect(
    within(linha("Bia Recepção")).queryByRole("button", {
      name: "Atribuir perfil",
    }),
  ).not.toBeInTheDocument();
  expect(
    within(linha("Davi Lima")).queryByRole("button", {
      name: "Atribuir perfil",
    }),
  ).not.toBeInTheDocument(); // desativado
  fireEvent.click(botaoCarla);
  const janela = screen.getByRole("dialog", {
    name: /Atribuir perfil a Carla/,
  });
  expect(
    screen.queryByRole("heading", { name: "Carla Souza" }),
  ).not.toBeInTheDocument(); // não abriu a ficha
  fireEvent.click(within(janela).getByRole("radio", { name: /Gerente/ }));
  expect(within(janela).getByText("Passa a poder (3)")).toBeInTheDocument(); // f1, f2, f3
  expect(within(janela).getByText("O menu de Carla")).toBeInTheDocument();
  fireEvent.click(
    within(janela).getByRole("button", { name: "Atribuir perfil" }),
  );
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledWith(
      "carla",
      expect.objectContaining({ perfilAcessoId: "ger" }),
    ),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: /Atribuir perfil a Carla/ }),
    ).not.toBeInTheDocument(),
  );
  expect(mocks.toast.success).toHaveBeenCalledWith("Acesso atualizado.");
  // Lacuna b: o corpo não leva os interruptores do Dono (undefined some no JSON).
  const corpo = JSON.parse(JSON.stringify(mocks.update.mock.calls[0][1]));
  expect(corpo.perfilAcessoId).toBe("ger");
  expect(corpo).not.toHaveProperty("apareceNaAgenda");
  expect(corpo).not.toHaveProperty("agendaMultiVer");
});

it("Atribuir perfil: sem permissão de gerenciar, a linha marcada não tem o botão", async () => {
  mocks.access = { ...mocks.access, canManageUsers: false };
  await montarO3();
  const carla = screen.getByRole("button", {
    name: "Abrir ficha de Carla Souza",
  });
  expect(carla).toHaveAttribute("data-testid", "linha-sem-perfil");
  expect(
    within(carla).queryByRole("button", { name: "Atribuir perfil" }),
  ).not.toBeInTheDocument();
});

it("Entrada animada só nos blocos de conteúdo, nunca no contêiner da área", async () => {
  await montarO3();
  expect(screen.getByTestId("equipe-raiz")).not.toHaveClass(
    "animate-agenda-rise",
  );
  expect(screen.getByTestId("kpis")).not.toHaveClass("animate-agenda-rise");
  expect(screen.getAllByTestId("kpi")[0].className).toMatch(
    /animate-agenda-rise/,
  );
  expect(
    screen.getByRole("button", { name: "Abrir ficha de Ana Dono" }).className,
  ).toMatch(/animate-agenda-rise/);
});

it("Entrada animada: trilho e barra de chips entram com delay-150, o item do trilho não, e ambas desligam em 1800 ms", async () => {
  vi.useFakeTimers(); // relógio falso desde a montagem; sem waitFor (ele não avança o relógio falso)
  try {
    fetch.mockImplementation(async (url) => ({
      ok: true,
      json: async () => respostaO3(url),
    }));
    montar();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    }); // só deixa as respostas chegarem, bem abaixo de 1800
    const alvos = () => [
      screen.getByTestId("trilho-perfis"),
      screen.getByTestId("barra-chips-perfis"),
    ];
    for (const el of alvos()) {
      expect(el).not.toBeNull(); // sinal positivo
      expect(el).toHaveClass("animate-agenda-rise", "agenda-delay-150");
    }
    const rit = within(screen.getByTestId("trilho-perfis")).getAllByTestId(
      "item-trilho-perfil",
    )[0];
    expect(rit).not.toBeNull();
    expect(rit.className).not.toMatch(/animate-agenda-rise/);
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    for (const el of alvos()) expect(el).not.toHaveClass("animate-agenda-rise");
  } finally {
    vi.useRealTimers();
  }
});

it("perfil escolhido que não está fixado aparece na barra", async () => {
  const chave = "procedi_pinned_profiles_undefined";
  localStorage.setItem(chave, JSON.stringify(["clin"]));
  mockSetePerfis();
  montar();
  await waitFor(() =>
    expect(nomesBarra()).toEqual(["Toda a equipe", "Profissional Clínico"]),
  );
  fireEvent.click(screen.getByRole("button", { name: "Todos os perfis (7)" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Ver ficha de Administrador" }),
  );
  expect(nomesBarra()).toEqual([
    "Toda a equipe",
    "Profissional Clínico",
    "Administrador",
  ]);
  localStorage.removeItem(chave);
});

it("Esc fecha a janela 'Todos os perfis de acesso' e o foco volta ao botão que abriu", async () => {
  mockSetePerfis();
  montar();
  const abrir = await screen.findByRole("button", {
    name: "Todos os perfis (7)",
  });
  abrir.focus();
  fireEvent.click(abrir);
  await waitFor(() =>
    expect(
      screen.getByLabelText("Buscar perfil na lista completa"),
    ).toHaveFocus(),
  );
  fireEvent.keyDown(document, { key: "Escape" });
  expect(
    screen.queryByRole("dialog", { name: "Todos os perfis de acesso" }),
  ).not.toBeInTheDocument();
  expect(abrir).toHaveFocus();
});

it("janela 'Todos os perfis de acesso': Tab e Shift+Tab não saem da janela", async () => {
  mockSetePerfis();
  montar();
  fireEvent.click(
    await screen.findByRole("button", { name: "Todos os perfis (7)" }),
  );
  const janela = screen.getByRole("dialog", {
    name: "Todos os perfis de acesso",
  });
  const itens = [
    ...janela.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ),
  ];
  expect(itens.length).toBeGreaterThan(2);
  itens[itens.length - 1].focus();
  fireEvent.keyDown(document, { key: "Tab" });
  expect(document.activeElement).toBe(itens[0]);
  fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(itens[itens.length - 1]);
  expect(janela.contains(document.activeElement)).toBe(true);
});

it("barra de perfis: cada etiqueta e o botão 'Todos os perfis' têm 40 px de altura e 44 px no toque", async () => {
  // Tailwind gera a variante toque: depois da regra base, então a classe do toque vence no celular.
  mockSetePerfis();
  montar();
  await screen.findByRole("button", { name: "Todos os perfis (7)" });
  await waitFor(() =>
    expect(screen.getAllByTestId("chip-perfil").length).toBeGreaterThan(1),
  );
  const alvos = [
    ...screen.getAllByTestId("chip-perfil"),
    screen.getByRole("button", { name: "Todos os perfis (7)" }),
  ];
  for (const b of alvos) {
    expect(b, b.textContent).toHaveClass("min-h-10", "toque:min-h-[44px]");
  }
});

it("Ordem: 'Perfil de acesso (A–Z)' do menu marca a coluna Perfil de acesso como ascending e Hierarquia como descending", async () => {
  await montarO3();
  const colunas = colunasOrdenaveis;
  expect(colunas()[1]).toHaveAttribute("aria-sort", "descending"); // Hierarquia
  fireEvent.click(screen.getByRole("button", { name: "Opções de ordenação" }));
  fireEvent.click(
    screen.getByRole("menuitem", { name: /Perfil de acesso \(A–Z\)/ }),
  );
  expect(colunas().map((h) => h.getAttribute("aria-sort"))).toEqual([
    "none",
    "ascending",
    "none",
  ]);
  expect(within(colunas()[1]).getByTestId("seta-ordem")).toHaveTextContent("↑");
  // A–Z pelo nome do perfil: sem perfil (vazio) primeiro, pelo nome; depois Auxiliar
  expect(nomesDasLinhas().slice(0, 3)).toEqual([
    "Carla Souza",
    "Davi Lima",
    "Eduardo Auxiliar",
  ]);
});

it("Item 3 (onda 1): os rotulos dos cartoes existem (5), quebram linha e nenhum corta com reticencias", async () => {
  montar();
  await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" });
  const rotulos = screen.getAllByTestId("kpi-rotulo");
  expect(rotulos).toHaveLength(5); // sinal positivo
  rotulos.forEach((r) => {
    for (const corta of [
      "truncate",
      "text-ellipsis",
      "whitespace-nowrap",
      "overflow-hidden",
    ]) {
      expect(r, r.textContent).not.toHaveClass(corta);
    }
  });
});
