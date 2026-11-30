import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient }));

const URL_FALSA = "https://falso.invalid";
const CHAVE_FALSA = "chave-falsa";

async function carregar() {
  vi.resetModules();
  return import("./supabaseClient.js");
}

describe("supabaseClient (rede)", () => {
  beforeEach(() => {
    createClient.mockReset();
    createClient.mockReturnValue({ marca: "cliente-falso" });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("cria o cliente com URL, chave publicavel e sessao em sessionStorage", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", URL_FALSA);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", CHAVE_FALSA);
    const mod = await carregar();
    expect(createClient).toHaveBeenCalledTimes(1);
    const [url, chave, opcoes] = createClient.mock.calls[0];
    expect(url).toBe(URL_FALSA);
    expect(chave).toBe(CHAVE_FALSA);
    expect(opcoes.auth.storage).toBe(window.sessionStorage);
    expect(Object.keys(opcoes)).toEqual(["auth"]);
    expect(Object.keys(opcoes.auth)).toEqual(["storage"]);
    expect(Object.keys(mod)).toEqual(["supabase"]);
    expect(mod.supabase).toEqual({ marca: "cliente-falso" });
  });

  it.each([
    [
      "sem URL",
      { VITE_SUPABASE_URL: "", VITE_SUPABASE_PUBLISHABLE_KEY: CHAVE_FALSA },
    ],
    [
      "sem chave",
      { VITE_SUPABASE_URL: URL_FALSA, VITE_SUPABASE_PUBLISHABLE_KEY: "" },
    ],
  ])("lanca erro %s e nao cria cliente", async (_n, env) => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    await expect(carregar()).rejects.toThrow(
      /VITE_SUPABASE_URL.*VITE_SUPABASE_PUBLISHABLE_KEY/,
    );
    expect(createClient).not.toHaveBeenCalled();
  });
});
