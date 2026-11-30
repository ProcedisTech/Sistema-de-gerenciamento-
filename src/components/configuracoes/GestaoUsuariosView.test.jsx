// Tela de Gestão de Equipe vista de fora: lista, filtros, barra de perfis, ficha e janelas.
// Rede, contexto e filhos pesados (convite, editor de perfis, auditoria, ficha) são falsos.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { waitFor, within } from "@testing-library/react";
import {
  montarComRoteador,
  ultimoRoteador,
} from "../../test/rotas/montarComRoteador.jsx";

const ctl = vi.hoisted(() => ({
  papel: {},
  logado: "owner",
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  recarregarOrg: vi.fn(),
  agendaDoPeriodo: vi.fn(),
  gravarPessoa: vi.fn(),
  lerPerfilPessoal: vi.fn(),
}));

vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()),
  usePapel: () => ctl.papel,
}));
const orgFalsa = () => ({
  orgId: "clinica-1",
  roleUserId: ctl.logado,
  recarregarContextoOrg: ctl.recarregarOrg,
});
vi.mock("../../contexts/OrgContext", async (importOriginal) => ({
  ...(await importOriginal()),
  useOrg: () => orgFalsa(),
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => ctl.toast }));
const RELOGIO = { hojeIso: "2026-10-04", fuso: "America/Sao_Paulo" };
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  return { useAgoraDaClinica: () => RELOGIO };
});
vi.mock("../../services/api", async (importOriginal) => ({
  ...(await importOriginal()),
  authHeadersForFetch: () => Promise.resolve({}),
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  agendasApi: { byRange: (...a) => ctl.agendaDoPeriodo(...a) },
  equipeApi: { update: (...a) => ctl.gravarPessoa(...a) },
  perfilApi: { buscar: (...a) => ctl.lerPerfilPessoal(...a) },
}));
const ConviteFalso = ({ onClose: fechar }) => (
  <aside aria-label="Convidar pessoa" role="dialog">
    <button onClick={fechar} type="button">
      Fechar convite
    </button>
  </aside>
);
vi.mock("./InviteModal", () => ({ InviteModal: (p) => ConviteFalso(p) }));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria: clínica</div>,
}));
const EditorFalso = (props) => (
  <article>
    <p>Editor de perfis: {props.criarNovoNonce}</p>
    <button onClick={() => props.onBack()} type="button">
      Voltar à equipe
    </button>
  </article>
);
vi.mock("./GestaoPerfisTab", () => ({
  GestaoPerfisTab: (props) => EditorFalso(props),
}));
vi.mock("./EquipePessoaView", async () => {
  const { useState } = await import("react");
  return {
    default: function FichaFalsa(props) {
      const [aberto, setAberto] = useState(null);
      const { pessoa, permissoes, permissoesPerfil } = props;
      const ROTULO_CADASTRO = "Cadastro pessoal";
      const salvarCadastro = () =>
        props.onPerfilAtualizado({
          nomeCompleto: "Nome atualizado",
          fotoUrl: "foto-nova.png",
        });
      const textos = {
        historico: `Auditoria: ${pessoa.id}`,
        acesso: `${permissoesPerfil.length} de ${permissoes.length} funções habilitadas`,
      };
      return (
        <section>
          <h2>{pessoa.nomeCompleto ?? ""}</h2>
          <button type="button" onClick={() => props.onBack()}>
            Voltar da pessoa
          </button>
          {props.isSelf && (
            <input
              type="button"
              value={ROTULO_CADASTRO}
              onClick={salvarCadastro}
            />
          )}
          {props.canSeeConfigAuditoria && (
            <button type="button" onClick={() => setAberto("historico")}>
              Histórico
            </button>
          )}
          <button type="button" onClick={() => setAberto("acesso")}>
            Acesso
          </button>
          {props.canManageUsers && <button type="button">Editar pessoa</button>}
          {props.canDeleteUsers && props.perfil?.codigo !== "DONO" && (
            <button type="button">Desativar acesso</button>
          )}
          {aberto && <p>{textos[aberto]}</p>}
        </section>
      );
    },
  };
});

import { GestaoUsuariosView } from "./GestaoUsuariosView";

// ---------- dados ----------
const FLAGS = [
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
];
const CHAVE_FIXADOS = "procedi_pinned_profiles_clinica-1";

