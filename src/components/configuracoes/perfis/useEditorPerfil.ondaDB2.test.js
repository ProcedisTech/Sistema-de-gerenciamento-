import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useEditorPerfil } from "./useEditorPerfil";

// Onda D, lote B2-editorPerfil: pedido de abrir vindo do pai e gravação (reescritos).
const m = vi.hoisted(() => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("../../../contexts/useToast.js", () => ({ useToast: () => m.toast }));
vi.mock("../../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
vi.mock("../../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));

const catalogo = [
  { permissaoId: 1, codigo: "AGENDA_VER", modulo: "Agenda", nome: "Ver" },
  { permissaoId: 2, codigo: "AGENDA_CRIAR", modulo: "Agenda", nome: "Criar" },
];
const clinica = { id: 10, nome: "Recepção", organizacaoSaudeDonaId: 5 };
const global = { id: 20, nome: "Profissional", codigo: "PROFISSIONAL_CLINICO" };
const dono = { id: 1, nome: "Dono", codigo: "DONO" };
const perfis = [clinica, global, dono];

const ok = (corpo) => ({ ok: true, json: async () => corpo });
const falha = (corpo) => ({ ok: false, json: async () => corpo });
// resposta ok sem corpo (ex.: 204): json() rejeita
const okSemCorpo = () => ({
  ok: true,
  json: async () => {
    throw new Error("sem corpo");
  },
});

let chamadas;
let rotas;
function instalarFetch(mapa = {}) {
  chamadas = [];
  rotas = mapa;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init = {}) => {
      const metodo = init.method || "GET";
      const corpo = init.body === undefined ? undefined : JSON.parse(init.body);
      chamadas.push({ metodo, url, corpo });
      const r = rotas[`${metodo} ${url}`];
      if (r === undefined) return ok(null);
      return typeof r === "function" ? r(corpo) : r;
    }),
  );
}
const linhas = () =>
  chamadas.map(
    (c) =>
      `${c.metodo} ${c.url}${c.corpo === undefined ? "" : ` ${JSON.stringify(c.corpo)}`}`,
  );
const gets = () => chamadas.filter((c) => c.metodo === "GET").length;

function montar(props = {}, opcoes = {}) {
  const consumido = vi.fn();
  const view = renderHook(
    (p) =>
      useEditorPerfil({
        perfisAcesso: perfis,
        permissoes: catalogo,
        usuarios: [],
        fetchHeaders: async () => ({}),
        canEdit: true,
        onReload: vi.fn(async () => {}),
        onSaved: vi.fn(),
        onBack: vi.fn(),
        onDirtyChange: vi.fn(),
        onPerfilParaAbrirConsumido: consumido,
        ...p,
      }),
    { initialProps: props, ...opcoes },
  );
  return { ...view, consumido, h: () => view.result.current };
}

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("B2 pedido do pai para abrir perfil", () => {
  it("por id: abre o perfil, busca as funções uma vez e consome uma vez", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1, 2]) });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect(v.h()).toMatchObject({ modoNovo: false, nome: "Recepção" });
    expect(linhas()).toEqual(["GET /api/v1/perfis-acesso/10/permissoes"]);
    expect(v.consumido).toHaveBeenCalledTimes(1);
  });

  it("id em texto igual ao número: também abre", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1]) });
    const v = montar({ perfilParaAbrir: "10" });
    await waitFor(() => expect(v.h().marcadas).toBe(1));
    expect(v.h().modoNovo).toBe(false);
  });

  it("copy:<id>: abre como perfil novo, já sujo, e consome", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1, 2]) });
    const v = montar({ perfilParaAbrir: "copy:10" });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect(v.h()).toMatchObject({ modoNovo: true, sujo: true });
    expect(v.h().nome).toContain("Recepção");
    expect(v.consumido).toHaveBeenCalledTimes(1);
  });

  it("copy:<id> de perfil fora da lista: não consome e não busca", () => {
    instalarFetch();
    const v = montar({ perfilParaAbrir: "copy:999" });
    expect(chamadas).toEqual([]);
    expect(v.consumido).not.toHaveBeenCalled();
    expect(v.h().modoNovo).toBe(true);
  });

  it("perfil fora da lista espera; quando a lista chega, abre e consome", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1]) });
    const v = montar({ perfilParaAbrir: 10, perfisAcesso: [global, dono] });
    expect(v.consumido).not.toHaveBeenCalled();
    expect(chamadas).toEqual([]);
    v.rerender({ perfilParaAbrir: 10, perfisAcesso: perfis });
    await waitFor(() => expect(v.h().marcadas).toBe(1));
    expect(v.h().modoNovo).toBe(false);
    expect(v.consumido).toHaveBeenCalledTimes(1);
  });

  it("DONO (por id e por copy:): só consome, não abre nem busca", async () => {
    instalarFetch();
    const v = montar({ perfilParaAbrir: 1 });
    await waitFor(() => expect(v.consumido).toHaveBeenCalledTimes(1));
    v.rerender({ perfilParaAbrir: "copy:1" });
    await waitFor(() => expect(v.consumido).toHaveBeenCalledTimes(2));
    expect(chamadas).toEqual([]);
    expect(v.h().modoNovo).toBe(true);
    expect(v.h().sujo).toBe(false);
  });

  it("sem permissão de editar: não abre, não busca, não consome", () => {
    instalarFetch();
    const v = montar({ perfilParaAbrir: 10, canEdit: false });
    expect(chamadas).toEqual([]);
    expect(v.consumido).not.toHaveBeenCalled();
    expect(v.h().modoNovo).toBe(true);
  });

  it("mesmo pedido não reabre quando a lista muda, nem depois de um pedido vazio (comportamento antigo)", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1]) });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().marcadas).toBe(1));
    v.rerender({ perfilParaAbrir: 10, perfisAcesso: [...perfis] });
    await act(async () => {});
    expect(gets()).toBe(1);
    expect(v.consumido).toHaveBeenCalledTimes(1);
    v.rerender({ perfilParaAbrir: null, perfisAcesso: perfis });
    await act(async () => {});
    v.rerender({ perfilParaAbrir: 10, perfisAcesso: perfis });
    await act(async () => {});
    expect(gets()).toBe(1);
    expect(v.consumido).toHaveBeenCalledTimes(1);
  });

  it("StrictMode: abre perfil por id, carrega e consome", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1, 2]) });
    const v = montar({ perfilParaAbrir: 10 }, { wrapper: StrictMode });
    await waitFor(() => expect(v.h().carregando).toBe(false));
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect(v.h().modoNovo).toBe(false);
    expect(v.consumido).toHaveBeenCalled();
  });
});

