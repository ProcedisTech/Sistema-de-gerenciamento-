import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { useEditorPerfil } from "./useEditorPerfil";
import { nomeFixoDoPerfil } from "./regrasPerfil";

// Mesmos mocks da captura L0: toast, api, supabase e URL da api simulados; fetch troca por teste.
const m = vi.hoisted(() => ({
  toast: { error: vi.fn(), success: vi.fn() },
  equipeList: vi.fn(),
  getSession: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock("../../../contexts/useToast.js", () => ({ useToast: () => m.toast }));
vi.mock("../../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: m.equipeList },
}));
vi.mock("../../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../../lib/supabaseClient", () => ({
  supabase: {
    auth: { getSession: m.getSession, signInWithPassword: m.signIn },
  },
}));

const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    modulo: "Agenda",
    nome: "Ver agenda",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    modulo: "Agenda",
    nome: "Criar agendamentos",
    descricao: "Marcar horário na agenda",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_EXCLUIR",
    modulo: "Agenda",
    nome: "Excluir agendamentos",
  },
  {
    permissaoId: 4,
    codigo: "AGENDA_APARECER",
    modulo: "Agenda",
    nome: "Aparecer na agenda",
  },
  {
    permissaoId: 5,
    codigo: "PACIENTE_VER",
    modulo: "Pacientes",
    nome: "Ver pacientes",
  },
  {
    permissaoId: 6,
    codigo: "PACIENTE_EDITAR",
    modulo: "Pacientes",
    nome: "Editar pacientes",
  },
];
const clinica = {
  id: 10,
  nome: "Recepção",
  descricao: "Atende o balcão",
  organizacaoSaudeDonaId: 5,
};
const global = {
  id: 20,
  nome: "Profissional",
  codigo: "PROFISSIONAL_CLINICO",
  descricao: "Modelo",
};
const padraoDaClinica = {
  id: 30,
  nome: "Recepção / Secretária",
  codigo: "SECRETARIA",
  organizacaoSaudeDonaId: 5,
};
const dono = { id: 1, nome: "Dono", codigo: "DONO" };
const profissionalDaClinica = {
  id: 25,
  nome: "Profissional Clínico",
  codigo: "PROFISSIONAL_CLINICO",
  organizacaoSaudeId: 5,
};
const perfis = [clinica, global, padraoDaClinica, profissionalDaClinica, dono];

const ok = (corpo) => ({ ok: true, json: async () => corpo });
const falha = (corpo) => ({ ok: false, json: async () => corpo });

let ordem;
let chamadas; // [{ metodo, url, corpo, credentials, cabecalhos }]
let rotas;