const PADRAO_PESSOA = { ativo: true, apareceNaAgenda: false };
const montarPessoa = (id, nomeCompleto, extras = {}) => ({
  id,
  usuarioId: `u-${id}`,
  nomeCompleto,
  ...PADRAO_PESSOA,
  ...extras,
});
const ATENDE_NA_AGENDA = { apareceNaAgenda: true };
const cargoDentista = { roleId: "r-den", roleName: "DENTISTA" };
const dono = montarPessoa("owner", "Ana Dono", {
  ...cargoDentista,
  email: "ana@clinica.test",
  perfilAcessoId: "dono",
  perfilAcessoCodigo: "DONO",
});
const clinico = montarPessoa("member", "Bruno Silva", {
  ...cargoDentista,
  email: "bruno@clinica.test",
  telefone: "11999990000",
  ...ATENDE_NA_AGENDA,
  perfilAcessoId: "clin",
  perfilAcessoCodigo: "PROFISSIONAL_CLINICO",
});
const cenarioDupla = {
  equipe: [dono, clinico],
  perfis: [
    { id: "dono", nome: "Dono", codigo: "DONO" },
    { id: "clin", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
  ],
};
const catalogoTres = [
  ["ag-ap", "AGENDA_APARECER", "Aparecer na agenda", "AGENDA"],
  ["ag-mv", "AGENDA_MULTI_VER", "Ver múltiplas agendas", "AGENDA"],
  ["pa-ver", "PACIENTE_VER", "Ver pacientes", "PACIENTES"],
].map(([permissaoId, codigo, nome, moduloCodigo]) => ({
  permissaoId,
  codigo,
  nome,
  moduloCodigo,
}));

// Sete perfis com 6..1 funções marcadas.
const cenarioSete = (() => {
  const perfis = [
    ["dono", "Dono", 6],
    ["sec3", "Secretaria-3", 1],
    ["clin", "Profissional Clínico", 3],
    ["sec1", "Secretaria-1", 2],
    ["adm", "Administrador", 5],
    ["socio", "Sócio / Investidor", 4],
    ["sec2", "Secretaria-2", 2],
  ];
  return {
    perfis: perfis.map(([id, nome]) => ({
      id,
      nome,
      ...(id === "dono" ? { codigo: "DONO" } : {}),
    })),
    catalogo: [1, 2, 3, 4, 5, 6].map((n) => ({
      permissaoId: `p${n}`,
      codigo: `PERM_${n}`,
      modulo: "PACIENTES",
      nome: `Função ${n}`,
    })),
    funcoes: Object.fromEntries(
      perfis.map(([id, , qtd]) => [
        id,
        Array.from({ length: qtd }, (_, i) => `p${i + 1}`),
      ]),
    ),
    ordem: [
      "Dono",
      "Administrador",
      "Sócio / Investidor",
      "Profissional Clínico",
      "Secretaria-1",
      "Secretaria-2",
      "Secretaria-3",
    ],
  };
})();

// Cinco pessoas e quatro perfis (catálogo de 5; AGENDA_APARECER não conta).
const cenarioCinco = (() => {
  const cargo = (roleName) => ({ roleId: "r", roleName });
  const catalogo = [
    ["f1", "PACIENTE_VER", "Ver pacientes", "PACIENTES"],
    ["f2", "AGENDA_VER", "Ver agenda", "AGENDA"],
    ["f3", "PRONTUARIO_VER", "Ver prontuário", "PRONTUARIO"],
    ["f4", "USUARIO_VER", "Ver usuários", "ACESSO"],
    ["f5", "AGENDA_APARECER", "Aparecer na agenda", "AGENDA"],
  ].map(([permissaoId, codigo, nome, moduloCodigo]) => ({
    permissaoId,
    codigo,
    nome,
    moduloCodigo,
  }));
  return {
    catalogo,
    perfis: [
      { id: "dono", nome: "Dono", codigo: "DONO" },
      { id: "ger", nome: "Gerente" },
      { id: "rec", nome: "Recepção" },
      { id: "aux", nome: "Auxiliar" },
    ],
    funcoes: {
      dono: ["f1", "f2", "f3", "f4"],
      ger: ["f1", "f2", "f3"],
      rec: ["f1", "f2"],
      aux: ["f1"],
    },
    equipe: [
      montarPessoa("owner", "Ana Dono", {
        ...cargo("DENTISTA"),
        perfilAcessoId: "dono",
        perfilAcessoCodigo: "DONO",
      }),
      montarPessoa("bia", "Bia Recepção", {
        ...cargo("SECRETARIA"),
        perfilAcessoId: "rec",
      }),
      montarPessoa("carla", "Carla Souza", cargo("SECRETARIA")),
      montarPessoa("davi", "Davi Lima", {
        ...cargo("SECRETARIA"),
        ativo: false,
      }),
      montarPessoa("edu", "Eduardo Auxiliar", {
        ...cargo("AUXILIAR"),
        perfilAcessoId: "aux",
      }),
    ],
  };
})();

// Liga o fetch falso: cada endereço devolve o que o cenário tem; o resto vem vazio.
function ligarRede({
  equipe = cenarioDupla.equipe,
  perfis = cenarioDupla.perfis,
  catalogo = [],
  funcoes = {},
  perfisSemFuncoes = [],
} = {}) {
  fetch.mockImplementation(async (url) => {
    const u = String(url);
    const doPerfil = u.match(/\/perfis-acesso\/([^/]+)\/permissoes$/);
    if (doPerfil) {
      return perfisSemFuncoes.includes(doPerfil[1])
        ? { ok: false, json: async () => ({}) }
        : { ok: true, json: async () => funcoes[doPerfil[1]] ?? [] };
    }
    const rotas = [
      ["/api/v1/permissoes", catalogo],
      ["/api/v1/equipe", equipe],
      ["/api/v1/perfis-acesso", perfis],
      ["/api/v1/dimensoes/roles", [{ id: "r-den", nome: "DENTISTA" }]],
    ];
    const achada = rotas.find(([fim]) => u.endsWith(fim));
    return { ok: true, json: async () => (achada ? achada[1] : []) };
  });
}
const redeSete = () =>
  ligarRede({
    equipe: [],
    perfis: cenarioSete.perfis,
    catalogo: cenarioSete.catalogo,
    funcoes: cenarioSete.funcoes,
  });
const redeCinco = () =>
  ligarRede({
    equipe: cenarioCinco.equipe,
    perfis: cenarioCinco.perfis,
    catalogo: cenarioCinco.catalogo,
    funcoes: cenarioCinco.funcoes,
  });
const redeAgendaDono = (extra = {}) =>
  ligarRede({ catalogo: catalogoTres, funcoes: { dono: [] }, ...extra });

const compromissoDe = (id, quem, dia) => ({
  id,
  profissionalRoleUserId: quem,
  dataAgendamento: dia,
  horaInicio: "09:30",
  statusCodigo: "AGENDADO",
});

// ---------- ajudantes de tela ----------
const abrir = (props, caminho = "/equipe") =>
  montarComRoteador(<GestaoUsuariosView {...props} />, { caminho });
const botao = (nome, raiz = screen) => raiz.getByRole("button", { name: nome });
const apareceNaAgenda = (ligado) => ({
  usuarioId: "u-owner",
  roleId: "r-den",
  apareceNaAgenda: ligado,
});
const esperarGravacaoDoDono = (corpo) =>
  waitFor(() =>
    expect(ctl.gravarPessoa).toHaveBeenLastCalledWith("owner", corpo),
  );
const tituloDa = (nome) => screen.findByRole("heading", { name: nome });
const vazioNaLista = () => screen.getByText("Nenhuma pessoa encontrada");
const linhaDe = (nome) => botao(`Abrir ficha de ${nome}`);
const esperarLista = () =>
  screen.findAllByRole("button", { name: /^Abrir ficha de/ });
const pessoasNaLista = () =>
  screen
    .getAllByRole("button", { name: /^Abrir ficha de / })
    .map((b) => b.getAttribute("aria-label").slice("Abrir ficha de ".length));
const nomesNoTrilho = () =>
  within(screen.getByTestId("chips-perfis"))
    .getAllByTestId("nome-chip")
    .map((n) => n.textContent);
const janelaPerfis = () =>
  screen.getByRole("dialog", { name: "Todos os perfis de acesso" });
const folhaFiltros = () =>
  screen.getByRole("dialog", { name: "Filtrar pessoas" });
const cabecalhosOrdenaveis = () =>
  within(screen.getByTestId("cabecalho-lista"))
    .getAllByRole("columnheader")
    .filter((h) => within(h).queryByTestId("ordenar-coluna"));
const escolherPerfilNoTrilho = (rotulo) =>
  fireEvent.click(
    within(screen.getByTestId("trilho-perfis")).getAllByRole("button", {
      name: new RegExp(`^${rotulo}`),
    })[0],
  );
const abrirOpcoesDaAgendaDoDono = async () => {
  await screen.findAllByRole("button", { name: /^Dono/ });
  escolherPerfilNoTrilho("Dono");
  fireEvent.click(
    await screen.findByRole("button", { name: /Mais configurações/ }),
  );
};
const interruptor = (nome) => screen.getByRole("switch", { name: nome });
const abrirCinco = async () => {
  redeCinco();
  const montada = abrir();
  await esperarLista();
  await waitFor(() =>
    expect(screen.getByTestId("trilho-perfis")).toHaveTextContent("3 de 4"),
  );
  return montada;
};
const abrirSete = async () => {
  redeSete();
  const montada = abrir();
  await waitFor(() => expect(nomesNoTrilho()).toContain("Secretaria-3"));
  return montada;
};

beforeEach(() => {
  window.localStorage.clear();
  ctl.papel = Object.fromEntries(FLAGS.map((f) => [f, true]));
  ctl.logado = "owner";
  Object.values(ctl.toast).forEach((f) => f.mockReset());
  ctl.recarregarOrg.mockReset();
  ctl.gravarPessoa.mockReset().mockResolvedValue({});
  ctl.lerPerfilPessoal.mockReset();
  ctl.agendaDoPeriodo
    .mockReset()
    .mockResolvedValue([compromissoDe("ag-1", "member", RELOGIO.hojeIso)]);
  vi.stubGlobal("fetch", vi.fn());
  ligarRede();
});
afterEach(function desmontar() {
  [vi.useRealTimers, vi.unstubAllGlobals, cleanup].forEach((f) => f());
});

describe("lista: busca, cartões e filtros", () => {
  it("a busca olha o e-mail e os cartões Atendem/Precisam de você filtram sem avisar", async () => {
    abrir();
    await esperarLista();
    const atendem = screen.getByRole("button", { name: /ATENDEM NA AGENDA/ });
    fireEvent.click(atendem);
    expect(atendem).toHaveAttribute("aria-pressed", "true");
    expect(pessoasNaLista()).toEqual(["Bruno Silva"]);

    const busca = screen.getByLabelText("Buscar pessoa");
    fireEvent.change(busca, { target: { value: "bruno@clinica" } });
    expect(pessoasNaLista()).toEqual(["Bruno Silva"]);
    fireEvent.change(busca, { target: { value: "zzz-ninguem" } });
    expect(vazioNaLista()).toBeVisible();
    fireEvent.change(busca, { target: { value: "" } });

    const precisam = screen.getByRole("button", { name: /PRECISAM DE VOCÊ/ });
    expect(precisam).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(precisam);
    expect(precisam).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/Status: Sem perfil/)).toBeInTheDocument();
    expect(vazioNaLista()).toBeVisible();
    expect(ctl.toast.info).not.toHaveBeenCalled();
  });

  it("o cabeçalho é enxuto: botões nos seus lugares e cinco cartões com rótulo, selo e valor", async () => {
    abrir();
    await esperarLista();
    const titulosAntigos = screen.queryAllByRole("heading", {
      name: /Histórico \/ Auditoria|Gestão de Equipe/,
    });
    expect(titulosAntigos).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Histórico/ })).toBeNull();
    const barra = within(screen.getByTestId("barra-ferramentas"));
    const trilhoDePerfis = within(screen.getByTestId("trilho-perfis"));
    expect(botao("Convidar pessoa", barra)).toBeVisible();
    expect(botao("Criar perfil de acesso", trilhoDePerfis)).toBeVisible();

    const cartoes = within(screen.getByTestId("kpis")).getAllByTestId("kpi");
    expect(cartoes).toHaveLength(5);
    for (const c of cartoes) {
      const rotulo = within(c).getByTestId("kpi-rotulo").textContent;
      const valor = within(c).getByTestId("kpi-valor").textContent;
      within(c).getByTestId("kpi-selo");
      expect(c.textContent).toBe(rotulo + valor);
    }
    fireEvent.click(cartoes[0]);
    expect(cartoes[0]).toHaveAttribute("aria-pressed", "true");
    const trilho = screen.getByTestId("trilho-perfis");
    expect(trilho.querySelector("hr")).toBeNull();
    expect(within(trilho).queryByRole("separator")).toBeNull();
  });

  it("os rótulos dos cinco cartões quebram linha em vez de cortar com reticências", async () => {
    abrir();
    await esperarLista();
    const rotulos = screen.getAllByTestId("kpi-rotulo");
    expect(rotulos).toHaveLength(5);
    for (const r of rotulos) {
      for (const classe of [
        "truncate",
        "text-ellipsis",
        "whitespace-nowrap",
        "overflow-hidden",
      ]) {
        expect(r, r.textContent).not.toHaveClass(classe);
      }
    }
  });

  it("os cartões do topo ligam e desligam o filtro rápido e o botão antigo não existe mais", async () => {
    const { container } = abrir();
    await esperarLista();
    const grupo = screen.getByLabelText("Filtros rápidos de status");
    expect(container.querySelector(".quick-chip")).toBeNull();
    const ativos = botao(/^ATIVOS/, within(grupo));
    expect(ativos).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(ativos);
    expect(ativos).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(ativos);
    expect(ativos).toHaveAttribute("aria-pressed", "false");
  });

  it("cartões acumulam filtros; a pílula remove um e 'Limpar todos' remove o resto", async () => {
    abrir();
    await esperarLista();
    const grupo = within(screen.getByLabelText("Filtros rápidos de status"));
    const ativos = botao(/^ATIVOS/, grupo);
    const atendem = botao(/ATENDEM NA AGENDA/, grupo);
    fireEvent.click(ativos);
    fireEvent.click(atendem);
    expect(
      [ativos, atendem].map((c) => c.getAttribute("aria-pressed")),
    ).toEqual(["true", "true"]);
    fireEvent.click(botao("Remover filtro de ativos"));
    expect(ativos).toHaveAttribute("aria-pressed", "false");
    expect(atendem).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(botao("Limpar todos"));
    expect(atendem).toHaveAttribute("aria-pressed", "false");
  });

  it("a folha 'Filtrar pessoas' abre fora da tela, soma filtros no contador e deixa pílulas na barra", async () => {
    const { container } = abrir();
    await esperarLista();
    expect(
      screen.queryByRole("dialog", { name: "Filtrar pessoas" }),
    ).toBeNull();
    fireEvent.click(botao("Filtros"));
    const folha = folhaFiltros();
    expect(container.contains(folha)).toBe(false);
    expect(botao("Ver 2 pessoas")).toBeInTheDocument();

    fireEvent.click(within(folha).getByLabelText("Ativos"));
    expect(screen.getByTestId("contador-filtros")).toHaveTextContent("1");
    fireEvent.click(within(folha).getByLabelText("Não atendem"));
    expect(botao("Ver 1 pessoa")).toBeInTheDocument();
    expect(screen.getByTestId("contador-filtros")).toHaveTextContent("2");

    fireEvent.click(botao("Fechar filtros"));
    expect(
      screen.queryByRole("dialog", { name: "Filtrar pessoas" }),
    ).toBeNull();
    expect(screen.getByText("Status: Ativos")).toBeInTheDocument();
    expect(screen.getByText("Agenda: Não atendem")).toBeInTheDocument();
    fireEvent.click(botao("Remover filtro de ativos"));
    expect(screen.queryByText("Status: Ativos")).toBeNull();
    expect(screen.getByText("Agenda: Não atendem")).toBeInTheDocument();
    fireEvent.click(botao("Limpar todos os filtros"));
    expect(screen.queryByRole("group", { name: "Filtros ativos" })).toBeNull();
  });

  it("o menu de ordenação lista cinco opções; cada escolha troca o rótulo e fecha o menu", async () => {
    abrir();
    const gatilho = await screen.findByRole("button", {
      name: "Opções de ordenação",
    });
    expect(gatilho).toHaveTextContent("Hierarquia");
    fireEvent.click(gatilho);
    const menu = screen.getByRole("menu", { name: "Menu de ordenação" });
    const itens = within(menu)
      .getAllByRole("menuitem")
      .map((i) => i.textContent);
    expect(itens).toHaveLength(5);
    [
      "Hierarquia",
      "Nome (A–Z)",
      "Nome (Z–A)",
      "Perfil de acesso",
      "Mais atendimentos",
    ].forEach((rotulo, i) => expect(itens[i]).toContain(rotulo));
    fireEvent.click(
      within(menu).getByRole("menuitem", { name: /Nome \(Z–A\)/ }),
    );
    expect(gatilho).toHaveTextContent("Nome (Z–A)");
    expect(
      screen.queryByRole("menu", { name: "Menu de ordenação" }),
    ).toBeNull();

    for (const rotulo of ["Nome (A–Z)", "Mais atendimentos"]) {
      fireEvent.click(gatilho);
      fireEvent.click(
        screen.getByRole("menuitem", {
          name: new RegExp(rotulo.replace(/[()]/g, "\\$&")),
        }),
      );
      expect(gatilho).toHaveTextContent(rotulo);
    }
  });
});

