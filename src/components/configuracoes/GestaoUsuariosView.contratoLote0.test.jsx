// Contrato da lista de equipe medido no Lote 0 da Onda 3 (captura do código de antes da reescrita):
// o que a lista chama ao montar (rotas, ordem, quantidade), a chave do navegador dos perfis fixados,
// busca e filtros sem chamada, e os estados carregando, vazia, com pessoas, erro e sem permissão.
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  log: [],
  toast: { success: vi.fn(), error: vi.fn() },
  org: null,
  relogio: { fuso: "America/Sao_Paulo", hojeIso: "2026-10-04" },
  papel: null,
  buscarPerfil: vi.fn(),
}));

const PAPEL_TUDO = Object.fromEntries(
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

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => mocks.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));
vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => mocks.org }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => mocks.relogio,
}));
vi.mock("../../services/api", () => ({
  authHeadersForFetch: async () => ({}),
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
  agendasApi: {
    byRange: (inicio, fim, opcoes) => {
      mocks.log.push(
        `byRange ${inicio} ${fim} excluirCancelado=${opcoes?.excluirCancelado}`,
      );
      return Promise.resolve([]);
    },
  },
  equipeApi: { update: vi.fn() },
  perfilApi: {
    buscar: (...args) => {
      mocks.log.push("perfilApi.buscar");
      return mocks.buscarPerfil(...args);
    },
  },
}));
vi.mock("./InviteModal", () => ({
  InviteModal: () => <div>Convite aberto</div>,
}));
vi.mock("./EquipePessoaView", () => ({
  default: () => <div>Ficha aberta</div>,
}));
vi.mock("./GestaoPerfisTab", () => ({
  GestaoPerfisTab: () => <div>Editor de perfis</div>,
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria</div>,
}));

import { GestaoUsuariosView } from "./GestaoUsuariosView";

const pessoa = (id, nome, perfil, extra = {}) => ({
  id,
  usuarioId: `u-${id}`,
  roleId: "r1",
  nomeCompleto: nome,
  email: `${id}@clinica.com`,
  ativo: true,
  apareceNaAgenda: false,
  perfilAcessoId: perfil,
  perfilAcessoCodigo: perfil ? perfil.toUpperCase() : undefined,
  ...extra,
});

const EQUIPE = [
  pessoa("owner", "Ana Dono", "dono"),
  pessoa("member", "Bruno Silva", "clinico", { apareceNaAgenda: true }),
  pessoa("sem", "Carla Souza", null),
  pessoa("inativo", "Davi Lima", "custom", { ativo: false }),
];
const PERFIS = [
  { id: "dono", nome: "Dono", codigo: "DONO" },
  { id: "clinico", nome: "Clínico", codigo: "CLINICO" },
  { id: "custom", nome: "Personalizado", codigo: "CUSTOM" },
];
const CATALOGO = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    modulo: "Agenda",
  },
];

// Servidor falso: responde por rota e anota cada GET na ordem em que chega.
let rotas;
const caminhoDe = (url) => String(url).slice(String(url).indexOf("/api/"));
const montarRotas = (sobrescritas = {}) => ({
  "/api/v1/equipe": () => ({ ok: true, json: async () => EQUIPE }),
  "/api/v1/dimensoes/roles": () => ({
    ok: true,
    json: async () => [{ id: "r1", nome: "DENTISTA" }],
  }),
  "/api/v1/perfis-acesso": () => ({ ok: true, json: async () => PERFIS }),
  "/api/v1/dimensoes/especialidades": () => ({
    ok: true,
    json: async () => [],
  }),
  "/api/v1/permissoes": () => ({ ok: true, json: async () => CATALOGO }),
  ...sobrescritas,
});