// rotas: { "GET /api/v1/...": resposta | (corpo) => resposta | Promise }
function instalarFetch(mapa = {}) {
  chamadas = [];
  rotas = mapa;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url, init = {}) => {
      const metodo = init.method || "GET";
      const corpo = init.body === undefined ? undefined : JSON.parse(init.body);
      chamadas.push({
        metodo,
        url,
        corpo,
        credentials: init.credentials,
        cabecalhos: Object.keys(init.headers || {}),
      });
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

function montar(props = {}) {
  const cbs = {
    onReload: vi.fn(async () => ordem.push("onReload")),
    onSaved: vi.fn((p) => ordem.push(["onSaved", p])),
    onBack: vi.fn((a) => ordem.push(["onBack", a])),
    onDirtyChange: vi.fn((v) => ordem.push(`onDirtyChange:${v}`)),
    onPerfilParaAbrirConsumido: vi.fn(),
  };
  const view = renderHook(
    (p) =>
      useEditorPerfil({
        perfisAcesso: perfis,
        permissoes: catalogo,
        usuarios: [],
        fetchHeaders: async () => ({ "X-Teste": "1" }),
        canEdit: true,
        ...cbs,
        ...p,
      }),
    { initialProps: props },
  );
  return { ...view, cbs, h: () => view.result.current };
}

async function abrirClinica(ids = [1, 2], extra = {}) {
  instalarFetch({
    "GET /api/v1/perfis-acesso/10/permissoes": ok(ids),
    ...extra.rotas,
  });
  const v = montar({ perfilParaAbrir: 10, ...extra.props });
  await waitFor(() => expect(v.h().carregando).toBe(false));
  await waitFor(() =>
    expect(v.h().marcadas).toBe(ids.filter((i) => i !== 4).length),
  );
  return v;
}

beforeEach(() => {
  ordem = [];
  vi.clearAllMocks();
  m.getSession.mockResolvedValue({
    data: { session: { user: { email: "teste@exemplo.invalid" } } },
  });
  m.signIn.mockResolvedValue({ error: null });
  m.equipeList.mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("novo perfil", () => {
  it("abre vazio, sem chamadas e sem toasts", () => {
    instalarFetch();
    const { h } = montar();
    expect(h()).toMatchObject({
      modoNovo: true,
      tituloNome: "",
      nome: "",
      sujo: false,
      carregando: false,
      marcadas: 0,
      totalFuncoes: 5,
      salvarDesabilitado: false,
    });
    expect(chamadas).toEqual([]);
    expect(m.toast.error).not.toHaveBeenCalled();
    expect(ordem).toEqual(["onDirtyChange:false"]);
    expect(h().textoBarra).toEqual({
      forte: "Perfil novo",
      resto: "0 de 5 funções · não atende",
      membros: "",
    });
  });

  it("sem perfis modelo, oferece os presets; com modelos, oferece as bases", () => {
    instalarFetch();
    expect(montar({ perfisAcesso: [] }).h().presets.length).toBeGreaterThan(0);
    const { h } = montar({
      perfisAcesso: [
        {
          id: 20,
          nome: "Profissional Clínico",
          codigo: "PROFISSIONAL_CLINICO",
          organizacaoSaudeId: 5,
        },
      ],
    });
    expect(h().presets).toEqual([]);
    expect(h().bases.map((b) => b.id)).toEqual([20]);
  });

  it("preset Secretaria marca as funções do preset e deixa sujo", async () => {
    instalarFetch();
    const { h } = montar({ perfisAcesso: [] });
    await act(async () => h().escolherBase("preset:SECRETARIA"));
    expect(h().base).toBe("preset:SECRETARIA");
    expect(h().sujo).toBe(true);
    expect(chamadas).toEqual([]);
  });

  it("base Profissional busca as permissões e marca 'atende na agenda' sozinha", async () => {
    // Clínica (25) e modelo (20) têm o mesmo código: a base é o primeiro da lista, o 20.
    instalarFetch({ "GET /api/v1/perfis-acesso/20/permissoes": ok([1]) });
    const { h } = montar();
    await act(async () => h().escolherBase("base:20"));
    expect(linhas()).toEqual(["GET /api/v1/perfis-acesso/20/permissoes"]);
    expect(chamadas[0]).toMatchObject({ credentials: "include" });
    expect(chamadas[0].cabecalhos).toContain("X-Teste");
    expect(h().atende).toBe(true);
    expect(h().marcadas).toBe(1);
  });
});

describe("editar perfil da clínica", () => {
  it("busca as permissões, consome o pedido e não fica sujo", async () => {
    const { h, cbs } = await abrirClinica([1, 2]);
    expect(linhas()).toEqual(["GET /api/v1/perfis-acesso/10/permissoes"]);
    expect(chamadas[0].credentials).toBe("include");
    expect(cbs.onPerfilParaAbrirConsumido).toHaveBeenCalledTimes(1);
    expect(h()).toMatchObject({
      modoNovo: false,
      tituloNome: "Recepção",
      nome: "Recepção",
      descricao: "Atende o balcão",
      sujo: false,
      marcadas: 2,
      nomeFixo: false,
      podeExcluir: true,
    });
    expect(h().textoBarra.forte).toBe("Nada para salvar");
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it("com membros ativos: barra e lista de nomes; membro inativo não conta nos nomes", async () => {
    const usuarios = [
      { id: 1, perfilAcessoId: 10, nomeCompleto: "Pessoa0", ativo: true },
      { id: 2, perfilAcessoId: 10, nomeCompleto: "Pessoa1" },
      { id: 3, perfilAcessoId: 10, nomeCompleto: "Inativa", ativo: false },
    ];
    const { h } = await abrirClinica([1, 2], { props: { usuarios } });
    expect(h().nomesMembros).toEqual(["Pessoa0", "Pessoa1"]);
    expect(h().temMembros).toBe(true);
    expect(h().podeExcluir).toBe(false);
    await act(async () => h().mudarDescricao("outra"));
    expect(h().textoBarra).toEqual({
      forte: "1 alteração não salva",
      resto: "2 de 5 funções · não atende",
      membros: " · vale para 2 pessoas assim que salvar",
    });
  });

  it("só membro inativo: sem botão de excluir (continua em uso)", async () => {
    const usuarios = [
      { id: 3, perfilAcessoId: 10, nomeCompleto: "X", ativo: false },
    ];
    const { h } = await abrirClinica([1, 2], { props: { usuarios } });
    expect(h().podeExcluir).toBe(false);
    expect(h().temMembros).toBe(true);
  });

  it("padrão da clínica: nome fixo canônico, modal bloqueado e ainda pode excluir", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/30/permissoes": ok([1, 2]) });
    const v = montar({ perfilParaAbrir: 30 });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect(v.h()).toMatchObject({
      nomeFixo: true,
      nome: "Recepção / Secretária",
      podeExcluir: true,
    });
    await act(async () => v.h().mudarDescricao("mudou"));
    await act(async () => v.h().salvar());
    expect(v.h().modal).toBe("salvar");
    expect(v.h().salvarModal).toMatchObject({
      opcao: "novo",
      padraoBloqueado: true,
      nomeNovo: "Recepção / Secretária (Personalizado)",
      descricaoNovo: "mudou",
    });
    await act(async () => v.h().salvarModal.trocarOpcao("atualizar"));
    expect(v.h().salvarModal.opcao).toBe("novo");
  });

  it("abre A e logo B; a resposta de A chega depois da de B e é descartada", async () => {
    let soltarA;
    instalarFetch({
      "GET /api/v1/perfis-acesso/10/permissoes": new Promise((r) => {
        soltarA = r;
      }),
      "GET /api/v1/perfis-acesso/30/permissoes": ok([5, 6]),
    });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().carregando).toBe(true));
    v.rerender({ perfilParaAbrir: 30 });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect([...v.h().ids].sort()).toEqual([5, 6]);
    await act(async () => soltarA(ok([1, 2, 3])));
    expect([...v.h().ids].sort()).toEqual([5, 6]);
    expect(v.h()).toMatchObject({
      nome: "Recepção / Secretária",
      carregando: false,
      erroCarga: false,
    });
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it("DONO: o pedido é consumido sem abrir nada", async () => {
    instalarFetch();
    const v = montar({ perfilParaAbrir: 1 });
    await waitFor(() =>
      expect(v.cbs.onPerfilParaAbrirConsumido).toHaveBeenCalledTimes(1),
    );
    expect(chamadas).toEqual([]);
    expect(v.h().modoNovo).toBe(true);
  });

  it("id inexistente: não consome e não busca", async () => {
    instalarFetch();
    const v = montar({ perfilParaAbrir: 999 });
    expect(chamadas).toEqual([]);
    expect(v.cbs.onPerfilParaAbrirConsumido).not.toHaveBeenCalled();
    expect(v.h().modoNovo).toBe(true);
  });
});

describe("perfil global abre como cópia", () => {
  it("vira perfil novo 'Cópia de ...', com as permissões do original e já sujo", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/20/permissoes": ok([1, 2]) });
    const v = montar({ perfilParaAbrir: 20 });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect(linhas()).toEqual(["GET /api/v1/perfis-acesso/20/permissoes"]);
    expect(v.h()).toMatchObject({
      modoNovo: true,
      nome: "Cópia de Profissional",
      sujo: true,
      base: "base:20",
      tituloNome: "",
    });
    expect(ordem).toContain("onDirtyChange:true");
    expect(v.cbs.onPerfilParaAbrirConsumido).toHaveBeenCalledTimes(1);
  });

  it("modelo sem permissões: avisa 'modelo vazio' e bloqueia salvar, sem toast", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/20/permissoes": ok([]) });
    const v = montar({ perfilParaAbrir: 20 });
    await waitFor(() => expect(v.h().modeloVazio).toBe(true));
    expect(v.h().salvarDesabilitado).toBe(true);
    expect(m.toast.error).not.toHaveBeenCalled();
  });

  it("copiar perfil da clínica (copy:10) também abre como novo", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([1, 2]) });
    const v = montar({ perfilParaAbrir: "copy:10" });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    expect(v.h()).toMatchObject({
      modoNovo: true,
      nome: "Cópia de Recepção",
      sujo: true,
    });
  });
});

