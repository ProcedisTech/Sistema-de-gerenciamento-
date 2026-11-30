// @vitest-environment node
// Decisão do Johnn 29/11: texto do console só por tamanho (sem impressão digital).
// Rede caixa-preta de scripts/clean-ports.mjs: nada real roda (child_process, kill e exit simulados).
import { createHash } from "node:crypto";
import process from "node:process";
import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = [];
let modo = "vazio";
let plataforma = "linux";
const falso = (cmd) => {
  if (modo === "erro") throw new Error("nada escutando");
  if (modo === "vazio") return "";
  const porta = (String(cmd).match(/:(\d{4})/) ?? [])[1] ?? "0";
  return plataforma === "win32"
    ? `  TCP    0.0.0.0:${porta}    0.0.0.0:0    LISTENING    4242\n`
    : "4242\n";
};
const fp = (s) =>
  createHash("sha1").update(String(s)).digest("hex").slice(0, 10);
const nums = (s) => [...new Set(String(s).match(/\b\d{2,5}\b/g) ?? [])];
const rec = (fn) => (cmd, args) => {
  const full = [cmd, ...(Array.isArray(args) ? args : [])].join(" ");
  calls.push({ fn, len: full.length, fp: fp(full), nums: nums(full) });
  return fn.endsWith("Sync")
    ? falso(full)
    : {
        on: () => {},
        unref: () => {},
        stdout: { on: () => {} },
        stderr: { on: () => {} },
      };
};
const cp = () => ({
  execSync: rec("execSync"),
  execFileSync: rec("execFileSync"),
  spawnSync: (c, a) => ({
    ...{ status: 0, stdout: "", stderr: "" },
    _: rec("spawnSync")(c, a),
  }),
  exec: rec("exec"),
  execFile: rec("execFile"),
  spawn: rec("spawn"),
});
vi.mock("node:child_process", () => ({ ...cp(), default: cp() }));
vi.mock("child_process", () => ({ ...cp(), default: cp() }));

async function roda(platform, m = "vazio") {
  modo = m;
  plataforma = platform;
  calls.length = 0;
  const out = [];
  const exits = [];
  const orig = Object.getOwnPropertyDescriptor(process, "platform");
  Object.defineProperty(process, "platform", { value: platform });
  const kills = [];
  vi.spyOn(process, "kill").mockImplementation((p, s) => {
    kills.push([p, s]);
    return true;
  });
  vi.spyOn(process, "exit").mockImplementation((c) => {
    exits.push(c ?? 0);
  });
  for (const m of ["log", "info", "warn", "error"])
    vi.spyOn(console, m).mockImplementation((...a) => {
      out.push(a.join(" "));
    });
  vi.resetModules();
  let erro = null;
  try {
    await import("./clean-ports.mjs");
  } catch (e) {
    erro = String(e?.message ?? e).length;
  }
  Object.defineProperty(process, "platform", orig);
  const txt = out.join("\n");
  return {
    calls: calls.map((c) => ({ ...c })),
    kills,
    exits,
    erro,
    console: { linhas: out.length, len: txt.length },
  };
}

const ESPERADO = {
  "win32:vazio": {
    calls: [
      {
        fn: "execSync",
        len: 28,
        fp: "48b4bc3336",
        nums: ["5173"],
      },
      {
        fn: "execSync",
        len: 28,
        fp: "1c72053cc2",
        nums: ["5174"],
      },
      {
        fn: "execSync",
        len: 28,
        fp: "d0f351aa3d",
        nums: ["3001"],
      },
    ],
    kills: [],
    exits: [],
    erro: null,
    console: {
      linhas: 2,
      len: 83,
    },
  },
  "win32:saida": {
    calls: [
      {
        fn: "execSync",
        len: 28,
        fp: "48b4bc3336",
        nums: ["5173"],
      },
      {
        fn: "execSync",
        len: 21,
        fp: "72f111b0f5",
        nums: ["4242"],
      },
      {
        fn: "execSync",
        len: 28,
        fp: "1c72053cc2",
        nums: ["5174"],
      },
      {
        fn: "execSync",
        len: 21,
        fp: "72f111b0f5",
        nums: ["4242"],
      },
      {
        fn: "execSync",
        len: 28,
        fp: "d0f351aa3d",
        nums: ["3001"],
      },
      {
        fn: "execSync",
        len: 21,
        fp: "72f111b0f5",
        nums: ["4242"],
      },
    ],
    kills: [],
    exits: [],
    erro: null,
    console: {
      linhas: 5,
      len: 230,
    },
  },
  "win32:erro": {
    calls: [
      {
        fn: "execSync",
        len: 28,
        fp: "48b4bc3336",
        nums: ["5173"],
      },
      {
        fn: "execSync",
        len: 28,
        fp: "1c72053cc2",
        nums: ["5174"],
      },
      {
        fn: "execSync",
        len: 28,
        fp: "d0f351aa3d",
        nums: ["3001"],
      },
    ],
    kills: [],
    exits: [],
    erro: null,
    console: {
      linhas: 2,
      len: 83,
    },
  },
  "linux:vazio": {
    calls: [
      {
        fn: "execSync",
        len: 14,
        fp: "e162552e6b",
        nums: ["5173"],
      },
      {
        fn: "execSync",
        len: 14,
        fp: "627921c70c",
        nums: ["5174"],
      },
      {
        fn: "execSync",
        len: 14,
        fp: "7535458b66",
        nums: ["3001"],
      },
    ],
    kills: [],
    exits: [],
    erro: null,
    console: {
      linhas: 2,
      len: 83,
    },
  },
  "linux:saida": {
    calls: [
      {
        fn: "execSync",
        len: 14,
        fp: "e162552e6b",
        nums: ["5173"],
      },
      {
        fn: "execSync",
        len: 12,
        fp: "8595236e4d",
        nums: ["4242"],
      },
      {
        fn: "execSync",
        len: 14,
        fp: "627921c70c",
        nums: ["5174"],
      },
      {
        fn: "execSync",
        len: 12,
        fp: "8595236e4d",
        nums: ["4242"],
      },
      {
        fn: "execSync",
        len: 14,
        fp: "7535458b66",
        nums: ["3001"],
      },
      {
        fn: "execSync",
        len: 12,
        fp: "8595236e4d",
        nums: ["4242"],
      },
    ],
    kills: [],
    exits: [],
    erro: null,
    console: {
      linhas: 5,
      len: 230,
    },
  },
  "linux:erro": {
    calls: [
      {
        fn: "execSync",
        len: 14,
        fp: "e162552e6b",
        nums: ["5173"],
      },
      {
        fn: "execSync",
        len: 14,
        fp: "627921c70c",
        nums: ["5174"],
      },
      {
        fn: "execSync",
        len: 14,
        fp: "7535458b66",
        nums: ["3001"],
      },
    ],
    kills: [],
    exits: [],
    erro: null,
    console: {
      linhas: 2,
      len: 83,
    },
  },
};

describe("clean-ports.mjs (rede)", () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => vi.restoreAllMocks());
  for (const plat of ["win32", "linux"]) {
    for (const modo of ["vazio", "saida", "erro"]) {
      it(`comportamento em ${plat} (${modo})`, async () => {
        const r = await roda(plat, modo);
        if (process.env.REDE_DUMP)
          writeFileSync(
            `${process.env.REDE_DUMP}${plat}-${modo}.json`,
            JSON.stringify(r),
          );
        expect(r).toEqual(ESPERADO[`${plat}:${modo}`]);
      });
    }
  }
});