describe("B2 gravar", () => {
  async function novoPronto(rotasExtra = {}) {
    instalarFetch({
      "POST /api/v1/perfis-acesso": (c) => ok({ id: 99, ...c }),
      "PUT /api/v1/perfis-acesso/99/permissoes": ok(null),
      ...rotasExtra,
    });
    const v = montar();
    await act(async () => v.h().mudarNome("Completo"));
    await act(async () => v.h().alternarFuncao(1));
    return v;
  }

  it("erro do servidor com detalhe: toast do detalhe, para, salvando volta a falso", async () => {
    const v = await novoPronto({
      "POST /api/v1/perfis-acesso": falha({ detail: "Nome já existe" }),
    });
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledWith("Nome já existe");
    expect(linhas()).toHaveLength(1);
    expect(v.h().salvando).toBe(false);
    expect(v.h().salvarDesabilitado).toBe(false);
  });

  it("falha de rede: toast exato, sem PUT de permissões e salvando falso", async () => {
    const v = await novoPronto({
      "POST /api/v1/perfis-acesso": () => Promise.reject(new Error("x")),
    });
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledTimes(1);
    expect(m.toast.error).toHaveBeenCalledWith(
      "Falha de rede ao salvar perfil.",
    );
    expect(linhas()).toHaveLength(1);
    expect(v.h().salvando).toBe(false);
    expect(m.toast.success).not.toHaveBeenCalled();
  });

  it("falha de rede no PUT das permissões: toast de rede e salvando falso", async () => {
    const v = await novoPronto({
      "PUT /api/v1/perfis-acesso/99/permissoes": () =>
        Promise.reject(new Error("x")),
    });
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledWith(
      "Falha de rede ao salvar perfil.",
    );
    expect(v.h().salvando).toBe(false);
  });

  it("salvar repetido após permissões falharem: PUT no perfil já criado, sem segundo POST", async () => {
    const v = await novoPronto({
      "PUT /api/v1/perfis-acesso/99/permissoes": falha(null),
    });
    await act(async () => v.h().salvar());
    expect(linhas()).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Completo","descricao":""}',
      "PUT /api/v1/perfis-acesso/99/permissoes [1]",
    ]);
    chamadas.length = 0;
    rotas["PUT /api/v1/perfis-acesso/99/permissoes"] = ok(null);
    rotas["PUT /api/v1/perfis-acesso/99"] = (c) => ok({ id: 99, ...c });
    await act(async () => v.h().salvar());
    expect(linhas()).toEqual([
      'PUT /api/v1/perfis-acesso/99 {"nome":"Completo","descricao":""}',
      "PUT /api/v1/perfis-acesso/99/permissoes [1]",
    ]);
    expect(m.toast.success).toHaveBeenCalledWith(
      "Novo perfil criado com sucesso!",
    );
  });

  it("salvar repetido cujo PUT falha com detalhe: um toast, sem PUT de permissões", async () => {
    const v = await novoPronto({
      "PUT /api/v1/perfis-acesso/99/permissoes": falha(null),
    });
    await act(async () => v.h().salvar());
    chamadas.length = 0;
    m.toast.error.mockClear();
    rotas["PUT /api/v1/perfis-acesso/99"] = falha({ detail: "Bloqueado" });
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledTimes(1);
    expect(m.toast.error).toHaveBeenCalledWith("Bloqueado");
    expect(linhas()).toHaveLength(1);
    expect(v.h().salvando).toBe(false);
  });

  // DEFEITO B2 (para o Corretor): o último commit avisa "Erro ao atualizar perfil." quando o
  // PUT do perfil já criado falha sem detalhe; o trabalho avisa "Erro ao criar perfil.".
  it("salvar repetido cujo PUT falha sem detalhe: 'Erro ao atualizar perfil.'", async () => {
    const v = await novoPronto({
      "PUT /api/v1/perfis-acesso/99/permissoes": falha(null),
    });
    await act(async () => v.h().salvar());
    m.toast.error.mockClear();
    rotas["PUT /api/v1/perfis-acesso/99"] = falha(null);
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledWith("Erro ao atualizar perfil.");
  });

  async function clinicaAbertaPronta(extra = {}) {
    instalarFetch({
      "GET /api/v1/perfis-acesso/10/permissoes": ok([1, 2]),
      "PUT /api/v1/perfis-acesso/10": (c) => ok({ id: 10, ...c }),
      "PUT /api/v1/perfis-acesso/10/permissoes": ok(null),
      ...extra,
    });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    await act(async () => v.h().mudarDescricao("Nova"));
    await act(async () => v.h().salvar());
    expect(v.h().modal).toBe("salvar");
    chamadas.length = 0;
    return v;
  }

  // DEFEITO B2: criou cópia (POST ok, permissões falharam) e depois "Atualizar" o perfil aberto.
  // Último commit: PUT no perfil aberto (10). Trabalho: reaproveita o 99 da cópia.
  it("novo (permissões falham) e depois atualizar: atualiza o perfil ABERTO (10)", async () => {
    const v = await clinicaAbertaPronta({
      "POST /api/v1/perfis-acesso": (c) => ok({ id: 99, ...c }),
      "PUT /api/v1/perfis-acesso/99/permissoes": falha(null),
    });
    await act(async () => v.h().salvarModal.trocarOpcao("novo"));
    await act(async () => v.h().salvarModal.mudarNome("Cópia nova"));
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas()[0]).toContain("POST /api/v1/perfis-acesso");
    chamadas.length = 0;
    await act(async () => v.h().salvar());
    await act(async () => v.h().salvarModal.trocarOpcao("atualizar"));
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas().map((l) => l.split(" {")[0])).toEqual([
      "PUT /api/v1/perfis-acesso/10",
      "PUT /api/v1/perfis-acesso/10/permissoes [1,2]",
    ]);
  });

  // DEFEITO B2: PUT 200/204 sem corpo. Último commit tolera (usa o perfil aberto);
  // trabalho chama res.json() sem proteção e cai em "Falha de rede".
  it("PUT do perfil ok sem corpo: grava as permissões e dá sucesso", async () => {
    const v = await clinicaAbertaPronta({
      "PUT /api/v1/perfis-acesso/10": okSemCorpo(),
    });
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas().map((l) => l.split(" {")[0])).toEqual([
      "PUT /api/v1/perfis-acesso/10",
      "PUT /api/v1/perfis-acesso/10/permissoes [1,2]",
    ]);
    expect(m.toast.success).toHaveBeenCalledWith(
      "Perfil atualizado com sucesso!",
    );
    expect(m.toast.error).not.toHaveBeenCalled();
  });
});