describe("carregando e erro ao carregar", () => {
  it("carregando enquanto a busca não responde; Salvar bloqueado e campos desabilitados", async () => {
    let soltar;
    instalarFetch({
      "GET /api/v1/perfis-acesso/10/permissoes": new Promise((r) => {
        soltar = r;
      }),
    });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().carregando).toBe(true));
    expect(v.h()).toMatchObject({
      salvarDesabilitado: true,
      campoDesabilitado: true,
    });
    await act(async () => soltar(ok([1])));
    await waitFor(() => expect(v.h().carregando).toBe(false));
    expect(v.h().marcadas).toBe(1);
    expect(v.h().salvarDesabilitado).toBe(true); // nada mudou
  });

  const MSG =
    "Erro ao buscar permissões do perfil. Tente abrir o perfil novamente.";
  it.each([
    ["HTTP 500", () => falha(null)],
    ["rede", () => Promise.reject(new Error("rede"))],
    ["formato inválido", () => ok({ nao: "lista" })],
  ])("erro %s: toast, erroCarga e Salvar bloqueado", async (_n, resp) => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": resp });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().erroCarga).toBe(true));
    expect(m.toast.error).toHaveBeenCalledWith(MSG);
    expect(m.toast.error).toHaveBeenCalledTimes(1);
    expect(v.h()).toMatchObject({
      carregando: false,
      salvarDesabilitado: true,
    });
    expect(v.cbs.onPerfilParaAbrirConsumido).toHaveBeenCalledTimes(1);
  });
});

describe("módulo todo / parcial / nenhum", () => {
  const modulo = (h, chave) => h().modulos.find((x) => x.key === chave);
  it("todo marcado", async () => {
    const { h } = await abrirClinica([1, 2, 3, 5, 6]);
    expect(modulo(h, "agenda")).toMatchObject({
      contagem: "3 de 3 funções",
      nivelAtual: "3",
    });
    expect(modulo(h, "agenda").niveis.map((n) => n[1])).toEqual([
      "Sem acesso",
      "Só ver",
      "Ver e editar",
      "Tudo",
    ]);
    expect(modulo(h, "pacientes").contagem).toBe("2 de 2 funções");
    expect(modulo(h, "pacientes").niveis.map((n) => n[1])).toEqual([
      "Sem acesso",
      "Só ver",
      "Ver e editar",
    ]);
    expect(modulo(h, "agenda").aberto).toBe(false);
    await act(async () => h().alternarModulo("agenda"));
    expect(modulo(h, "agenda").aberto).toBe(true);
    expect(
      modulo(h, "agenda").grupos.map((g) => [g.titulo, g.marcadas, g.total]),
    ).toEqual([
      ["Ver", 1, 1],
      ["Fazer", 1, 1],
      ["Ações sensíveis", 1, 1],
    ]);
  });

  it("parcial (Ver e Excluir) é 'Personalizado' sem nível; Pacientes 'Nada liberado'", async () => {
    const { h } = await abrirClinica([1, 3]);
    expect(modulo(h, "agenda")).toMatchObject({
      contagem: "Personalizado",
      nivelAtual: null,
    });
    expect(
      modulo(h, "agenda").grupos.map((g) => [g.titulo, g.marcadas, g.total]),
    ).toEqual([
      ["Ver", 1, 1],
      ["Fazer", 0, 1],
      ["Ações sensíveis", 1, 1],
    ]);
    expect(modulo(h, "pacientes")).toMatchObject({
      contagem: "Nada liberado",
      nivelAtual: "0",
    });
  });

  it("nenhuma função marcada: tudo 'Nada liberado'", async () => {
    instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([]) });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().carregando).toBe(false));
    expect(v.h().modulos.map((x) => x.contagem)).toEqual([
      "Nada liberado",
      "Nada liberado",
    ]);
  });

  it("nível Agenda 'Ver e editar' marca 2 de 3 e deixa sujo", async () => {
    const { h } = await abrirClinica([]);
    await act(async () => h().definirNivel("agenda", "2"));
    expect(modulo(h, "agenda")).toMatchObject({
      contagem: "2 de 3 funções",
      nivelAtual: "2",
    });
    expect(h().sujo).toBe(true);
    await act(async () => h().definirNivel("agenda", "0"));
    expect(h().sujo).toBe(false);
  });
});