beforeEach(() => {
  window.localStorage.clear();
  mocks.log.length = 0;
  mocks.papel = { ...PAPEL_TUDO };
  mocks.org = {
    roleUserId: "owner",
    recarregarContextoOrg: vi.fn(),
    orgId: "org-a",
  };
  mocks.buscarPerfil.mockResolvedValue({
    id: "u-self",
    nomeCompleto: "Eu Mesmo",
  });
  rotas = montarRotas();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => {
      const caminho = caminhoDe(url);
      mocks.log.push(`GET ${caminho}`);
      if (rotas[caminho]) return rotas[caminho]();
      if (/\/permissoes$/.test(caminho))
        return { ok: true, json: async () => [1] };
      return { ok: true, json: async () => [] };
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const montar = (caminho = "/equipe") =>
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <GestaoUsuariosView />
    </MemoryRouter>,
  );
const aguardarLista = () =>
  screen.findByRole("button", { name: "Abrir ficha de Bruno Silva" });
const chavesDoNavegador = () => Object.keys(window.localStorage).sort();

const CARGA_COMPLETA = [
  "GET /api/v1/equipe",
  "GET /api/v1/dimensoes/roles",
  "GET /api/v1/perfis-acesso",
  "GET /api/v1/dimensoes/especialidades",
  "GET /api/v1/permissoes",
];
const FUNCOES_DOS_PERFIS = [
  "GET /api/v1/perfis-acesso/dono/permissoes",
  "GET /api/v1/perfis-acesso/clinico/permissoes",
  "GET /api/v1/perfis-acesso/custom/permissoes",
];

describe("lista de equipe: chamadas ao montar (Lote 0)", () => {
  it("monta com 1 leitura da agenda do mês, 5 cargas e 1 leitura de funções por perfil, nessa ordem", async () => {
    montar();
    await aguardarLista();
    await waitFor(() => expect(mocks.log).toHaveLength(9));
    expect(mocks.log).toEqual([
      "byRange 2026-10-01 2026-10-31 excluirCancelado=true",
      ...CARGA_COMPLETA,
      ...FUNCOES_DOS_PERFIS,
    ]);
  });

  it("sem permissão de agenda não consulta a agenda e o resto da carga é igual", async () => {
    mocks.papel = { ...PAPEL_TUDO, canSeeAgenda: false };
    montar();
    await aguardarLista();
    await waitFor(() => expect(mocks.log).toHaveLength(8));
    expect(mocks.log).toEqual([...CARGA_COMPLETA, ...FUNCOES_DOS_PERFIS]);
  });

  it("busca, cartões, perfil do trilho, folha de filtros e convidar não fazem nenhuma chamada nova", async () => {
    montar();
    await aguardarLista();
    await waitFor(() => expect(mocks.log).toHaveLength(9));
    const antes = [...mocks.log];

    const campoBusca = screen.getByLabelText("Buscar pessoa");
    fireEvent.change(campoBusca, { target: { value: "bruno@clinica" } });
    fireEvent.change(campoBusca, { target: { value: "zzz-ninguem" } });
    expect(screen.getByText("Nenhuma pessoa encontrada")).toBeInTheDocument();
    fireEvent.change(campoBusca, { target: { value: "" } });

    const cartao = screen.getByRole("button", { name: /ATENDEM NA AGENDA/ });
    fireEvent.click(cartao);
    expect(cartao).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(cartao);
    fireEvent.click(screen.getByRole("button", { name: /PRECISAM DE VOCÊ/ }));
    fireEvent.click(screen.getByRole("button", { name: "Limpar todos" }));

    fireEvent.click(screen.getAllByRole("button", { name: /Clínico/ })[0]);
    expect(
      screen.getByRole("button", { name: "Abrir ficha de Bruno Silva" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Abrir ficha de Ana Dono" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    expect(
      screen.getByRole("dialog", { name: "Filtrar pessoas" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: /Convidar pessoa/ }));
    expect(screen.getByText("Convite aberto")).toBeInTheDocument();

    expect(mocks.log).toEqual(antes);
  });
});

describe("lista de equipe: perfis fixados no navegador (Lote 0)", () => {
  const CHAVE = "procedi_pinned_profiles_org-a";

  it("sem nada guardado a lista não grava nada no navegador", async () => {
    montar();
    await aguardarLista();
    await waitFor(() => expect(mocks.log).toHaveLength(9));
    expect(chavesDoNavegador()).toEqual([]);
  });

  it("lê a chave da clínica ao montar e não mexe nela nem cria outra", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["clinico"]));
    montar();
    await aguardarLista();
    await waitFor(() => expect(mocks.log).toHaveLength(9));
    expect(chavesDoNavegador()).toEqual([CHAVE]);
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual(["clinico"]);
    // só o perfil fixado fica no trilho; os outros ficam só na janela "Todos os perfis"
    const trilho = screen.getByTestId("trilho-perfis");
    expect(
      within(trilho).getByRole("button", { name: /Clínico/ }),
    ).toBeInTheDocument();
    expect(
      within(trilho).queryByRole("button", { name: /Personalizado/ }),
    ).not.toBeInTheDocument();
  });

  it("ids guardados que não existem mais saem da mesma chave quando os perfis chegam", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["clinico", "apagado"]));
    montar();
    await aguardarLista();
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual([
        "clinico",
      ]),
    );
    expect(chavesDoNavegador()).toEqual([CHAVE]);
  });

  it("desafixar e fixar pela janela de perfis gravam a lista na mesma chave", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["clinico", "custom"]));
    montar();
    await aguardarLista();
    fireEvent.click(
      screen.getByRole("button", { name: "Todos os perfis (3)" }),
    );
    const janela = await screen.findByText("Todos os perfis de acesso");
    expect(janela).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Desafixar Clínico" }));
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual(["custom"]);
    fireEvent.click(screen.getByRole("button", { name: "Fixar Clínico" }));
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual([
      "custom",
      "clinico",
    ]);
    expect(chavesDoNavegador()).toEqual([CHAVE]);
  });
});

