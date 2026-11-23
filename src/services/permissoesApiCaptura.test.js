import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../lib/supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: {
          session: { access_token: "tok-falso", refresh_token: "ref-falso" },
        },
        error: null,
      })),
      refreshSession: vi.fn(),
    },
  },
}));

import { permissoesApi, setOrgId } from "./api";

const ORG = "11111111-2222-3333-4444-555555555555";

const ok = (body) => ({
  status: 200,
  ok: true,
  headers: new Headers({ "content-type": "application/json" }),
  json: async () => body,
});

describe("permissoesApi.list: mesma rota, método e cabeçalhos do HEAD", () => {
  beforeEach(() => {
    setOrgId(ORG);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ok([{ codigo: "X" }])),
    );
  });

  it("GET /api/v1/permissoes com Content-Type, Authorization e X-Org-Id, sem credenciais", async () => {
    const lista = await permissoesApi.list();
    expect(lista).toEqual([{ codigo: "X" }]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0];
    expect(new URL(url, "http://localhost").pathname).toBe(
      "/api/v1/permissoes",
    );
    expect(init.method).toBeUndefined();
    expect(init.credentials).toBe("omit");
    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer tok-falso",
      "X-Org-Id": ORG,
    });
  });

  it("repassa needsOrg e opções do fetch (signal)", async () => {
    const ctl = new AbortController();
    await permissoesApi.list({ needsOrg: false, signal: ctl.signal });
    const [, init] = fetch.mock.calls[0];
    expect(init.signal).toBe(ctl.signal);
    expect(init.headers["X-Org-Id"]).toBeUndefined();
    expect(init.headers.Authorization).toBe("Bearer tok-falso");
  });
});