describe("lista: abrir a ficha", () => {
  it("clicar na linha abre a ficha e leva o endereço para /equipe/<id>", async () => {
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir ficha de Bruno Silva" }),
    );
    expect(await tituloDa("Bruno Silva")).toBeVisible();
    expect(ultimoRoteador().state.location.pathname).toBe("/equipe/member");
  });

  it("clicar na coluna do perfil também abre a ficha", async () => {
    abrir();
    const linha = await screen.findByRole("button", {
      name: "Abrir ficha de Bruno Silva",
    });
    fireEvent.click(within(linha).getByTestId("coluna-perfil"));
    expect(await tituloDa("Bruno Silva")).toBeVisible();
  });

  it("a tecla Enter na linha abre a ficha", async () => {
    abrir();
    const linha = await screen.findByRole("button", {
      name: "Abrir ficha de Bruno Silva",
    });
    fireEvent.keyDown(linha, { key: "Enter" });
    expect(await tituloDa("Bruno Silva")).toBeVisible();
  });

  it("o link de WhatsApp não abre a ficha", async () => {
    abrir();
    const link = await screen.findByRole("link", {
      name: "Conversar com Bruno Silva no WhatsApp",
    });
    link.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(link);
    expect(screen.queryByRole("heading", { name: "Bruno Silva" })).toBeNull();
    expect(linhaDe("Bruno Silva")).toBeInTheDocument();
  });

  it("a ficha do Dono não oferece desativar e o histórico mostra a auditoria dele", async () => {
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" }),
    );
    expect(
      screen.getByRole("heading", { name: "Ana Dono" }),
    ).toBeInTheDocument();
    const desativar = screen.queryAllByRole("button", {
      name: "Desativar acesso",
    });
    expect(desativar).toHaveLength(0);
    fireEvent.click(botao("Histórico"));
    const trilha = screen.getByText("Auditoria: owner");
    expect(trilha).toBeVisible();
  });

  it("a aba Acesso da ficha do Dono conta as funções do perfil sobre o catálogo", async () => {
    redeAgendaDono();
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir ficha de Ana Dono" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Acesso" }));
    expect(screen.getByText("1 de 3 funções habilitadas")).toBeInTheDocument();
  });

  it("o endereço do próprio perfil mostra o cadastro pessoal e a atualização chega à lista", async () => {
    const aoAtualizar = vi.fn();
    abrir({ onPerfilAtualizado: aoAtualizar }, "/equipe/owner");
    fireEvent.click(
      await screen.findByRole("button", { name: "Cadastro pessoal" }),
    );
    expect(aoAtualizar).toHaveBeenCalledWith({
      nomeCompleto: "Nome atualizado",
      fotoUrl: "foto-nova.png",
    });
    expect(await tituloDa("Nome atualizado")).toBeVisible();
    fireEvent.click(botao("Voltar da pessoa"));
    expect(ultimoRoteador().state.location.pathname).toBe("/equipe");
    const avatar = await screen.findByRole("button", {
      name: "Ver Nome atualizado",
    });
    expect(avatar).toBeVisible();
  });

  it("a ficha de outra pessoa não traz o cadastro pessoal", async () => {
    abrir({}, "/equipe/member");
    expect(await tituloDa("Bruno Silva")).toBeVisible();
    const cadastro = screen.queryAllByRole("button", {
      name: "Cadastro pessoal",
    });
    expect(cadastro).toHaveLength(0);
  });
});

