import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/apiEnv.js", () => ({
  resolveApiUrl: (caminho) => caminho,
}));

import { fetchAuthMeSnapshot, invalidateAuthMeCache } from "./authMeProbe.js";

function resposta(status, ok) {
  return { status, ok, json: async () => ({ eu: true }) };
}

describe("sonda do /me", () => {
  afterEach(() => {
    invalidateAuthMeCache();
    sessionStorage.clear();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it("faz um GET por chave e devolve status, corpo e o sucesso", async () => {
    const buscar = vi.fn(async () => resposta(200, true));
    vi.stubGlobal("fetch", buscar);
    const primeira = await fetchAuthMeSnapshot();
    const segunda = await fetchAuthMeSnapshot();
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(primeira).toEqual({ status: 200, payload: { eu: true }, ok: true });
    expect(segunda).toEqual(primeira);
    expect(buscar.mock.calls[0][0]).toBe("/api/auth/me");
    expect(buscar.mock.calls[0][1]).toMatchObject({
      method: "GET",
      credentials: "include",
    });
  });

  it("401 e ausencia de sessao e nao lanca", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => resposta(401, false)),
    );
    const snap = await fetchAuthMeSnapshot();
    expect(snap).toEqual({ status: 401, payload: null, ok: false });
  });
});