describe("salvar perfil novo", () => {
  async function novoPronto(nome = "Completo") {
    instalarFetch({
      "POST /api/v1/perfis-acesso": (c) => ok({ id: 99, ...c }),
      "PUT /api/v1/perfis-acesso/99/permissoes": ok(null),
    });
    const v = montar();
    await act(async () => v.h().mudarNome(nome));
    await act(async () => v.h().alternarFuncao(1));
    await act(async () => v.h().alternarFuncao(5));
    return v;
  }

  it("POST do perfil e só depois PUT das permissões; toast e callbacks na ordem", async () => {
    const v = await novoPronto();
    ordem.length = 0;
    await act(async () => v.h().salvar());
    expect(linhas()).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Completo","descricao":""}',
      "PUT /api/v1/perfis-acesso/99/permissoes [1,5]",
    ]);
    expect(chamadas.every((c) => c.credentials === "include")).toBe(true);
    expect(
      chamadas
        .filter((c) => c.metodo !== "GET")
        .every((c) => c.cabecalhos.includes("Content-Type")),
    ).toBe(true);
    expect(m.toast.success).toHaveBeenCalledWith(
      "Novo perfil criado com sucesso!",
    );
    expect(v.cbs.onSaved).toHaveBeenCalledWith({
      id: 99,
      nome: "Completo",
      descricao: "",
    });
    expect(ordem).toEqual([
      "onReload",
      ["onSaved", { id: 99, nome: "Completo", descricao: "" }],
      "onDirtyChange:false",
      ["onBack", { semGuarda: true }],
    ]);
  });

  it("nome repetido no cliente: toast e nenhuma chamada", async () => {
    instalarFetch();
    const v = montar();
    await act(async () => v.h().mudarNome("recepção"));
    expect(v.h().nomeRepetido).toBe(true);
    expect(v.h().mensagemRepetido).toBe(
      "Já existe um perfil com este nome nesta clínica.",
    );
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledWith(
      "Já existe um perfil com este nome nesta clínica.",
    );
    expect(chamadas).toEqual([]);
  });

  it("nome repetido (erro do servidor): mostra o detalhe do servidor, sem PUT", async () => {
    instalarFetch({
      "POST /api/v1/perfis-acesso": falha({
        detail: "Já existe um perfil com este nome (servidor)",
      }),
    });
    const v = montar();
    await act(async () => v.h().mudarNome("Biomédica"));
    await act(async () => v.h().alternarFuncao(1));
    await act(async () => v.h().salvar());
    expect(linhas()).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Biomédica","descricao":""}',
    ]);
    expect(m.toast.error).toHaveBeenCalledWith(
      "Já existe um perfil com este nome (servidor)",
    );
    expect(v.cbs.onBack).not.toHaveBeenCalled();
    expect(v.h().salvando).toBe(false);
  });

  it("erro do servidor sem detalhe: 'Erro ao criar perfil.'", async () => {
    instalarFetch({ "POST /api/v1/perfis-acesso": falha(null) });
    const v = montar();
    await act(async () => v.h().mudarNome("Biomédica"));
    await act(async () => v.h().alternarFuncao(1));
    await act(async () => v.h().salvar());
    expect(m.toast.error).toHaveBeenCalledWith("Erro ao criar perfil.");
  });

  it("salvando: fica verdadeiro enquanto o POST não responde", async () => {
    let soltar;
    instalarFetch({
      "POST /api/v1/perfis-acesso": new Promise((r) => {
        soltar = r;
      }),
    });
    const v = montar();
    await act(async () => v.h().mudarNome("Pendente"));
    await act(async () => v.h().alternarFuncao(1));
    await act(async () => {
      v.h().salvar();
    });
    expect(v.h()).toMatchObject({ salvando: true, salvarDesabilitado: true });
    await act(async () => soltar(falha(null)));
    expect(v.h().salvando).toBe(false);
  });

  it("trava durante o salvar: matriz desabilitada e marcar função/mudar nível não fazem nada", async () => {
    let soltar;
    instalarFetch({
      "POST /api/v1/perfis-acesso": new Promise((r) => {
        soltar = r;
      }),
    });
    const v = montar();
    await act(async () => v.h().mudarNome("Trava"));
    await act(async () => v.h().alternarFuncao(1));
    expect(v.h().campoDesabilitado).toBe(false);
    await act(async () => {
      v.h().salvar();
    });
    expect(v.h().salvando).toBe(true);
    expect(v.h().campoDesabilitado).toBe(true);
    const antes = [...v.h().ids];
    await act(async () => v.h().alternarFuncao(3));
    await act(async () => v.h().definirNivel("agenda", "3"));
    expect(v.h().ids).toEqual(antes);
    await act(async () => soltar(falha(null)));
    expect(v.h().campoDesabilitado).toBe(false);
  });
});

describe("perfil sem nenhuma função", () => {
  it("abre o aviso, 'Voltar' não grava; 'Salvar assim mesmo' faz POST e PUT []", async () => {
    instalarFetch({
      "POST /api/v1/perfis-acesso": (c) => ok({ id: 99, ...c }),
      "PUT /api/v1/perfis-acesso/99/permissoes": ok(null),
    });
    const v = montar();
    await act(async () => v.h().mudarNome("Sem funções"));
    await act(async () => v.h().salvar());
    expect(v.h().modal).toBe("semFuncao");
    expect(chamadas).toEqual([]);
    await act(async () => v.h().fecharModal());
    expect(v.h().modal).toBe(null);
    expect(chamadas).toEqual([]);
    await act(async () => v.h().salvar());
    ordem.length = 0;
    await act(async () => v.h().salvarMesmoSemFuncao());
    expect(linhas()).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Sem funções","descricao":""}',
      "PUT /api/v1/perfis-acesso/99/permissoes []",
    ]);
    expect(m.toast.success).toHaveBeenCalledWith(
      "Novo perfil criado com sucesso!",
    );
    expect(ordem).toEqual([
      "onReload",
      ["onSaved", { id: 99, nome: "Sem funções", descricao: "" }],
      "onDirtyChange:false",
      ["onBack", { semGuarda: true }],
    ]);
  });
});

