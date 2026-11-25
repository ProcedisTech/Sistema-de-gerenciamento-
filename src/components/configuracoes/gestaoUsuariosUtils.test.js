import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CODIGO_ORDER,
  ROLE_DISPLAY_ORDER,
  atualizarPermissoesDoPerfil,
  criarPerfilComPermissoes,
  formatCargoLabel,
} from "./gestaoUsuariosUtils";

const resp = (ok, corpo = {}) => ({ ok, json: async () => corpo });

describe("ordens", () => {
  it("CODIGO_ORDER: Dono primeiro, valores distintos", () => {
    expect(CODIGO_ORDER.DONO).toBe(1);
    expect(CODIGO_ORDER.ADMINISTRADOR).toBe(2);
    expect(CODIGO_ORDER.SECRETARIA).toBeLessThan(CODIGO_ORDER.APOIO);
    const v = Object.values(CODIGO_ORDER);
    expect(new Set(v).size).toBe(v.length);
  });

  it("ROLE_DISPLAY_ORDER: ENFERMEIRO 8, SECRETARIA 10, sem RECEPCIONISTA", () => {
    expect(ROLE_DISPLAY_ORDER.ADMINISTRADOR).toBe(1);
    expect(ROLE_DISPLAY_ORDER.ENFERMEIRO).toBe(8);
    expect(ROLE_DISPLAY_ORDER.SECRETARIA).toBe(10);
    expect(ROLE_DISPLAY_ORDER.MEDICO).toBeLessThan(
      ROLE_DISPLAY_ORDER.ENFERMEIRO,
    );
    expect(ROLE_DISPLAY_ORDER).not.toHaveProperty("RECEPCIONISTA");
    expect(CODIGO_ORDER).not.toHaveProperty("RECEPCIONISTA");
  });
});

describe("ordem completa travada no último commit (B2-utils)", () => {
  const lerTabela = (texto) =>
    Object.fromEntries(
      texto.split(/\s+/).map((par) => {
        const [cargo, pos] = par.split("=");
        return [cargo, Number(pos)];
      }),
    );

  it("CODIGO_ORDER: os 9 códigos, cada um na sua posição", () => {
    const tabela = lerTabela(
      "DONO=1 ADMINISTRADOR=2 SOCIO=3 PROFISSIONAL_CLINICO=4 MEDICO=5 ENFERMEIRO=6 BIOMEDICO=7 SECRETARIA=8 APOIO=9",
    );
    expect(Object.keys(CODIGO_ORDER)).toHaveLength(9);
    expect(CODIGO_ORDER).toStrictEqual(tabela);
  });

  it("ROLE_DISPLAY_ORDER: os 10 cargos, cada um na sua posição (6 e 9 livres)", () => {
    const tabela = lerTabela(
      "APOIO=11 SECRETARIA=10 ENFERMEIRO=8 ESTETICISTA=7 BIOMEDICO=6 DENTISTA=5 MEDICO=4 SOCIO=3 GERENTE=2 ADMINISTRADOR=1",
    );
    expect(Object.keys(ROLE_DISPLAY_ORDER)).toHaveLength(10);
    expect(ROLE_DISPLAY_ORDER).toStrictEqual(tabela);
  });

  it("ordenar por ROLE_DISPLAY_ORDER dá a ordem da lista do convite; cargo fora vai ao fim", () => {
    const sequencia =
      "ADMINISTRADOR GERENTE SOCIO MEDICO DENTISTA BIOMEDICO ESTETICISTA ENFERMEIRO SECRETARIA APOIO OUTRO".split(
        " ",
      );
    const embaralhado = [...sequencia].reverse();
    const peso = (cargo) => ROLE_DISPLAY_ORDER[cargo] ?? 99;
    const ordenado = embaralhado.sort((x, y) => peso(x) - peso(y));
    expect(ordenado).toEqual(sequencia);
  });
});

describe("formatCargoLabel", () => {
  it("vazio para valor inválido e para CST_ (qualquer caixa)", () => {
    for (const v of [
      undefined,
      null,
      5,
      {},
      "",
      "   ",
      "CST_X",
      "  cst_abc ",
      "Cst_1",
    ]) {
      expect(formatCargoLabel(v)).toBe("");
    }
  });

  it("rótulos acentuados por cargo, em qualquer caixa", () => {
    const casos = {
      MEDICO: "Médico",
      medico: "Médico",
      BIOMEDICO: "Biomédico",
      " Socio ": "Sócio",
    };
    for (const [entrada, rotulo] of Object.entries(casos)) {
      expect(formatCargoLabel(entrada)).toBe(rotulo);
    }
  });

  it("cargo sem rótulo: primeira maiúscula, resto minúsculo", () => {
    expect(formatCargoLabel("ENFERMEIRO")).toBe("Enfermeiro");
    expect(formatCargoLabel("secretaria")).toBe("Secretaria");
  });

  it("RECEPCIONISTA legado sai como Recepcionista pelo rótulo padrão", () => {
    expect(formatCargoLabel("RECEPCIONISTA")).toBe("Recepcionista");
    expect(formatCargoLabel("recepcionista")).toBe("Recepcionista");
  });
});