describe("falhas e permissões", () => {
  it("equipe que não carrega mostra o alerta, esconde o vazio e 'Tentar novamente' repete a carga", async () => {
    fetch.mockImplementation(async (url) =>
      String(url).endsWith("/api/v1/equipe")
        ? { ok: false, json: async () => ({ message: "Equipe fora do ar" }) }
        : { ok: true, json: async () => [] },
    );
    abrir();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Equipe fora do ar",
    );
    expect(screen.queryByText("Nenhuma pessoa encontrada")).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(5);
    fireEvent.click(botao("Tentar novamente"));
    await waitFor(() => expect(fetch.mock.calls.length).toBe(10));
  });

  it("acesso só de leitura: sem convite, sem histórico, sem agenda e sem 'Editar pessoa'", async () => {
    Object.assign(ctl.papel, {
      canCreateUsers: false,
      canManageUsers: false,
      canDeleteUsers: false,
      canSeeConfigAuditoria: false,
      canSeeAgenda: false,
    });
    abrir();
    const linha = await screen.findByRole("button", {
      name: "Abrir ficha de Bruno Silva",
    });
    expect(
      screen.queryByRole("button", { name: "Convidar pessoa" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Histórico" })).toBeNull();
    expect(ctl.agendaDoPeriodo).not.toHaveBeenCalled();
    fireEvent.click(linha);
    expect(await tituloDa("Bruno Silva")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Editar pessoa" })).toBeNull();
  });

  it("sem permissão de equipe, 'me' abre a própria ficha pelo perfil pessoal, sem rede e sem edição", async () => {
    ctl.papel.canSeeConfigEquipe = false;
    ctl.lerPerfilPessoal.mockResolvedValue({
      id: "pf-1",
      nomeCompleto: "Ana Dono",
      cargoNome: "Dentista",
    });
    abrir({}, "/equipe/me");
    expect(await tituloDa("Ana Dono")).toBeVisible();
    expect(
      screen.getAllByRole("button", { name: "Cadastro pessoal" }),
    ).toHaveLength(1);
    expect(ctl.lerPerfilPessoal).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls).toEqual([]);
    expect(screen.queryByRole("button", { name: "Editar pessoa" })).toBeNull();
  });

  it("sem permissão de equipe, o endereço de outra pessoa só mostra o aviso e não chama nada", async () => {
    ctl.papel.canSeeConfigEquipe = false;
    abrir({}, "/equipe/member");
    expect(
      await screen.findByText(
        "Você não tem permissão para visualizar a equipe.",
      ),
    ).toBeInTheDocument();
    expect(fetch.mock.calls).toEqual([]);
    expect(ctl.lerPerfilPessoal).not.toHaveBeenCalled();
  });
});

describe("opções de agenda do Dono", () => {
  it("ligar e desligar 'Aparecer na agenda' grava só esse campo e avisa", async () => {
    redeAgendaDono();
    abrir();
    await abrirOpcoesDaAgendaDoDono();
    const aparecer = () => interruptor("Aparecer na agenda");
    await waitFor(() => expect(aparecer()).toBeEnabled());
    expect(aparecer()).not.toBeChecked();
    expect(interruptor("Ver múltiplas agendas")).not.toBeChecked();

    fireEvent.click(aparecer());
    await esperarGravacaoDoDono(apareceNaAgenda(true));
    await waitFor(() => expect(aparecer()).toBeChecked());
    expect(ctl.recarregarOrg).toHaveBeenCalled();
    expect(ctl.toast.success).toHaveBeenCalledWith(
      "Opção da agenda atualizada.",
    );
    expect(interruptor("Ver múltiplas agendas")).not.toBeChecked();

    await waitFor(() => expect(aparecer()).toBeEnabled());
    fireEvent.click(aparecer());
    await esperarGravacaoDoDono(apareceNaAgenda(false));
    await waitFor(() => expect(aparecer()).not.toBeChecked());
  });

  it("falha ao gravar 'Ver múltiplas agendas' avisa, mantém o interruptor e não recarrega o contexto", async () => {
    redeAgendaDono();
    ctl.gravarPessoa.mockRejectedValue(new Error("Agenda indisponível"));
    abrir();
    await abrirOpcoesDaAgendaDoDono();
    const multi = () => interruptor("Ver múltiplas agendas");
    await waitFor(() => expect(multi()).toBeEnabled());
    fireEvent.click(multi());
    await waitFor(() =>
      expect(ctl.toast.error).toHaveBeenCalledWith("Agenda indisponível"),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Agenda indisponível",
    );
    expect(multi()).not.toBeChecked();
    expect(ctl.recarregarOrg).not.toHaveBeenCalled();
  });

  it("quem não é o Dono logado vê o perfil Dono como fixo, sem seção nem interruptores", async () => {
    redeAgendaDono();
    ctl.logado = "member";
    abrir();
    await screen.findAllByRole("button", { name: /^Dono/ });
    escolherPerfilNoTrilho("Dono");
    expect(
      await screen.findByText("Fixo: o dono sempre tem acesso total"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Mais configurações/ }),
    ).toBeNull();
    for (const nome of ["Aparecer na agenda", "Ver múltiplas agendas"]) {
      expect(screen.queryByRole("switch", { name: nome })).toBeNull();
    }
  });

  it("se as funções do perfil não carregam, mostra o erro e trava o interruptor", async () => {
    redeAgendaDono({ perfisSemFuncoes: ["dono"] });
    abrir();
    await abrirOpcoesDaAgendaDoDono();
    const aparecer = interruptor("Aparecer na agenda");
    const avisos = await screen.findAllByText(
      "Não foi possível carregar as funções dos perfis.",
    );
    expect(avisos.length).toBeGreaterThan(0);
    expect(aparecer).toBeDisabled();
    fireEvent.click(aparecer);
    expect(ctl.gravarPessoa).not.toHaveBeenCalled();
  });

  it("a seção começa fechada, abre com um clique e fecha com outro", async () => {
    redeAgendaDono();
    abrir();
    await screen.findAllByRole("button", { name: /^Dono/ });
    escolherPerfilNoTrilho("Dono");
    const alternar = await screen.findByRole("button", {
      name: /Mais configurações/,
    });
    const presentes = () =>
      ["Aparecer na agenda", "Ver múltiplas agendas"].map(
        (n) => screen.queryByRole("switch", { name: n }) !== null,
      );
    expect(presentes()).toEqual([false, false]);
    fireEvent.click(alternar);
    expect(presentes()).toEqual([true, true]);
    fireEvent.click(alternar);
    expect(presentes()).toEqual([false, false]);
  });

  it("o resumo do topo repete o cartão do módulo na lista de nove, antes e depois de ligar a opção", async () => {
    redeAgendaDono();
    abrir();
    await abrirOpcoesDaAgendaDoDono();
    const resumo = () =>
      within(screen.getByTestId("resumo-agenda-dono")).getByTestId(
        "area-modulo",
      );
    const gemeoNaLista = () =>
      within(screen.getByTestId("areas-perfil"))
        .getAllByTestId("area-modulo")
        .find(
          (a) =>
            a.querySelector("b").textContent ===
            resumo().querySelector("b").textContent,
        );
    const conferirGemeos = () => {
      const r = resumo();
      const g = gemeoNaLista();
      expect(r.textContent).toBe(g.textContent);
      expect([...r.classList]).toEqual(
        expect.arrayContaining(["text-[12.5px]", "text-slate-800"]),
      );
      expect([...g.classList]).toEqual(
        expect.arrayContaining([...r.classList]),
      );
      expect(r.firstElementChild.outerHTML).toBe(g.firstElementChild.outerHTML);
      expect(r.title).toBe(g.title);
    };
    const multi = () => interruptor("Ver múltiplas agendas");
    await waitFor(() => expect(multi()).toBeEnabled());
    expect(
      within(screen.getByTestId("areas-perfil")).getAllByTestId("area-modulo"),
    ).toHaveLength(9);
    conferirGemeos();
    const textoAntes = resumo().textContent;
    fireEvent.click(multi());
    await waitFor(() => expect(multi()).toBeChecked());
    conferirGemeos();
    expect(resumo().textContent).not.toBe(textoAntes);
  });

  it("com o cartão do Dono escolhido na barra, 'Aparecer na agenda' faz PUT com apareceNaAgenda:true", async () => {
    redeAgendaDono();
    abrir();
    await screen.findAllByRole("button", { name: /^Dono/ });
    fireEvent.click(
      screen
        .getAllByTestId("chip-perfil")
        .find((b) => b.textContent.includes("Dono")),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: /Mais configurações/ }),
    );
    const aparecer = await screen.findByRole("switch", {
      name: "Aparecer na agenda",
    });
    await waitFor(() => expect(aparecer).toBeEnabled());
    fireEvent.click(aparecer);
    await esperarGravacaoDoDono(apareceNaAgenda(true));
  });
});