describe("atualizar perfil existente (modal Salvar)", () => {
  async function ate(salvarModalConfirmar = true, extra = {}) {
    const v = await abrirClinica([1, 2], extra);
    await act(async () => v.h().mudarDescricao("Atende balcão e telefone"));
    await act(async () => v.h().salvar());
    expect(v.h().modal).toBe("salvar");
    if (salvarModalConfirmar) {
      ordem.length = 0;
      chamadas.length = 0;
    }
    return v;
  }

  it("o modal abre sugerindo '<nome> (Personalizado)' com a descrição do formulário", async () => {
    const v = await ate();
    expect(v.h().salvarModal).toMatchObject({
      opcao: "atualizar",
      nomeNovo: "Recepção (Personalizado)",
      descricaoNovo: "Atende balcão e telefone",
      padraoBloqueado: false,
    });
    expect(chamadas).toEqual([]);
  });

  it("PUT leva o nome sugerido do modal (comportamento de hoje) e depois PUT das permissões", async () => {
    const v = await ate();
    rotas["PUT /api/v1/perfis-acesso/10"] = (c) => ok({ id: 10, ...c });
    rotas["PUT /api/v1/perfis-acesso/10/permissoes"] = ok(null);
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas()).toEqual([
      'PUT /api/v1/perfis-acesso/10 {"nome":"Recepção (Personalizado)","descricao":"Atende balcão e telefone"}',
      "PUT /api/v1/perfis-acesso/10/permissoes [1,2]",
    ]);
    expect(m.toast.success).toHaveBeenCalledWith(
      "Perfil atualizado com sucesso!",
    );
    expect(ordem).toEqual([
      "onReload",
      [
        "onSaved",
        {
          id: 10,
          nome: "Recepção (Personalizado)",
          descricao: "Atende balcão e telefone",
        },
      ],
      "onDirtyChange:false",
      ["onBack", { semGuarda: true }],
    ]);
  });

  it("nome digitado no modal vai no PUT", async () => {
    const v = await ate();
    rotas["PUT /api/v1/perfis-acesso/10"] = (c) => ok({ id: 10, ...c });
    await act(async () => v.h().salvarModal.mudarNome("Recepção"));
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas()[0]).toBe(
      'PUT /api/v1/perfis-acesso/10 {"nome":"Recepção","descricao":"Atende balcão e telefone"}',
    );
  });

  it("opção 'novo': POST com o nome/descrição do modal e PUT das permissões no id novo", async () => {
    const v = await ate();
    rotas["POST /api/v1/perfis-acesso"] = (c) => ok({ id: 99, ...c });
    rotas["PUT /api/v1/perfis-acesso/99/permissoes"] = ok(null);
    await act(async () => v.h().salvarModal.trocarOpcao("novo"));
    await act(async () => v.h().salvarModal.mudarNome("Recepção Avançada"));
    await act(async () => v.h().salvarModal.mudarDescricao("outra"));
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas()).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Recepção Avançada","descricao":"outra"}',
      "PUT /api/v1/perfis-acesso/99/permissoes [1,2]",
    ]);
    expect(m.toast.success).toHaveBeenCalledWith(
      "Novo perfil criado com sucesso!",
    );
    expect(ordem).toEqual([
      "onReload",
      ["onSaved", { id: 99, nome: "Recepção Avançada", descricao: "outra" }],
      "onDirtyChange:false",
      ["onBack", { semGuarda: true }],
    ]);
  });

  it("opção 'novo' com nome repetido: aviso no modal e nada é enviado", async () => {
    const v = await ate();
    await act(async () => v.h().salvarModal.trocarOpcao("novo"));
    await act(async () => v.h().salvarModal.mudarNome("Recepção"));
    expect(v.h().salvarModal.nomeRepetido).toBe(true);
    await act(async () => v.h().salvarModal.confirmar());
    expect(chamadas).toEqual([]);
  });

  it("erro do servidor no PUT do perfil: toast com o detalhe, sem PUT das permissões", async () => {
    const v = await ate();
    rotas["PUT /api/v1/perfis-acesso/10"] = falha({
      detail: "Perfil bloqueado pelo servidor",
    });
    await act(async () => v.h().salvarModal.confirmar());
    expect(linhas()).toHaveLength(1);
    expect(m.toast.error).toHaveBeenCalledWith(
      "Perfil bloqueado pelo servidor",
    );
    expect(v.cbs.onBack).not.toHaveBeenCalled();
    expect(v.cbs.onSaved).not.toHaveBeenCalled();
  });

  it("falha de rede: 'Falha de rede ao salvar perfil.'", async () => {
    const v = await ate();
    rotas["PUT /api/v1/perfis-acesso/10"] = () =>
      Promise.reject(new Error("x"));
    await act(async () => v.h().salvarModal.confirmar());
    expect(m.toast.error).toHaveBeenCalledWith(
      "Falha de rede ao salvar perfil.",
    );
    expect(v.cbs.onBack).not.toHaveBeenCalled();
  });

  it("permissões falham: toast, recarrega, mas não chama onSaved nem onBack", async () => {
    const v = await ate();
    rotas["PUT /api/v1/perfis-acesso/10"] = (c) => ok({ id: 10, ...c });
    rotas["PUT /api/v1/perfis-acesso/10/permissoes"] = falha(null);
    await act(async () => v.h().salvarModal.confirmar());
    expect(m.toast.error).toHaveBeenCalledWith(
      "Perfil salvo, mas houve erro ao atribuir permissões.",
    );
    expect(ordem).toEqual(["onReload"]);
    expect(m.toast.success).not.toHaveBeenCalled();
  });

  it("salvando: fecharModal não fecha enquanto grava", async () => {
    const v = await ate();
    let soltar;
    rotas["PUT /api/v1/perfis-acesso/10"] = new Promise((r) => {
      soltar = r;
    });
    await act(async () => {
      v.h().salvarModal.confirmar();
    });
    expect(v.h().salvando).toBe(true);
    await act(async () => v.h().fecharModal());
    expect(v.h().modal).toBe("salvar");
    await act(async () => soltar(falha(null)));
    expect(v.h().salvando).toBe(false);
  });
});