describe("lista de equipe: estados (Lote 0)", () => {
  it("carregando: só o esqueleto, sem vazio e sem alerta, com as 5 cargas pedidas", async () => {
    rotas = montarRotas({ "/api/v1/equipe": () => new Promise(() => {}) });
    montar();
    await waitFor(() =>
      expect(mocks.log.filter((l) => l.startsWith("GET"))).toHaveLength(5),
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText("Nenhuma pessoa encontrada")).toBeNull();
    expect(screen.queryByLabelText("Buscar pessoa")).not.toBeInTheDocument();
    expect(screen.getByTestId("equipe-raiz")).toBeInTheDocument();
  });

  it("vazia: equipe sem ninguém mostra os cartões zerados e a frase de nenhuma pessoa", async () => {
    rotas = montarRotas({
      "/api/v1/equipe": () => ({ ok: true, json: async () => [] }),
    });
    montar();
    expect(
      await screen.findByText("Nenhuma pessoa encontrada"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Revise a busca e os filtros."),
    ).toBeInTheDocument();
    const valores = within(screen.getByTestId("kpis"))
      .getAllByTestId("kpi-valor")
      .map((n) => n.textContent.trim());
    expect(valores).toHaveLength(5);
    expect(valores.every((v) => v === "0")).toBe(true);
  });

  it("com pessoas: mostra as quatro e o inativo continua na lista", async () => {
    montar();
    await aguardarLista();
    for (const nome of [
      "Ana Dono",
      "Bruno Silva",
      "Carla Souza",
      "Davi Lima",
    ]) {
      expect(
        screen.getByRole("button", { name: `Abrir ficha de ${nome}` }),
      ).toBeInTheDocument();
    }
  });

  it("erro HTTP: mostra o texto do corpo e 'Tentar novamente' refaz as 5 cargas e as funções, sem reler a agenda", async () => {
    let falhar = true;
    rotas = montarRotas({
      "/api/v1/equipe": () =>
        falhar
          ? { ok: false, json: async () => ({ message: "Falha na equipe" }) }
          : { ok: true, json: async () => EQUIPE },
    });
    montar();
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Falha na equipe");
    expect(screen.queryByText("Nenhuma pessoa encontrada")).toBeNull();
    expect(mocks.log).toEqual([
      "byRange 2026-10-01 2026-10-31 excluirCancelado=true",
      ...CARGA_COMPLETA,
    ]);
    falhar = false;
    mocks.log.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await aguardarLista();
    await waitFor(() => expect(mocks.log).toHaveLength(8));
    expect(mocks.log).toEqual([...CARGA_COMPLETA, ...FUNCOES_DOS_PERFIS]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("erro de rede sem texto: 'Falha de rede ao carregar equipe.' e botão de nova tentativa", async () => {
    rotas = montarRotas({
      "/api/v1/equipe": () => {
        throw new Error("");
      },
    });
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Falha de rede ao carregar equipe.",
    );
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeInTheDocument();
  });

  it("erro HTTP sem texto no corpo: 'Erro ao carregar dados da equipe.'", async () => {
    rotas = montarRotas({
      "/api/v1/equipe": () => ({ ok: false, json: async () => ({}) }),
    });
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Erro ao carregar dados da equipe.",
    );
  });

  it("sem permissão de equipe: só o aviso e nenhuma chamada", async () => {
    mocks.papel = {
      ...PAPEL_TUDO,
      canSeeConfigEquipe: false,
      canSeeAgenda: false,
    };
    montar("/equipe");
    expect(
      await screen.findByText(
        "Você não tem permissão para visualizar a equipe.",
      ),
    ).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.log).toEqual([]);
  });

  it("sem permissão de equipe e alvo de outra pessoa: só o aviso e nenhuma chamada", async () => {
    mocks.papel = {
      ...PAPEL_TUDO,
      canSeeConfigEquipe: false,
      canSeeAgenda: false,
    };
    montar("/equipe/member");
    expect(
      await screen.findByText(
        "Você não tem permissão para visualizar a equipe.",
      ),
    ).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.log).toEqual([]);
  });

  it("sem permissão de equipe mas com permissão de agenda: nenhuma carga da equipe (a agenda do mês é lida, como antes)", async () => {
    mocks.papel = {
      ...PAPEL_TUDO,
      canSeeConfigEquipe: false,
      canSeeAgenda: true,
    };
    montar("/equipe");
    expect(
      await screen.findByText(
        "Você não tem permissão para visualizar a equipe.",
      ),
    ).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.log).toEqual([
      "byRange 2026-10-01 2026-10-31 excluirCancelado=true",
    ]);
  });

  it("só a própria ficha (/equipe/me sem permissão de equipe e de agenda): lê só o perfil, sem as 5 cargas", async () => {
    mocks.papel = {
      ...PAPEL_TUDO,
      canSeeConfigEquipe: false,
      canSeeAgenda: false,
    };
    mocks.org = { ...mocks.org, roleUserId: "eu" };
    montar("/equipe/me");
    expect(await screen.findByText("Ficha aberta")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 30));
    expect(mocks.log).toEqual(["perfilApi.buscar"]);
  });
});