describe("barra de perfis e janela 'Todos os perfis'", () => {
  it("escolher o Clínico: 'Adicionar membros' vem antes de 'Usar como base' e o diálogo não lista o Dono", async () => {
    abrir();
    await esperarLista();
    fireEvent.click(
      botao(/^Clínico/, within(screen.getByTestId("chips-perfis"))),
    );
    const faixa = await screen.findByRole("region", { name: "Perfil Clínico" });
    const adicionar = botao("Adicionar membros", within(faixa));
    const base = botao("Usar como base", within(faixa));
    expect(
      adicionar.compareDocumentPosition(base) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(adicionar);
    const dialogo = screen.getByRole("dialog", {
      name: "Adicionar Membros ao Perfil",
    });
    expect(within(dialogo).getByText("Bruno Silva")).toBeInTheDocument();
    expect(within(dialogo).queryByText("Ana Dono")).toBeNull();
  });

  it("o Clínico do trilho abre a faixa e a pílula; o ✕ da faixa remove as duas", async () => {
    abrir();
    await esperarLista();
    escolherPerfilNoTrilho("Clínico");
    const faixa = await screen.findByRole("region", { name: "Perfil Clínico" });
    expect(screen.getByText("Perfil: Clínico")).toBeInTheDocument();
    fireEvent.click(
      botao("Fechar ficha do perfil e remover filtro", within(faixa)),
    );
    expect(screen.queryByRole("region", { name: "Perfil Clínico" })).toBeNull();
    expect(screen.queryByText("Perfil: Clínico")).toBeNull();
  });

  it("a janela 'Todos os perfis de acesso' busca, fixa e desafixa um perfil e abre a faixa dele", async () => {
    abrir();
    await esperarLista();
    fireEvent.click(botao("Todos os perfis (2)"));
    fireEvent.change(screen.getByLabelText("Buscar perfil na lista completa"), {
      target: { value: "Clínico" },
    });
    expect(screen.getAllByTestId("nome-perfil-janela")).toHaveLength(1);
    const janela = janelaPerfis();
    const alfinete = botao(/^(Fixar|Desafixar) Clínico$/, within(janela));
    const estavaFixado = alfinete
      .getAttribute("aria-label")
      .startsWith("Desafixar");
    fireEvent.click(alfinete);
    expect(
      botao(
        estavaFixado ? "Fixar Clínico" : "Desafixar Clínico",
        within(janela),
      ),
    ).toBeInTheDocument();
    fireEvent.click(botao("Ver ficha de Clínico"));
    expect(
      screen.queryByRole("dialog", { name: "Todos os perfis de acesso" }),
    ).toBeNull();
    expect(screen.getByTestId("faixa-perfil")).toHaveTextContent("Clínico");
  });

  it("criar perfil leva ao editor com contador 1; voltar e convidar abrem o diálogo sem gravar nada", async () => {
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: "Criar perfil de acesso" }),
    );
    expect(screen.getByText("Editor de perfis: 1")).toBeInTheDocument();
    fireEvent.click(botao("Voltar à equipe"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Convidar pessoa" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Convidar pessoa" }),
    ).toBeInTheDocument();
    const escritas = fetch.mock.calls.filter(
      ([, init]) => init?.method && init.method !== "GET",
    );
    expect(escritas).toEqual([]);
    expect(ctl.gravarPessoa).not.toHaveBeenCalled();
  });

  it("a barra ordena: Dono, depois mais funções, empate pelo nome", async () => {
    await abrirSete();
    // a ordem só se firma quando as funções de cada perfil chegam
    await waitFor(() =>
      expect(nomesNoTrilho()).toEqual(["Toda a equipe", ...cenarioSete.ordem]),
    );
  });

  it("abaixo de 1280 px, a etiqueta que não coube fica hidden, 'Todos os perfis' segue à vista e não há overflow-x", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    // três etiquetas por linha simulada; a terceira linha não cabe
    Object.defineProperty(HTMLElement.prototype, "offsetTop", {
      configurable: true,
      get() {
        const pai = this.parentElement;
        if (pai?.dataset.testid !== "chips-perfis") return 0;
        return Math.floor([...pai.children].indexOf(this) / 3) * 40;
      },
    });
    try {
      await abrirSete();
      const etiqueta = (nome) =>
        screen
          .getAllByTestId("chip-perfil")
          .find((b) => within(b).getByTestId("nome-chip").textContent === nome);
      await waitFor(() =>
        expect(etiqueta("Secretaria-3")).toHaveAttribute("hidden"),
      );
      expect(etiqueta("Secretaria-2")).toHaveAttribute("hidden");
      expect(etiqueta("Secretaria-1")).not.toHaveAttribute("hidden");
      const todos = botao("Todos os perfis (7)");
      expect(todos).toBeVisible();
      expect(todos.closest("[hidden]")).toBeNull();
      expect(screen.getByTestId("barra-chips-perfis").style.overflowX).toBe("");
      expect(screen.getByTestId("chips-perfis").style.overflowX).toBe("");
    } finally {
      delete HTMLElement.prototype.offsetTop;
    }
  });

  it("ids fixados que não existem mais saem do navegador ao carregar", async () => {
    window.localStorage.setItem(
      CHAVE_FIXADOS,
      JSON.stringify(["clin", "apagado"]),
    );
    redeSete();
    abrir();
    await waitFor(() =>
      expect(nomesNoTrilho()).toEqual([
        "Toda a equipe",
        "Profissional Clínico",
      ]),
    );
    expect(JSON.parse(window.localStorage.getItem(CHAVE_FIXADOS))).toEqual([
      "clin",
    ]);
  });

  it("a janela busca, fixa/desafixa todos, abre a ficha e oferece Criar perfil", async () => {
    await abrirSete();
    fireEvent.click(botao("Todos os perfis (7)"));
    const janela = janelaPerfis();
    const nomesNaJanela = () =>
      within(janela)
        .getAllByTestId("nome-perfil-janela")
        .map((n) => n.textContent);
    const buscar = (texto) =>
      fireEvent.change(
        screen.getByLabelText("Buscar perfil na lista completa"),
        {
          target: { value: texto },
        },
      );
    // a ordem depende das contagens, que chegam depois das etiquetas
    await waitFor(() => {
      const contagens = (janela.textContent.match(/(\d+) de 6 funções/g) ?? [])
        .map((t) => parseInt(t, 10))
        .filter((n) => n <= 5)
        .sort();
      expect(contagens.join()).toBe("1,2,2,3,4,5");
    });
    expect(nomesNaJanela()).toEqual(cenarioSete.ordem);
    expect(janela.textContent).toContain("5 de 6 funções");
    buscar("secretaria");
    expect(nomesNaJanela()).toEqual([
      "Secretaria-1",
      "Secretaria-2",
      "Secretaria-3",
    ]);
    buscar("");

    fireEvent.click(botao("Desafixar todos", within(janela)));
    expect(JSON.parse(window.localStorage.getItem(CHAVE_FIXADOS))).toEqual([
      "dono",
    ]);
    expect(nomesNoTrilho()).toEqual(["Toda a equipe", "Dono"]);
    fireEvent.click(botao("Fixar todos", within(janela)));
    expect(JSON.parse(window.localStorage.getItem(CHAVE_FIXADOS))).toHaveLength(
      7,
    );

    fireEvent.click(botao("Ver ficha de Administrador", within(janela)));
    expect(
      screen.queryByRole("dialog", { name: "Todos os perfis de acesso" }),
    ).toBeNull();
    expect(screen.getByTestId("faixa-perfil")).toHaveTextContent(
      "Administrador",
    );
    fireEvent.click(botao("Todos os perfis (7)"));
    fireEvent.click(botao("Criar perfil"));
    expect(screen.getByText("Editor de perfis: 1")).toBeInTheDocument();
  });

  it("sem canEditConfigPerfil a janela não oferece Criar perfil", async () => {
    ctl.papel.canEditConfigPerfil = false;
    redeSete();
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: "Todos os perfis (7)" }),
    );
    const janela = janelaPerfis();
    expect(botao("Pronto", within(janela))).toBeInTheDocument();
    expect(
      within(janela).queryByRole("button", { name: "Criar perfil" }),
    ).toBeNull();
  });

  it("um perfil escolhido que não estava fixado passa a aparecer na barra", async () => {
    window.localStorage.setItem(CHAVE_FIXADOS, JSON.stringify(["clin"]));
    redeSete();
    abrir();
    await waitFor(() =>
      expect(nomesNoTrilho()).toEqual([
        "Toda a equipe",
        "Profissional Clínico",
      ]),
    );
    fireEvent.click(botao("Todos os perfis (7)"));
    fireEvent.click(botao("Ver ficha de Administrador"));
    expect(nomesNoTrilho()).toEqual([
      "Toda a equipe",
      "Profissional Clínico",
      "Administrador",
    ]);
  });

  it("Esc fecha a janela 'Todos os perfis de acesso' e o foco volta ao botão que a abriu", async () => {
    redeSete();
    abrir();
    const gatilho = await screen.findByRole("button", {
      name: "Todos os perfis (7)",
    });
    gatilho.focus();
    fireEvent.click(gatilho);
    await waitFor(() =>
      expect(
        screen.getByLabelText("Buscar perfil na lista completa"),
      ).toHaveFocus(),
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Todos os perfis de acesso" }),
    ).toBeNull();
    expect(gatilho).toHaveFocus();
  });

  it("Tab e Shift+Tab giram dentro da janela 'Todos os perfis de acesso'", async () => {
    redeSete();
    abrir();
    fireEvent.click(
      await screen.findByRole("button", { name: "Todos os perfis (7)" }),
    );
    const janela = janelaPerfis();
    const focaveis = [
      ...janela.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      ),
    ];
    expect(focaveis.length).toBeGreaterThan(2);
    focaveis.at(-1).focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(focaveis[0]);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(focaveis.at(-1));
    expect(janela.contains(document.activeElement)).toBe(true);
  });

  it("etiquetas e o botão 'Todos os perfis' têm 40 px de altura e 44 px no toque", async () => {
    redeSete();
    abrir();
    await screen.findByRole("button", { name: "Todos os perfis (7)" });
    await waitFor(() =>
      expect(screen.getAllByTestId("chip-perfil").length).toBeGreaterThan(1),
    );
    const alvos = [
      ...screen.getAllByTestId("chip-perfil"),
      botao("Todos os perfis (7)"),
    ];
    for (const alvo of alvos) {
      expect(alvo, alvo.textContent).toHaveClass(
        "min-h-10",
        "toque:min-h-[44px]",
      );
    }
  });
});