describe("excluir perfil", () => {
  async function aberto(extra) {
    const v = await abrirClinica([1, 2], extra);
    await act(async () => v.h().excluir.abrir());
    expect(v.h().modal).toBe("excluir");
    chamadas.length = 0;
    ordem.length = 0;
    return v;
  }
  const digitar = async (v, s = "senha") =>
    act(async () => v.h().excluir.mudarSenha(s));
  const confirmar = (v) => act(async () => v.h().excluir.confirmar());

  it("sem uso: confere a senha, lista a equipe, DELETE, toast e callbacks na ordem", async () => {
    const v = await aberto({
      rotas: { "DELETE /api/v1/perfis-acesso/10": ok(null) },
    });
    await digitar(v, "12345678901");
    await confirmar(v);
    expect(m.signIn).toHaveBeenCalledWith({
      email: "teste@exemplo.invalid",
      password: "12345678901",
    });
    expect(m.equipeList).toHaveBeenCalledTimes(1);
    expect(linhas()).toEqual(["DELETE /api/v1/perfis-acesso/10"]);
    expect(chamadas[0].credentials).toBe("include");
    expect(chamadas[0].cabecalhos).toContain("X-Teste");
    expect(m.toast.success).toHaveBeenCalledWith("Perfil excluído.");
    expect(ordem).toEqual([
      "onDirtyChange:false",
      ["onBack", { semGuarda: true }],
      "onReload",
    ]);
    expect(v.h().modal).toBe(null);
  });

  it("sem senha digitada, não faz nada", async () => {
    const v = await aberto();
    await confirmar(v);
    expect(m.getSession).not.toHaveBeenCalled();
    expect(chamadas).toEqual([]);
  });

  it("senha errada", async () => {
    m.signIn.mockResolvedValue({ error: new Error("x") });
    const v = await aberto();
    await digitar(v, "errada");
    await confirmar(v);
    expect(v.h().excluir.erro).toBe(
      "Senha incorreta. Verifique e tente novamente.",
    );
    expect(m.equipeList).not.toHaveBeenCalled();
    expect(chamadas).toEqual([]);
  });

  it("senha indisponível (sem sessão)", async () => {
    m.getSession.mockResolvedValue({ data: { session: null } });
    const v = await aberto();
    await digitar(v);
    await confirmar(v);
    expect(v.h().excluir.erro).toBe(
      "Não foi possível conferir sua senha. Entre de novo e tente outra vez.",
    );
    expect(m.signIn).not.toHaveBeenCalled();
  });

  it("com uso (servidor): 1 pessoa", async () => {
    m.equipeList.mockResolvedValue([
      { perfilAcessoId: 10 },
      { perfilAcessoId: 11 },
    ]);
    const v = await aberto();
    await digitar(v);
    await confirmar(v);
    expect(v.h().excluir.erro).toBe(
      "1 pessoa usa este perfil. Troque o perfil dela antes de excluir.",
    );
    expect(chamadas).toEqual([]);
    expect(m.toast.success).not.toHaveBeenCalled();
  });

  it("com uso (servidor): 2 pessoas, lista no formato { content }", async () => {
    m.equipeList.mockResolvedValue({
      content: [{ perfilAcessoId: 10 }, { perfilAcessoId: 10 }],
    });
    const v = await aberto();
    await digitar(v);
    await confirmar(v);
    expect(v.h().excluir.erro).toBe(
      "2 pessoas usam este perfil. Troque o perfil delas antes de excluir.",
    );
    expect(chamadas).toEqual([]);
  });

  it("DELETE recusado: mostra o detalhe do servidor e continua no editor", async () => {
    const v = await aberto({
      rotas: {
        "DELETE /api/v1/perfis-acesso/10": falha({
          detail: "Perfil em uso (servidor)",
        }),
      },
    });
    await digitar(v);
    await confirmar(v);
    expect(v.h().excluir.erro).toBe("Perfil em uso (servidor)");
    expect(m.toast.success).not.toHaveBeenCalled();
    expect(v.cbs.onBack).not.toHaveBeenCalled();
    expect(v.h().modal).toBe("excluir");
  });

  it("fechar limpa senha e erro", async () => {
    const v = await aberto();
    await digitar(v, "abc");
    await act(async () => v.h().excluir.fechar());
    expect(v.h().modal).toBe(null);
    expect(v.h().excluir.senha).toBe("");
  });

  it("com uso (prop usuarios): sem botão de excluir", async () => {
    const v = await abrirClinica([1, 2], {
      props: { usuarios: [{ id: 1, perfilAcessoId: 10, nomeCompleto: "A" }] },
    });
    expect(v.h().podeExcluir).toBe(false);
  });
});

describe("cancelar", () => {
  it("chama onBack sem argumento (com guarda de alterações na casca)", () => {
    instalarFetch();
    const { h, cbs } = montar();
    act(() => h().cancelar());
    expect(cbs.onBack).toHaveBeenCalledWith();
  });
});

// Divergências do código novo em relação à captura do antigo (viram teste verde quando corrigidas).
describe("divergências conhecidas da captura (it.fails)", () => {
  it("módulo sem 'Tudo' todo marcado: o nível atual é um dos botões", async () => {
    const { h } = await abrirClinica([1, 2, 3, 5, 6]);
    const pac = h().modulos.find((x) => x.key === "pacientes");
    expect(pac.niveis.map((n) => n[0])).toContain(pac.nivelAtual);
  });

  it("a captura envia só os cabeçalhos do fetchHeaders no GET (sem Content-Type)", async () => {
    await abrirClinica([1, 2]);
    expect(chamadas[0].cabecalhos).toEqual(["X-Teste"]);
  });

  it("a captura envia só os cabeçalhos do fetchHeaders no DELETE (sem Content-Type)", async () => {
    instalarFetch({
      "GET /api/v1/perfis-acesso/10/permissoes": ok([1, 2]),
      "DELETE /api/v1/perfis-acesso/10": ok(null),
    });
    const v = montar({ perfilParaAbrir: 10 });
    await waitFor(() => expect(v.h().marcadas).toBe(2));
    await act(async () => v.h().excluir.abrir());
    await act(async () => v.h().excluir.mudarSenha("x"));
    await act(async () => v.h().excluir.confirmar());
    const del = chamadas.find((c) => c.metodo === "DELETE");
    expect(del.cabecalhos).toEqual(["X-Teste"]);
  });
});

