import { afterEach, describe, expect, it, vi } from "vitest";
import {
  atualizarPermissoesDoPerfil,
  criarPerfilComPermissoes,
  formatCargoLabel,
} from "./gestaoUsuariosUtils";

const resp = (ok, corpo = {}) => ({ ok, json: async () => corpo });

describe("gestaoUsuariosUtils - rede", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("formatCargoLabel: bordas", () => {
    expect(formatCargoLabel("a")).toBe("A");
    expect(formatCargoLabel("  DONO ")).toBe("Dono");
    expect(formatCargoLabel("socio")).toBe("Sócio");
    expect(formatCargoLabel("cst")).toBe("Cst");
    expect(formatCargoLabel("CST_")).toBe("");
    expect(formatCargoLabel("PROFISSIONAL_CLINICO")).toBe(
      "Profissional_clinico",
    );
  });

  it("criar: cabecalhos pedidos a cada chamada e descricao mantida", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(resp(true, { id: 7 }))
      .mockResolvedValueOnce(resp(true));
    vi.stubGlobal("fetch", f);
    const h = vi.fn(async () => ({ "X-A": "1" }));
    await criarPerfilComPermissoes({
      nome: "N",
      descricao: "D",
      permissoes: [],
      fetchHeaders: h,
    });
    expect(h).toHaveBeenCalledTimes(2);
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({
      nome: "N",
      descricao: "D",
    });
    expect(f.mock.calls[1][0]).toMatch(
      /\/api\/v1\/perfis-acesso\/7\/permissoes$/,
    );
    expect(f.mock.calls[1][1].headers).toEqual({
      "X-A": "1",
      "Content-Type": "application/json",
    });
  });

  it("atualizar: Content-Type sempre json; erro sem corpo usa o padrao", async () => {
    const f = vi.fn().mockResolvedValueOnce(resp(true));
    vi.stubGlobal("fetch", f);
    await atualizarPermissoesDoPerfil({
      perfilId: 3,
      permissoes: ["X"],
      fetchHeaders: { "Content-Type": "text/plain" },
    });
    expect(f.mock.calls[0][1].headers["Content-Type"]).toBe("application/json");
    expect(f.mock.calls[0][1].credentials).toBe("include");
    f.mockResolvedValueOnce({
      ok: false,
      json: async () => {
        throw new Error("x");
      },
    });
    await expect(
      atualizarPermissoesDoPerfil({ perfilId: 3, fetchHeaders: {} }),
    ).rejects.toThrow("Erro ao atualizar as permissões do perfil.");
  });

  it("atualizar: sucesso devolve true sem ler o corpo", async () => {
    const json = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json }));
    await expect(
      atualizarPermissoesDoPerfil({ perfilId: 3, fetchHeaders: {} }),
    ).resolves.toBe(true);
    expect(json).not.toHaveBeenCalled();
  });
});
