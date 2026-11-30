import { readFileSync } from "node:fs";
import process from "node:process";
import { describe, expect, it } from "vitest";

// Rede estatica: o script NUNCA e executado (mata processos nas portas).
const caminho =
  process.env.CLEAN_PORTS_ARQ ?? new URL("./clean-ports.ps1", import.meta.url);
const src = readFileSync(caminho, "utf8");
const esperado = {
  portas: [3001, 5173, 5174],
  cmdlets: [
    "Get-NetTCPConnection",
    "Get-Process",
    "Select-Object",
    "Stop-Process",
    "Write-Host",
  ],
  parametros: [
    "-ErrorAction",
    "-ExpandProperty",
    "-Force",
    "-Id",
    "-LocalPort",
    "-State",
    "-Unique",
    "-and",
    "-ne",
    "-not",
  ],
  nativos: [],
  temStop: true,
  temParam: true,
  chavesBalanceadas: true,
  parentesesBalanceados: true,
};

const achar = (re) => [...new Set(src.match(re) ?? [])].sort();

describe("clean-ports.ps1: rede estatica", () => {
  it("conjunto de portas", () => {
    const sem = src.replace(/#.*/g, "");
    const n = [...sem.matchAll(/(?<![\w.])(\d{2,5})(?![\w.])/g)]
      .map((m) => Number(m[1]))
      .filter((p) => p >= 1024 && p <= 65535);
    expect([...new Set(n)].sort((a, b) => a - b)).toEqual(esperado.portas);
  });

  it("cmdlets usados", () => {
    expect(
      achar(
        /\b(?:Get|Set|Stop|Start|Write|Test|Select|Where|ForEach|Sort|Out|Remove|New|Invoke|Format|Measure|Add|Clear|Read|Wait)-[A-Za-z]+\b/g,
      ),
    ).toEqual(esperado.cmdlets);
  });

  it("parametros usados", () => {
    expect(achar(/(?<![\w$])-[A-Za-z]{2,}\b/g)).toEqual(esperado.parametros);
  });

  it("comandos nativos", () => {
    const n = [
      ...new Set(
        (
          src.match(
            /\b(netstat|taskkill|findstr|tasklist|cmd|wmic|npx|node|powershell)(?:\.exe)?\b/gi,
          ) ?? []
        ).map((x) => x.toLowerCase().replace(/\.exe$/, "")),
      ),
    ].sort();
    expect(n).toEqual(esperado.nativos);
  });

  it("encerra processo: sim ou nao", () => {
    expect(/Stop-Process|taskkill/i.test(src)).toBe(esperado.temStop);
    expect(/^\s*param\s*\(/im.test(src)).toBe(esperado.temParam);
  });

  it("chaves e parenteses balanceados", () => {
    expect(src.split("{").length === src.split("}").length).toBe(
      esperado.chavesBalanceadas,
    );
    expect(src.split("(").length === src.split(")").length).toBe(
      esperado.parentesesBalanceados,
    );
  });
});
