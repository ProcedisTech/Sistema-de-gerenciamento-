// @vitest-environment node
// Rede caixa-preta das configurações (tailwind, playwright, package.json): só contagem e impressão digital.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { afterEach, describe, expect, it, vi } from "vitest";

const raiz = process.cwd();
const require = createRequire(path.join(raiz, "package.json"));

// ordem das chaves preservada: no Tailwind e no package.json ela também é comportamento
const digital = (valor) =>
  createHash("sha256")
    .update(
      JSON.stringify(valor, (_, v) =>
        typeof v === "function" ? "[funcao]" : v,
      ) ?? "[undefined]",
    )
    .digest("hex")
    .slice(0, 16);
const porChave = (obj) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, digital(v)]));

describe("tailwind.config.js", () => {
  const config = require("tailwindcss/loadConfig")(
    path.join(raiz, "tailwind.config.js"),
  );

  it("mantém chaves, valores e plugins", () => {
    expect({
      chaves: Object.keys(config),
      secoes: porChave(config),
      tema: porChave(config.theme),
      extensoes: porChave(config.theme.extend),
      plugins: config.plugins.map((p) => [typeof p, Object.keys(p).sort()]),
    }).toMatchInlineSnapshot(`
      {
        "chaves": [
          "content",
          "theme",
          "plugins",
        ],
        "extensoes": {
          "boxShadow": "d6048264bec5a496",
          "colors": "d67619a5baac4d23",
          "fontFamily": "05db5ddae1f3245b",
          "screens": "ed271ea08ec9ce16",
        },
        "plugins": [
          [
            "function",
            [
              "__configFunction",
              "__isOptionsFunction",
              "__pluginFunction",
            ],
          ],
          [
            "object",
            [
              "config",
              "handler",
            ],
          ],
        ],
        "secoes": {
          "content": "7d46ddd78ba25bed",
          "plugins": "1138ad1c6910ead6",
          "theme": "59437e7bf8c6a6f2",
        },
        "tema": {
          "extend": "4ff786156e8a850e",
        },
      }
    `);
  });
});

describe("playwright.config.js", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("mantém chaves e valores com e sem CI e backend ao vivo", async () => {
    const visto = {};
    for (const [ci, backend] of [
      ["", ""],
      ["1", ""],
      ["", "1"],
      ["1", "1"],
    ]) {
      vi.stubEnv("CI", ci);
      vi.stubEnv("E2E_LIVE_BACKEND", backend);
      vi.resetModules();
      const config = (await import("../../../playwright.config.js")).default;
      visto[`CI=${ci} backend=${backend}`] = porChave(config);
    }
    expect(visto).toMatchInlineSnapshot(`
      {
        "CI= backend=": {
          "forbidOnly": "fcbcf165908dd18a",
          "fullyParallel": "b5bea41b6c623f7c",
          "projects": "947bb69af823be8c",
          "reporter": "4e3c1a697b854d11",
          "retries": "5feceb66ffc86f38",
          "testDir": "2b92b0362c0178fa",
          "testIgnore": "4f53cda18c2baa0c",
          "use": "24ea3c76682a4b63",
          "webServer": "f39a21b19e6d6907",
          "workers": "6b86b273ff34fce1",
        },
        "CI= backend=1": {
          "forbidOnly": "fcbcf165908dd18a",
          "fullyParallel": "b5bea41b6c623f7c",
          "projects": "947bb69af823be8c",
          "reporter": "4e3c1a697b854d11",
          "retries": "5feceb66ffc86f38",
          "testDir": "2b92b0362c0178fa",
          "testIgnore": "4f53cda18c2baa0c",
          "use": "24ea3c76682a4b63",
          "webServer": "f39a21b19e6d6907",
          "workers": "6b86b273ff34fce1",
        },
        "CI=1 backend=": {
          "forbidOnly": "b5bea41b6c623f7c",
          "fullyParallel": "b5bea41b6c623f7c",
          "projects": "947bb69af823be8c",
          "reporter": "4e3c1a697b854d11",
          "retries": "d4735e3a265e16ee",
          "testDir": "2b92b0362c0178fa",
          "testIgnore": "0a0637e743349993",
          "use": "24ea3c76682a4b63",
          "webServer": "f39a21b19e6d6907",
          "workers": "6b86b273ff34fce1",
        },
        "CI=1 backend=1": {
          "forbidOnly": "b5bea41b6c623f7c",
          "fullyParallel": "b5bea41b6c623f7c",
          "projects": "947bb69af823be8c",
          "reporter": "4e3c1a697b854d11",
          "retries": "d4735e3a265e16ee",
          "testDir": "2b92b0362c0178fa",
          "testIgnore": "4f53cda18c2baa0c",
          "use": "24ea3c76682a4b63",
          "webServer": "f39a21b19e6d6907",
          "workers": "6b86b273ff34fce1",
        },
      }
    `);
  });
});

describe("package.json", () => {
  const pkg = JSON.parse(readFileSync(path.join(raiz, "package.json"), "utf8"));

  it("mantém seções, ordem e valores", () => {
    expect({ chaves: Object.keys(pkg), secoes: porChave(pkg) })
      .toMatchInlineSnapshot(`
      {
        "chaves": [
          "name",
          "private",
          "version",
          "type",
          "scripts",
          "dependencies",
          "devDependencies",
        ],
        "secoes": {
          "dependencies": "bcc28f85134b2745",
          "devDependencies": "cc6680b3e522caef",
          "name": "1bf960ab906cd804",
          "private": "b5bea41b6c623f7c",
          "scripts": "4a1ae54a2d8cf6ce",
          "type": "51b03279c071bc2e",
          "version": "03091d605ba0cafd",
        },
      }
    `);
  });
});