describe("chamadas de perfil de acesso", () => {
  let fetchFalso;
  const headers = vi.fn(async () => ({ Authorization: "Bearer t" }));

  beforeEach(() => {
    fetchFalso = vi.fn();
    vi.stubGlobal("fetch", fetchFalso);
    headers.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("criarPerfilComPermissoes: POST do perfil, depois PUT das permissões; devolve o perfil", async () => {
    fetchFalso
      .mockResolvedValueOnce(resp(true, { id: "p9" }))
      .mockResolvedValueOnce(resp(true));
    const perfil = await criarPerfilComPermissoes({
      nome: "Meu",
      descricao: undefined,
      permissoes: ["A", "B"],
      fetchHeaders: headers,
    });
    expect(perfil).toEqual({ id: "p9" });
    const [[urlPost, optPost], [urlPut, optPut]] = fetchFalso.mock.calls;
    expect(urlPost).toMatch(/\/api\/v1\/perfis-acesso$/);
    expect(urlPut).toMatch(/\/api\/v1\/perfis-acesso\/p9\/permissoes$/);
    expect([optPost.method, optPut.method]).toEqual(["POST", "PUT"]);
    expect(optPost).toMatchObject({
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer t",
      },
    });
    expect(JSON.parse(optPost.body)).toEqual({ nome: "Meu", descricao: "" });
    expect(JSON.parse(optPut.body)).toEqual(["A", "B"]);
  });

  it("criarPerfilComPermissoes: permissões ausentes viram lista vazia", async () => {
    fetchFalso
      .mockResolvedValueOnce(resp(true, { id: "p1" }))
      .mockResolvedValueOnce(resp(true));
    await criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers });
    expect(JSON.parse(fetchFalso.mock.calls[1][1].body)).toEqual([]);
  });

  it("criarPerfilComPermissoes: erro do POST usa a mensagem do servidor ou a padrão, e não faz o PUT", async () => {
    fetchFalso.mockResolvedValueOnce(resp(false, { message: "Nome repetido" }));
    await expect(
      criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers }),
    ).rejects.toThrow("Nome repetido");
    fetchFalso.mockResolvedValueOnce({
      ok: false,
      json: async () => {
        throw new Error("sem corpo");
      },
    });
    await expect(
      criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers }),
    ).rejects.toThrow("Erro ao criar o novo perfil de acesso.");
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it("criarPerfilComPermissoes: erro do PUT lança a mensagem fixa", async () => {
    fetchFalso
      .mockResolvedValueOnce(resp(true, { id: "p1" }))
      .mockResolvedValueOnce(resp(false, { message: "ignorada" }));
    await expect(
      criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers }),
    ).rejects.toThrow(
      "Perfil criado, mas houve erro ao atribuir as permissões.",
    );
  });

  it("atualizarPermissoesDoPerfil: aceita função ou objeto de cabeçalhos e devolve true", async () => {
    fetchFalso.mockResolvedValue(resp(true));
    const comFuncao = { perfilId: "x", permissoes: ["A"] };
    comFuncao.fetchHeaders = headers;
    const comObjeto = { perfilId: "x", fetchHeaders: { "X-Teste": "1" } };
    const retornos = [
      await atualizarPermissoesDoPerfil(comFuncao),
      await atualizarPermissoesDoPerfil(comObjeto),
    ];
    expect(retornos).toEqual([true, true]);
    const [primeira, segunda] = fetchFalso.mock.calls;
    expect(primeira[0]).toMatch(/\/api\/v1\/perfis-acesso\/x\/permissoes$/);
    expect(primeira[1].method).toBe("PUT");
    expect(primeira[1].headers.Authorization).toBe("Bearer t");
    expect(JSON.parse(primeira[1].body)).toEqual(["A"]);
    expect(segunda[1].headers["X-Teste"]).toBe("1");
    expect(JSON.parse(segunda[1].body)).toEqual([]);
  });

  it("atualizarPermissoesDoPerfil: erro usa a mensagem do servidor ou a padrão", async () => {
    fetchFalso.mockResolvedValueOnce(resp(false, { message: "Sem acesso" }));
    await expect(
      atualizarPermissoesDoPerfil({ perfilId: "x", fetchHeaders: headers }),
    ).rejects.toThrow("Sem acesso");
    fetchFalso.mockResolvedValueOnce(resp(false, {}));
    await expect(
      atualizarPermissoesDoPerfil({ perfilId: "x", fetchHeaders: headers }),
    ).rejects.toThrow("Erro ao atualizar as permissões do perfil.");
  });
});
