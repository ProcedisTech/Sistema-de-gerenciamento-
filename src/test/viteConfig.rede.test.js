// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import process from "node:process";
import { loadConfigFromFile } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Caixa-preta: carrega a configuração do Vite com ambiente controlado.
const arquivo = path.resolve("vite.config.js");
const nomes = ["VITE_PORT", "PORT", "API_PORT", "VITE_API_PROXY_TARGET"];
let vazio;

beforeEach(() => {
  vazio = mkdtempSync(path.join(tmpdir(), "vite-rede-"));
  // diretório sem .env: o loadEnv da configuração só enxerga process.env
  vi.spyOn(process, "cwd").mockReturnValue(vazio);
  for (const n of nomes) {
    vi.stubEnv(n, "");
    delete process.env[n];
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  rmSync(vazio, { recursive: true, force: true });
});

async function carregar(env = {}) {
  for (const [n, v] of Object.entries(env)) vi.stubEnv(n, v);
  const ambiente = { command: "serve", mode: "development" };
  return (await loadConfigFromFile(ambiente, arquivo)).config;
}

const fp = (valor) =>
  createHash("sha1")
    .update(JSON.stringify(valor) ?? "indefinido")
    .digest("hex")
    .slice(0, 12);

describe("vite.config.js: porta do dev server", () => {
  it.each([
    [{}, 5173],
    [{ VITE_PORT: "6001" }, 6001],
    [{ PORT: "6002" }, 6002],
    [{ VITE_PORT: "6001", PORT: "6002" }, 6001],
  ])("%o", async (env, porta) => {
    const { server } = await carregar(env);
    expect(server.port).toBe(porta);
    expect(server.strictPort).toBe(true);
  });
});

describe("vite.config.js: proxy da API", () => {
  it.each([
    [{}, "http://localhost:8080"],
    [{ API_PORT: "9001" }, "http://localhost:9001"],
    [{ VITE_API_PROXY_TARGET: "http://alvo.teste:1" }, "http://alvo.teste:1"],
    [
      { API_PORT: "9001", VITE_API_PROXY_TARGET: "http://alvo.teste:1" },
      "http://alvo.teste:1",
    ],
  ])("%o", async (env, alvo) => {
    const { server } = await carregar(env);
    expect(Object.keys(server.proxy)).toEqual(["/api"]);
    expect(server.proxy["/api"]).toMatchObject({
      target: alvo,
      changeOrigin: true,
      secure: false,
      cookieDomainRewrite: { "*": "" },
      cookiePathRewrite: { "*": "/" },
    });
  });

  it("repassa o cookie só quando ele existe", async () => {
    const { server } = await carregar();
    let aoPedir;
    server.proxy["/api"].configure({
      on: (evento, fn) => {
        if (evento === "proxyReq") aoPedir = fn;
      },
    });
    const setHeader = vi.fn();
    aoPedir({ setHeader }, { headers: {} });
    expect(setHeader).not.toHaveBeenCalled();
    aoPedir({ setHeader }, { headers: { cookie: "a=1" } });
    expect(setHeader.mock.calls).toEqual([["Cookie", "a=1"]]);
  });
});

describe("vite.config.js: demais seções", () => {
  it("dependências otimizadas", async () => {
    const { optimizeDeps } = await carregar();
    expect(optimizeDeps).toEqual({ include: ["jspdf", "jspdf-autotable"] });
  });

  it("quais arquivos contam como teste", async () => {
    const { test } = await carregar();
    const conta = (n) => test.include.some((g) => path.matchesGlob(n, g));
    for (const e of ["js", "jsx", "ts", "tsx"]) {
      expect(conta(`src/a.test.${e}`)).toBe(true);
      expect(conta(`src/b/c.spec.${e}`)).toBe(true);
      expect(conta(`scripts/a.test.${e}`)).toBe(false);
    }
    expect(conta("src/a.test.mjs")).toBe(false);
    expect(conta("src/a.js")).toBe(false);
  });

  it("chaves e impressões digitais iguais às do original", async () => {
    const config = await carregar();
    const { plugins, server, test, ...resto } = config;
    expect({
      chaves: fp(Object.keys(config).sort()),
      plugins: plugins.flat(Infinity).map((p) => p.name).length,
      chavesServer: fp(Object.keys(server).sort()),
      chavesProxy: fp(Object.keys(server.proxy["/api"]).sort()),
      chavesTeste: fp(Object.keys(test).sort()),
      teste: Object.fromEntries(
        Object.keys(test)
          .sort()
          .map((c) => [fp(c), fp(test[c])]),
      ),
      resto: fp(resto),
    }).toEqual(ESPERADO);
  });
});

const ESPERADO = {
  chaves: "f335f2762409",
  chavesProxy: "c6c1dfc80815",
  chavesServer: "a0f56dac5385",
  chavesTeste: "e78082ae31be",
  plugins: 11,
  resto: "606cfe868b97",
  teste: {
    "0af299d499a6": "5ffe533b830f",
    "3d633f538128": "94759ad5d053",
    "49b8b5e3aa07": "a41383a6d37f",
    "652d9409bc81": "7cb6efb98ba5",
    "819d62a03cb6": "4c9161387cd4",
    e2c8ad74a6f2: "8f92a79b0b79",
  },
};
