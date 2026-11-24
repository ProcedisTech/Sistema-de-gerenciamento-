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
    expect(ROLE_DISPLAY_ORDER.MEDICO).toBeLessThan(ROLE_DISPLAY_ORDER.ENFERMEIRO);
    expect(ROLE_DISPLAY_ORDER).not.toHaveProperty("RECEPCIONISTA");
    expect(CODIGO_ORDER).not.toHaveProperty("RECEPCIONISTA");
  });
});

describe("formatCargoLabel", () => {
  it("vazio para valor inválido e para CST_ (qualquer caixa)", () => {
    for (const v of [undefined, null, 5, {}, "", "   ", "CST_X", "  cst_abc ", "Cst_1"]) {
      expect(formatCargoLabel(v)).toBe("");
    }
  });

  it("rótulos acentuados por cargo, em qualquer caixa", () => {
    expect(formatCargoLabel("MEDICO")).toBe("Médico");
    expect(formatCargoLabel("medico")).toBe("Médico");
    expect(formatCargoLabel("BIOMEDICO")).toBe("Biomédico");
    expect(formatCargoLabel(" Socio ")).toBe("Sócio");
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
    fetchFalso.mockResolvedValueOnce(resp(true, { id: "p9" })).mockResolvedValueOnce(resp(true));
    const perfil = await criarPerfilComPermissoes({
      nome: "Meu", descricao: undefined, permissoes: ["A", "B"], fetchHeaders: headers,
    });
    expect(perfil).toEqual({ id: "p9" });
    const [u1, i1] = fetchFalso.mock.calls[0];
    expect(u1).toMatch(/\/api\/v1\/perfis-acesso$/);
    expect(i1.method).toBe("POST");
    expect(i1.credentials).toBe("include");
    expect(i1.headers["Content-Type"]).toBe("application/json");
    expect(i1.headers.Authorization).toBe("Bearer t");
    expect(JSON.parse(i1.body)).toEqual({ nome: "Meu", descricao: "" });
    const [u2, i2] = fetchFalso.mock.calls[1];
    expect(u2).toMatch(/\/api\/v1\/perfis-acesso\/p9\/permissoes$/);
    expect(i2.method).toBe("PUT");
    expect(JSON.parse(i2.body)).toEqual(["A", "B"]);
  });

  it("criarPerfilComPermissoes: permissões ausentes viram lista vazia", async () => {
    fetchFalso.mockResolvedValueOnce(resp(true, { id: "p1" })).mockResolvedValueOnce(resp(true));
    await criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers });
    expect(JSON.parse(fetchFalso.mock.calls[1][1].body)).toEqual([]);
  });

  it("criarPerfilComPermissoes: erro do POST usa a mensagem do servidor ou a padrão, e não faz o PUT", async () => {
    fetchFalso.mockResolvedValueOnce(resp(false, { message: "Nome repetido" }));
    await expect(criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers })).rejects.toThrow("Nome repetido");
    fetchFalso.mockResolvedValueOnce({
      ok: false,
      json: async () => {
        throw new Error("sem corpo");
      },
    });
    await expect(criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers })).rejects.toThrow(
      "Erro ao criar o novo perfil de acesso.",
    );
    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });

  it("criarPerfilComPermissoes: erro do PUT lança a mensagem fixa", async () => {
    fetchFalso
      .mockResolvedValueOnce(resp(true, { id: "p1" }))
      .mockResolvedValueOnce(resp(false, { message: "ignorada" }));
    await expect(criarPerfilComPermissoes({ nome: "n", fetchHeaders: headers })).rejects.toThrow(
      "Perfil criado, mas houve erro ao atribuir as permissões.",
    );
  });

  it("atualizarPermissoesDoPerfil: aceita função ou objeto de cabeçalhos e devolve true", async () => {
    fetchFalso.mockResolvedValue(resp(true));
    expect(await atualizarPermissoesDoPerfil({ perfilId: "x", permissoes: ["A"], fetchHeaders: headers })).toBe(true);
    expect(await atualizarPermissoesDoPerfil({ perfilId: "x", fetchHeaders: { "X-Teste": "1" } })).toBe(true);
    const [u, i] = fetchFalso.mock.calls[0];
    expect(u).toMatch(/\/api\/v1\/perfis-acesso\/x\/permissoes$/);
    expect(i.method).toBe("PUT");
    expect(i.headers.Authorization).toBe("Bearer t");
    expect(JSON.parse(i.body)).toEqual(["A"]);
    const i2 = fetchFalso.mock.calls[1][1];
    expect(i2.headers["X-Teste"]).toBe("1");
    expect(JSON.parse(i2.body)).toEqual([]);
  });

  it("atualizarPermissoesDoPerfil: erro usa a mensagem do servidor ou a padrão", async () => {
    fetchFalso.mockResolvedValueOnce(resp(false, { message: "Sem acesso" }));
    await expect(atualizarPermissoesDoPerfil({ perfilId: "x", fetchHeaders: headers })).rejects.toThrow("Sem acesso");
    fetchFalso.mockResolvedValueOnce(resp(false, {}));
    await expect(atualizarPermissoesDoPerfil({ perfilId: "x", fetchHeaders: headers })).rejects.toThrow(
      "Erro ao atualizar as permissões do perfil.",
    );
  });
});