describe("Onda 2 corretor: Só ver, bases da clínica e perfil padrão", () => {
  const catalogoVer = [
    ...catalogo,
    {
      permissaoId: 7,
      codigo: "AGENDA_PROPRIA_VER",
      modulo: "Agenda",
      nome: "Ver agenda própria",
    },
  ];
  const marcadasDe = (h) => h().ids;

  it("Só ver marca exatamente as raízes do módulo e desmarca as outras funções", async () => {
    const { h } = await abrirClinica([2], {
      props: { permissoes: catalogoVer },
    });
    await act(async () => h().definirNivel("agenda", "1"));
    expect([...marcadasDe(h)].sort()).toEqual([1, 7]);
  });

  it("Só ver desmarca função de ver que não é raiz (AGENDA_MULTI_VER)", async () => {
    const multi = {
      permissaoId: 8,
      codigo: "AGENDA_MULTI_VER",
      modulo: "Agenda",
      nome: "Ver agenda de todos",
    };
    const { h } = await abrirClinica([1, 8], {
      props: { permissoes: [...catalogoVer, multi] },
    });
    await act(async () => h().definirNivel("agenda", "1"));
    expect([...marcadasDe(h)].sort()).toEqual([1, 7]);
  });

  it("bases: 4 códigos ou apelido de nível, inclusive modelos, em ordem fixa; preset só sem base", () => {
    instalarFetch();
    const base = (id, codigo, org = 5) => ({
      id,
      codigo,
      nome: `x${id}`,
      organizacaoSaudeId: org,
    });
    const { h } = montar({
      perfisAcesso: [
        base(1, "APOIO"),
        base(2, "SECRETARIA"),
        base(3, "ADMINISTRADOR"),
        base(4, "PROFISSIONAL_CLINICO"),
        base(5, "SECRETARIA", undefined),
        base(6, "NIVEL_3", undefined),
        base(7, "SOCIO"),
        base(8, "DONO"),
      ],
    });
    // Uma base por tipo (a primeira da lista); NIVEL_3 não é base.
    expect(h().bases.map((b) => [b.id, b.nome])).toEqual([
      [4, "Profissional Clínico"],
      [2, "Recepção / Secretária"],
      [3, "Administrador"],
      [1, "Apoio / Auxiliar"],
    ]);
    expect(h().presets).toEqual([]);
    const sem = montar({
      perfisAcesso: [base(7, "SOCIO"), base(9, "CST_a")],
    }).h();
    expect(sem.bases).toEqual([]);
    expect(sem.presets.map((p) => p.id)).toEqual([
      "PROFISSIONAL_CLINICO",
      "SECRETARIA",
      "ADMINISTRADOR",
      "APOIO",
    ]);
  });

  it.each([
    ["SOCIO", true],
    ["ADMINISTRADOR", true],
    ["CST_abc", false],
  ])(
    "perfil %s: padrão = %s (nome fixo e sem 'atualizar')",
    async (codigo, padrao) => {
      instalarFetch({ "GET /api/v1/perfis-acesso/77/permissoes": ok([1]) });
      const v = montar({
        perfisAcesso: [{ id: 77, codigo, nome: "Nome", organizacaoSaudeId: 5 }],
        perfilParaAbrir: 77,
      });
      await waitFor(() => expect(v.h().marcadas).toBe(1));
      expect(v.h().nomeFixo).toBe(padrao);
      expect(v.h().salvarModal.padraoBloqueado).toBe(padrao);
    },
  );

  it("nome das pessoas: só o primeiro nome", async () => {
    const usuarios = [
      { id: 1, perfilAcessoId: 10, nomeCompleto: "Mariana Lima", ativo: true },
      { id: 2, perfilAcessoId: 10, usuarioNome: "Beatriz  Silva", ativo: true },
    ];
    const { h } = await abrirClinica([1, 2], { props: { usuarios } });
    expect(h().nomesMembros).toEqual(["Mariana", "Beatriz"]);
  });
});

