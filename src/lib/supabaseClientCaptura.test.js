import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const criar = vi.hoisted(() => vi.fn(() => ({ marca: "cliente-falso" })));

vi.mock("@supabase/supabase-js", () => ({ createClient: criar }));

const URL_FALSA = "https://exemplo.invalid";
const CHAVE_FALSA = "chave-falsa-de-teste";

async function carregar() {
  vi.resetModules();
  return import("./supabaseClient");
}

describe("supabaseClient: contrato igual ao do HEAD", () => {
  beforeEach(() => {
    criar.mockClear();
    vi.stubEnv("VITE_SUPABASE_URL", URL_FALSA);
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", CHAVE_FALSA);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("cria o cliente com as duas variáveis e SÓ a opção de armazenamento em sessionStorage", async () => {
    const { supabase } = await carregar();
    expect(criar).toHaveBeenCalledTimes(1);
    const [url, chave, opcoes] = criar.mock.calls[0];
    expect(url).toBe(URL_FALSA);
    expect(chave).toBe(CHAVE_FALSA);
    // Nada de autoRefreshToken, persistSession ou detectSessionInUrl: ficam no padrão da biblioteca, como no HEAD.
    expect(opcoes).toEqual({ auth: { storage: window.sessionStorage } });
    expect(opcoes.auth.storage).toBe(window.sessionStorage);
    expect(supabase).toEqual({ marca: "cliente-falso" });
  });

  it.each([["VITE_SUPABASE_URL"], ["VITE_SUPABASE_PUBLISHABLE_KEY"]])(
    "sem %s: lança o erro de variáveis e não cria cliente",
    async (nome) => {
      vi.stubEnv(nome, "");
      await expect(carregar()).rejects.toThrow(
        "Variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY não definidas",
      );
      expect(criar).not.toHaveBeenCalled();
    },
  );
});
