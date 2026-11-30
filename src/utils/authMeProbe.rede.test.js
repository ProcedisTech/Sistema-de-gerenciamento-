import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/apiEnv.js", () => ({
  resolveApiUrl: (caminho) => `http://api.teste${caminho}`,
}));

import { fetchAuthMeSnapshot, invalidateAuthMeCache } from "./authMeProbe.js";

const ok = (corpo) => ({ status: 200, ok: true, json: async () => corpo });

describe("authMeProbe - rede", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-05T12:00:00Z"));
    invalidateAuthMeCache();
  });
  afterEach(() => {
    invalidateAuthMeCache();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("pedido: URL resolvida, GET, cookie e sem cache", async () => {
    const buscar = vi.fn(async () => ok({}));
    vi.stubGlobal("fetch", buscar);
    await fetchAuthMeSnapshot();
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(buscar.mock.calls[0][0]).toBe("http://api.teste/api/auth/me");
    expect(buscar.mock.calls[0][1]).toMatchObject({
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });
  });

  it("chamadas simultaneas dividem um unico pedido", async () => {
    const buscar = vi.fn(async () => ok({ a: 1 }));
    vi.stubGlobal("fetch", buscar);
    const [x, y] = await Promise.all([
      fetchAuthMeSnapshot(),
      fetchAuthMeSnapshot(),
    ]);
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(x).toBe(y);
  });

  it("vale por 5 s: 4999 ms reaproveita, 5000 ms pede de novo", async () => {
    const buscar = vi.fn(async () => ok({}));
    vi.stubGlobal("fetch", buscar);
    await fetchAuthMeSnapshot();
    vi.setSystemTime(new Date("2026-03-05T12:00:04.999Z"));
    await fetchAuthMeSnapshot();
    expect(buscar).toHaveBeenCalledTimes(1);
    vi.setSystemTime(new Date("2026-03-05T12:00:05.000Z"));
    await fetchAuthMeSnapshot();
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it("invalidar forca novo pedido", async () => {
    const buscar = vi.fn(async () => ok({}));
    vi.stubGlobal("fetch", buscar);
    await fetchAuthMeSnapshot();
    invalidateAuthMeCache();
    await fetchAuthMeSnapshot();
    expect(buscar).toHaveBeenCalledTimes(2);
  });

  it("corpo invalido com status ok vira objeto vazio", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        status: 200,
        ok: true,
        json: async () => {
          throw new Error("x");
        },
      })),
    );
    expect(await fetchAuthMeSnapshot()).toEqual({
      status: 200,
      payload: {},
      ok: true,
    });
  });

  it("resposta com erro nao le o corpo", async () => {
    const json = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ status: 500, ok: false, json })),
    );
    expect(await fetchAuthMeSnapshot()).toEqual({
      status: 500,
      payload: null,
      ok: false,
    });
    expect(json).not.toHaveBeenCalled();
  });

  it("falha de rede propaga, nao guarda e libera a proxima tentativa", async () => {
    const buscar = vi
      .fn()
      .mockRejectedValueOnce(new Error("rede"))
      .mockResolvedValueOnce(ok({ b: 2 }));
    vi.stubGlobal("fetch", buscar);
    await expect(fetchAuthMeSnapshot()).rejects.toThrow("rede");
    const dado = await fetchAuthMeSnapshot();
    expect(buscar).toHaveBeenCalledTimes(2);
    expect(dado.payload).toEqual({ b: 2 });
  });

  it("falha simultanea rejeita para todos os chamadores", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("fora");
      }),
    );
    const r = await Promise.allSettled([
      fetchAuthMeSnapshot(),
      fetchAuthMeSnapshot(),
    ]);
    expect(r.map((i) => i.status)).toEqual(["rejected", "rejected"]);
  });
});