describe("Onda 2 corretor-final3: volta ao comportamento de hoje", () => {
  const cli = (id, codigo, nome, extra = {}) => ({
    id,
    codigo,
    nome,
    organizacaoSaudeId: 5,
    ...extra,
  });
  const abrir = async (perfil, ids = [1, 2], props = {}) => {
    instalarFetch({
      [`GET /api/v1/perfis-acesso/${perfil.id}/permissoes`]: ok(ids),
    });
    const v = montar({
      perfisAcesso: [perfil],
      perfilParaAbrir: perfil.id,
      ...props,
    });
    await waitFor(() => expect(v.h().carregando).toBe(false));
    await waitFor(() => expect(v.h().ids).toEqual(expect.arrayContaining(ids)));
    return v;
  };

  describe("A1: nome sugerido ao atualizar", () => {
    it("perfil personalizado parte do nome DIGITADO, não do nome salvo", async () => {
      const v = await abrir(cli(10, "CST_rec", "Recepção"));
      await act(async () => v.h().mudarNome("Recepção Plus"));
      await act(async () => v.h().salvar());
      expect(v.h().salvarModal.nomeNovo).toBe("Recepção Plus (Personalizado)");
    });

    it("perfil padrão parte do nome canônico, mesmo com outro nome salvo", async () => {
      const v = await abrir(cli(77, "SECRETARIA", "Recepção 2"));
      await act(async () => v.h().mudarDescricao("mudou"));
      await act(async () => v.h().salvar());
      expect(v.h().salvarModal.nomeNovo).toBe(
        "Recepção / Secretária (Personalizado)",
      );
    });
  });

  describe("A2: Só ver em módulo sem raiz", () => {
    const comCatalogo = [
      ...catalogo,
      {
        permissaoId: 9,
        codigo: "CLINICA_CATALOGO_CRIAR",
        modulo: "Catálogo",
        nome: "Criar serviço",
      },
      {
        permissaoId: 10,
        codigo: "CLINICA_CATALOGO_VER",
        modulo: "Catálogo",
        nome: "Ver catálogo",
      },
    ];
    it("o módulo é marcado sem raiz e o clique em Só ver não muda nada", async () => {
      const v = await abrir(cli(10, "CST_rec", "Recepção"), [1, 9], {
        permissoes: comCatalogo,
      });
      const mod = (k) => v.h().modulos.find((x) => x.key === k);
      expect(mod("catalogo").semRaiz).toBe(true);
      expect(mod("agenda").semRaiz).toBe(false);
      const antes = [...v.h().ids];
      await act(async () => v.h().definirNivel("catalogo", "1"));
      expect(v.h().ids).toEqual(antes);
      expect(v.h().sujo).toBe(false);
    });
  });

  describe("A3 e A4: bases", () => {
    const base = (id, codigo, org) => ({
      id,
      codigo,
      nome: `x${id}`,
      organizacaoSaudeId: org,
    });
    it("clínica e modelo global com o mesmo código: uma base só, a primeira da lista", () => {
      instalarFetch();
      const ids = (lista) =>
        montar({ perfisAcesso: lista })
          .h()
          .bases.map((b) => b.id);
      expect(ids([base(1, "APOIO"), base(2, "APOIO", 5)])).toEqual([1]);
      expect(ids([base(2, "APOIO", 5), base(1, "APOIO")])).toEqual([2]);
    });

    it("NIVEL_3 e NIVEL_4 não são base; NIVEL_1, 2 e 5 são", () => {
      instalarFetch();
      const bases = (...codigos) =>
        montar({
          perfisAcesso: codigos.map((c, i) => base(i + 1, c, 5)),
        })
          .h()
          .bases.map((b) => b.nome);
      expect(bases("NIVEL_3", "NIVEL_4")).toEqual([]);
      expect(bases("NIVEL_1", "NIVEL_2", "NIVEL_5")).toEqual([
        "Recepção / Secretária",
        "Administrador",
        "Apoio / Auxiliar",
      ]);
      expect(bases("SECRETARIA", "SOCIO", "DONO", "CST_a")).toEqual([
        "Recepção / Secretária",
      ]);
    });
  });

  describe("A5: atende na agenda", () => {
    it.each([
      [
        "código PROFISSIONAL_CLINICO",
        cli(25, "PROFISSIONAL_CLINICO", "Equipe"),
      ],
      [
        "campo aparece na agenda",
        cli(26, "CST_a", "Bio", { apareceNaAgenda: true }),
      ],
      [
        "nome com profissional",
        cli(27, "CST_b", "Cópia de PROFISSIONAL Sênior"),
      ],
    ])("ao abrir, liga (%s) sem deixar o perfil sujo", async (_n, perfil) => {
      const v = await abrir(perfil, [1]);
      expect(v.h().atende).toBe(true);
      expect(v.h().sujo).toBe(false);
    });

    it("não liga com o campo como texto nem com nome sem a palavra", async () => {
      const v = await abrir(
        cli(28, "CST_c", "Recepção", { apareceNaAgenda: "true" }),
        [1],
      );
      expect(v.h().atende).toBe(false);
    });

    it("ao clicar numa base, liga pelo nome do perfil (o botão mostra o nome fixo)", async () => {
      instalarFetch({ "GET /api/v1/perfis-acesso/3/permissoes": ok([1]) });
      const { h } = montar({
        perfisAcesso: [cli(3, "SECRETARIA", "Secretária Profissional")],
      });
      await act(async () => h().escolherBase("base:3"));
      expect(h().atende).toBe(true);
    });

    it("modelo pronto Profissional Clínico liga; os demais desligam", async () => {
      instalarFetch();
      const { h } = montar({ perfisAcesso: [] });
      await act(async () => h().escolherBase("preset:PROFISSIONAL_CLINICO"));
      expect(h().atende).toBe(true);
      await act(async () => h().escolherBase("preset:SECRETARIA"));
      expect(h().atende).toBe(false);
    });
  });

  describe("A6: nome fixo por código", () => {
    it.each([
      ["SOCIO", "Sócio"],
      ["NIVEL_4", "Profissional Clínico"],
      ["NIVEL_5", "Administrador"],
    ])("perfil %s da clínica abre com o nome fixo %s", async (codigo, nome) => {
      const v = await abrir(cli(40, codigo, "Nome salvo"), [1]);
      expect(v.h()).toMatchObject({ nome, tituloNome: nome, nomeFixo: true });
    });

    it("Dono tem o nome fixo Dono e outro código usa o nome salvo", () => {
      expect(nomeFixoDoPerfil({ codigo: "DONO", nome: "x" })).toBe("Dono");
      expect(nomeFixoDoPerfil({ codigo: "CST_a", nome: "Meu" })).toBe("Meu");
      expect(nomeFixoDoPerfil({ codigo: "CST_a" })).toBe("");
    });
  });

  describe("A7: modelo vazio só bloqueia modelo GLOBAL", () => {
    it("cópia de perfil da clínica vazio não bloqueia", async () => {
      instalarFetch({ "GET /api/v1/perfis-acesso/10/permissoes": ok([]) });
      const v = montar({ perfilParaAbrir: "copy:10" });
      await waitFor(() => expect(v.h().carregando).toBe(false));
      await waitFor(() => expect(v.h().nome).toBe("Cópia de Recepção"));
      expect(v.h().modeloVazio).toBe(false);
      expect(v.h().salvarDesabilitado).toBe(false);
    });

    it("base da clínica vazia limpa as marcações e não bloqueia", async () => {
      instalarFetch({ "GET /api/v1/perfis-acesso/3/permissoes": ok([]) });
      const { h } = montar({ perfisAcesso: [cli(3, "APOIO", "Apoio")] });
      await act(async () => h().alternarFuncao(1));
      await act(async () => h().escolherBase("base:3"));
      expect(h().modeloVazio).toBe(false);
      expect(h().ids).toEqual([]);
    });

    it("base global vazia bloqueia e preserva o que estava marcado", async () => {
      instalarFetch({ "GET /api/v1/perfis-acesso/3/permissoes": ok([]) });
      const { h } = montar({
        perfisAcesso: [{ id: 3, codigo: "APOIO", nome: "Apoio" }],
      });
      await act(async () => h().alternarFuncao(1));
      await act(async () => h().escolherBase("base:3"));
      expect(h().modeloVazio).toBe(true);
      expect(h().ids).toEqual([1]);
    });
  });

  describe("C: servidor recusa salvar as funções de perfil com membros", () => {
    it("mostra a mensagem do servidor no lugar do aviso genérico", async () => {
      const v = await abrirClinica([1, 2]);
      await act(async () => v.h().mudarDescricao("outra"));
      await act(async () => v.h().salvar());
      ordem.length = 0;
      rotas["PUT /api/v1/perfis-acesso/10"] = (c) => ok({ id: 10, ...c });
      rotas["PUT /api/v1/perfis-acesso/10/permissoes"] = falha({
        detail: "Este perfil tem membros. Deixe ao menos uma função.",
      });
      await act(async () => v.h().salvarModal.confirmar());
      expect(m.toast.error).toHaveBeenCalledWith(
        "Este perfil tem membros. Deixe ao menos uma função.",
      );
      expect(m.toast.error).toHaveBeenCalledTimes(1);
      expect(ordem).toEqual(["onReload"]);
    });
  });
});
