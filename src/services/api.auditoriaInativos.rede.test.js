import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { access_token: "tok", refresh_token: "refresh" } },
        error: null,
      })),
      refreshSession: vi.fn(),
    },
  },
}));

import { auditoriaApi, pacientesApi, setOrgId } from "./api";

const ORG = "11111111-2222-3333-4444-555555555555";
const PAGINA = {
  content: [{ id: "p1", nomeCompleto: "Ana" }],
  totalElements: 1,
};

describe("api.js: inativos e auditoria", () => {
  beforeEach(() => {
    setOrgId(ORG);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        status: 200,
        ok: true,
        statusText: "",
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => PAGINA,
        text: async () => JSON.stringify(PAGINA),
      })),
    );
  });

  const pedidos = () =>
    vi
      .mocked(fetch)
      .mock.calls.map(([url]) => url.replace(/^https?:\/\/[^/]+/, ""));

  it("inativos devolve o mesmo que listInativos, mesmo chamado solto, com um pedido só", async () => {
    const { inativos } = pacientesApi;
    for (const opts of [undefined, { page: 2, size: 7, search: "an" }]) {
      vi.mocked(fetch).mockClear();
      const esperado = await pacientesApi.listInativos(opts);
      const obtido = await inativos(opts);
      expect(obtido).toEqual(esperado);
      const [a, b, ...resto] = pedidos();
      expect(b).toBe(a);
      expect(resto).toEqual([]);
    }
  });

  it.each([
    [undefined, ""],
    [{}, ""],
    [{ page: 0, size: 0 }, "page=0&size=0"],
    [{ page: null, size: undefined, roleUserId: "", search: "" }, ""],
    [
      { search: "a b&c", roleUserId: 7, size: 5, page: 1 },
      "page=1&size=5&roleUserId=7&search=a+b%26c",
    ],
    [{ acao: "X", signal: new AbortController().signal }, ""],
    [{ suspeito: true, page: 0 }, "page=0&suspeito=true"],
    [{ suspeito: false }, "suspeito=false"],
    [{ suspeito: "sim" }, ""],
  ])("auditoria list %#", async (opts, query) => {
    await expect(auditoriaApi.list(opts)).resolves.toEqual(PAGINA);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0].replace(/\?$/, "")).toBe(
      `/api/v1/auditoria${query ? `?${query}` : ""}`,
    );
    const init = vi.mocked(fetch).mock.calls[0][1];
    expect(init.headers["X-Org-Id"]).toBe(ORG);
    expect(init.method ?? "GET").toBe("GET");
    expect(init.signal).toBeUndefined();
  });

  it('auditoria list: o "?" final e a falta de organização', async () => {
    await auditoriaApi.list();
    expect(pedidos()[0]).toMatchInlineSnapshot(`"/api/v1/auditoria"`);
    setOrgId("");
    await expect(auditoriaApi.list()).rejects.toMatchObject({
      code: "ORG_REQUIRED",
    });
  });
});