describe("cinco pessoas e quatro perfis", () => {
  it("'Precisam de você' conta só quem está ativo sem perfil, filtra ao clicar e não cria aviso", async () => {
    await abrirCinco();
    const cartao = botao(
      /PRECISAM DE VOCÊ/,
      within(screen.getByTestId("kpis")),
    );
    expect(within(cartao).getByTestId("kpi-valor")).toHaveTextContent("1");
    expect(
      screen.queryByRole("button", { name: /convites pendentes/i }),
    ).toBeNull();
    expect(screen.getByTestId("kpis")).toHaveAttribute(
      "aria-label",
      "Filtros rápidos de status",
    );
    fireEvent.click(cartao);
    expect(cartao).toHaveAttribute("aria-pressed", "true");
    expect(pessoasNaLista()).toEqual(["Carla Souza"]);
    expect(ctl.toast.info).not.toHaveBeenCalled();
  });

  it("a folha nasce no body, filtra com a lista visível e põe primeiro os perfis em uso", async () => {
    const { container } = await abrirCinco();
    expect(pessoasNaLista()).toHaveLength(5);
    fireEvent.click(botao("Filtros"));
    const folha = folhaFiltros();
    expect(container.contains(folha)).toBe(false);
    expect(folha.parentElement.parentElement).toBe(document.body);
    fireEvent.click(within(folha).getByRole("checkbox", { name: "Ativos" }));
    expect(folhaFiltros()).toBeInTheDocument();
    expect(pessoasNaLista()).toHaveLength(4);

    const secao = within(folha).getByRole("region", {
      name: "Perfil de acesso",
    });
    const nomes = within(secao)
      .getAllByRole("checkbox")
      .map((c) => c.getAttribute("aria-label"));
    expect(nomes[0]).toBe("Dono");
    expect(nomes.indexOf("Gerente")).toBeGreaterThan(nomes.indexOf("Auxiliar"));
    expect(within(folha).getByText("3 de 4 funções")).toBeInTheDocument();
    expect(botao("Ver 4 pessoas", within(folha))).toBeInTheDocument();
  });

  it("na folha, Esc fecha e devolve o foco a 'Filtros'; Tab não sai dela", async () => {
    await abrirCinco();
    const gatilho = botao("Filtros");
    fireEvent.click(gatilho);
    const folha = folhaFiltros();
    const ultimo = botao(/^Ver \d+ pessoas$/, within(folha));
    ultimo.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(folha.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(ultimo);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Filtrar pessoas" }),
    ).toBeNull();
    expect(document.activeElement).toBe(gatilho);
  });

  it("a ordem começa em Hierarquia, o aria-sort fica no cabeçalho e 'Nome (A–Z)' reordena", async () => {
    await abrirCinco();
    expect(botao("Opções de ordenação")).toHaveTextContent("Hierarquia");
    const colunas = cabecalhosOrdenaveis();
    expect(colunas.map((c) => c.textContent.replace(/[↑↓]/g, ""))).toEqual([
      "Pessoa e cargo",
      "Perfil de acesso",
      "Atendimentos",
    ]);
    expect(colunas.map((c) => c.getAttribute("aria-sort"))).toEqual([
      "none",
      "descending",
      "none",
    ]);
    expect(
      screen
        .getAllByTestId("ordenar-coluna")
        .filter((b) => b.hasAttribute("aria-sort")),
    ).toHaveLength(0);
    expect(pessoasNaLista()).toEqual([
      "Ana Dono",
      "Bia Recepção",
      "Eduardo Auxiliar",
      "Carla Souza",
      "Davi Lima",
    ]);

    fireEvent.click(botao("Opções de ordenação"));
    fireEvent.click(screen.getByRole("menuitem", { name: /Nome \(A–Z\)/ }));
    expect(pessoasNaLista()).toEqual([
      "Ana Dono",
      "Bia Recepção",
      "Carla Souza",
      "Davi Lima",
      "Eduardo Auxiliar",
    ]);
    expect(colunas[0]).toHaveAttribute("aria-sort", "ascending");
    expect(colunas[1]).toHaveAttribute("aria-sort", "none");
    fireEvent.click(within(colunas[0]).getByTestId("ordenar-coluna"));
    expect(pessoasNaLista()).toEqual([
      "Eduardo Auxiliar",
      "Davi Lima",
      "Carla Souza",
      "Bia Recepção",
      "Ana Dono",
    ]);
  });

  it("'Perfil de acesso (A–Z)' marca essa coluna como ascending e tira a Hierarquia de descending", async () => {
    await abrirCinco();
    expect(cabecalhosOrdenaveis()[1]).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    fireEvent.click(botao("Opções de ordenação"));
    fireEvent.click(
      screen.getByRole("menuitem", { name: /Perfil de acesso \(A–Z\)/ }),
    );
    expect(
      cabecalhosOrdenaveis().map((c) => c.getAttribute("aria-sort")),
    ).toEqual(["none", "ascending", "none"]);
    expect(
      within(cabecalhosOrdenaveis()[1]).getByTestId("seta-ordem"),
    ).toHaveTextContent("↑");
    expect(pessoasNaLista().slice(0, 3)).toEqual([
      "Carla Souza",
      "Davi Lima",
      "Eduardo Auxiliar",
    ]);
  });

  it("'Atribuir perfil' aparece só para quem está ativo sem perfil e grava pelo salvar existente", async () => {
    await abrirCinco();
    expect(linhaDe("Carla Souza")).toHaveAttribute(
      "data-testid",
      "linha-sem-perfil",
    );
    expect(linhaDe("Bia Recepção")).toHaveAttribute(
      "data-testid",
      "linha-pessoa",
    );
    const atribuirDa = (nome) =>
      within(linhaDe(nome)).queryByRole("button", { name: "Atribuir perfil" });
    expect(atribuirDa("Bia Recepção")).toBeNull();
    expect(atribuirDa("Davi Lima")).toBeNull();
    fireEvent.click(
      within(
        within(linhaDe("Carla Souza")).getByTestId("coluna-perfil"),
      ).getByRole("button", {
        name: "Atribuir perfil",
      }),
    );
    const janela = screen.getByRole("dialog", {
      name: /Atribuir perfil a Carla/,
    });
    expect(screen.queryByRole("heading", { name: "Carla Souza" })).toBeNull();
    fireEvent.click(within(janela).getByRole("radio", { name: /Gerente/ }));
    expect(within(janela).getByText("Passa a poder (3)")).toBeInTheDocument();
    expect(within(janela).getByText("O menu de Carla")).toBeInTheDocument();
    fireEvent.click(botao("Atribuir perfil", within(janela)));

    await waitFor(() =>
      expect(ctl.gravarPessoa).toHaveBeenCalledWith(
        "carla",
        expect.objectContaining({ perfilAcessoId: "ger" }),
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: /Atribuir perfil a Carla/ }),
      ).toBeNull(),
    );
    expect(ctl.toast.success).toHaveBeenCalledWith("Acesso atualizado.");
    // o corpo não leva os interruptores do Dono (undefined some no JSON)
    const corpo = JSON.parse(JSON.stringify(ctl.gravarPessoa.mock.calls[0][1]));
    expect(corpo.perfilAcessoId).toBe("ger");
    expect(corpo).not.toHaveProperty("apareceNaAgenda");
    expect(corpo).not.toHaveProperty("agendaMultiVer");
  });

  it("sem permissão de gerenciar, a linha marcada não tem o botão 'Atribuir perfil'", async () => {
    ctl.papel.canManageUsers = false;
    await abrirCinco();
    const carla = linhaDe("Carla Souza");
    expect(carla).toHaveAttribute("data-testid", "linha-sem-perfil");
    expect(
      within(carla).queryByRole("button", { name: "Atribuir perfil" }),
    ).toBeNull();
  });

  it("a animação de entrada vale para os blocos de conteúdo, nunca para o contêiner da área", async () => {
    await abrirCinco();
    expect(screen.getByTestId("equipe-raiz")).not.toHaveClass(
      "animate-agenda-rise",
    );
    expect(screen.getByTestId("kpis")).not.toHaveClass("animate-agenda-rise");
    expect(screen.getAllByTestId("kpi")[0].className).toMatch(
      /animate-agenda-rise/,
    );
    expect(linhaDe("Ana Dono").className).toMatch(/animate-agenda-rise/);
  });

  it("trilho e barra de etiquetas entram com delay-150 e perdem a animação aos 1800 ms; o item do trilho nunca a tem", async () => {
    vi.useFakeTimers(); // sem waitFor: ele não faz o relógio falso andar
    redeCinco();
    abrir();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    const blocos = () => [
      screen.getByTestId("trilho-perfis"),
      screen.getByTestId("barra-chips-perfis"),
    ];
    for (const bloco of blocos()) {
      expect(bloco).toHaveClass("animate-agenda-rise", "agenda-delay-150");
    }
    const item = within(screen.getByTestId("trilho-perfis")).getAllByTestId(
      "item-trilho-perfil",
    )[0];
    expect(item.className).not.toMatch(/animate-agenda-rise/);
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    for (const bloco of blocos())
      expect(bloco).not.toHaveClass("animate-agenda-rise");
  });
});
