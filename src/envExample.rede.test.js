import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const bruto = readFileSync(".env.example", "utf8");
const linhas = bruto.split(/\r?\n/);
const ehComentario = (l) => /^\s*#/.test(l);
const nomes = linhas
  .map((l) => /^\s*#?\s*([A-Z][A-Z0-9_]*)=/.exec(l)?.[1])
  .filter(Boolean);

describe(".env.example (rede): nomes e marcas", () => {
  it("o conjunto de nomes de variável não muda", () => {
    expect(nomes).toHaveLength(12);
    const sha = createHash("sha1")
      .update([...nomes].sort().join("\n"))
      .digest("hex");
    expect(sha).toBe("bedae62881a92809863d782b3fa8284da367569d");
  });

  it("todas as variáveis aparecem comentadas, nenhuma ativa", () => {
    expect(
      linhas.filter((l) => l.trim() !== "" && !ehComentario(l)),
    ).toHaveLength(0);
  });

  it("contagens de linhas e comentários", () => {
    expect(linhas).toHaveLength(41);
    expect(linhas.filter(ehComentario)).toHaveLength(30);
    expect(linhas.filter((l) => l.trim() === "")).toHaveLength(11);
  });

  it("sequência de comentários e brancos, fim de linha CRLF e quebra final", () => {
    const tipos = linhas.map((l) => (ehComentario(l) ? "c" : "b")).join("");
    expect(tipos).toBe("ccbccbcccccccbccbccbccbccbccccbccbccbcccb");
    expect(bruto.includes("\r\n")).toBe(true);
    expect(bruto.endsWith("\n")).toBe(true);
  });
});
