import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

// Rede da folha de estilo: so afirma nomes e diretivas, sem copiar regras.
const dirAtual = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.resolve(dirAtual, "index.css"), "utf8");
const root = postcss.parse(css);

const seletores = [];
root.walkRules((r) => seletores.push(r.selector));

describe("index.css (rede)", () => {
  it("tem as tres diretivas do Tailwind", () => {
    const nomes = [];
    root.walkAtRules("tailwind", (a) => nomes.push(a.params));
    expect(nomes).toEqual(
      expect.arrayContaining(["base", "components", "utilities"]),
    );
  });

  it("define a animacao shake com passos", () => {
    let passos = 0;
    root.walkAtRules("keyframes", (k) => {
      if (k.params === "shake") passos = k.nodes.length;
    });
    // o uso e feito por utilitario arbitrario do Tailwind de animacao do Tailwind nos componentes
    expect(passos).toBeGreaterThanOrEqual(2);
  });

  it("tem os seletores da folha de termo", () => {
    const tem = (nome) =>
      seletores.some((s) => s.split(",").some((p) => p.trim() === nome));
    expect(tem(".termo-folha")).toBe(true);
    expect(tem(".termo-folha--view")).toBe(true);
  });
});
