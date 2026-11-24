import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const cssPath =
  import.meta.env.VITE_AUDITORIA_CSS_PATH || path.join(dir, "auditoria.css");
const css = fs.readFileSync(cssPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const jsx = ["AuditoriaView.jsx", "AuditoriaDetailsModal.jsx"]
  .map((f) => fs.readFileSync(path.join(dir, f), "utf8"))
  .join("\n");

// Seletores = texto antes de cada "{" que nao seja at-rule nem passo de keyframes.
const seletores = [...css.matchAll(/([^{}]+)\{/g)]
  .map((m) => m[1].trim())
  .filter(
    (s) =>
      s &&
      !s.startsWith("@") &&
      !/^(from|to|[\d.]+%)(\s*,\s*(from|to|[\d.]+%))*$/.test(s),
  )
  .flatMap((s) => s.split(",").map((x) => x.trim()));

describe("auditoria.css", () => {
  it("toda classe audit-* usada em className tem regra no css", () => {
    const usadas = new Set();
    for (const m of jsx.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
      for (const t of (m[1] ?? m[2]).matchAll(/\baudit-[a-z0-9-]+/g))
        usadas.add(t[0]);
    }
    expect(usadas.size).toBeGreaterThan(20);
    const todos = seletores.join(" | ");
    // ganchos de marcacao sem regra propria (os filhos tem classes audit-* proprias)
    const ganchos = ["audit-field-search", "audit-detail", "audit-diff"];
    usadas.forEach((c) => ganchos.includes(c) && usadas.delete(c));
    const semRegra = [...usadas].filter(
      (c) => !new RegExp(String.raw`\.${c}(?![\w-])`).test(todos),
    );
    expect(semRegra).toEqual([]);
  });

  it("classe generica so aparece escopada sob .prototype-auditoria[-overlay]", () => {
    // escopo valido: comeca em .prototype-auditoria[-overlay] ou em uma classe audit-* (unica da tela)
    const vazados = seletores.filter(
      (s) =>
        !/^\.(prototype-auditoria(-overlay)?|audit-[\w-]+)(?![\w-])/.test(s),
    );
    expect(vazados).toEqual([]);
  });
});
