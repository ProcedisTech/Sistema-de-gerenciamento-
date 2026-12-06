import { describe, it, expect } from "vitest";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

// Rede do CSS efetivo: seletor (com contexto de @media/@layer) -> propriedade -> valores em ordem.
// Compara so a impressao digital; a ordem entre propriedades diferentes e a forma da regra nao contam.
const dirAtual = path.dirname(fileURLToPath(import.meta.url));
const norm = (s) => s.replace(/\s+/g, " ").trim();

function dividirSeletor(sel) {
  const partes = [];
  let prof = 0;
  let atual = "";
  for (const ch of sel) {
    if (ch === "(" || ch === "[") prof++;
    if (ch === ")" || ch === "]") prof--;
    if (ch === "," && prof === 0) {
      partes.push(norm(atual));
      atual = "";
    } else atual += ch;
  }
  partes.push(norm(atual));
  return partes;
}

export function mapaEfetivo(css) {
  const mapa = {};
  const poe = (chave, prop, valor) => {
    mapa[chave] ??= {};
    (mapa[chave][prop] ??= []).push(valor);
  };
  const contexto = (no) => {
    const c = [];
    for (let p = no.parent; p && p.type !== "root"; p = p.parent) {
      c.unshift(`@${p.name} ${norm(p.params)}`);
    }
    return c.join(" > ");
  };
  postcss.parse(css).walk((no) => {
    if (no.type === "atrule" && !no.nodes && no.parent.type === "root") {
      poe(`@${no.name} ${norm(no.params)}`, "", "");
    }
    if (no.type === "atrule" && no.name === "apply") {
      for (const s of dividirSeletor(no.parent.selector ?? "")) {
        poe(`${contexto(no.parent)}|${s}`, "@apply", norm(no.params));
      }
    }
    if (no.type !== "decl") return;
    const pai = no.parent;
    const valor = norm(no.value) + (no.important ? " !important" : "");
    const prop = no.prop.toLowerCase();
    if (pai.type === "rule") {
      const ctx = contexto(pai);
      for (const s of dividirSeletor(pai.selector))
        poe(`${ctx}|${s}`, prop, valor);
    } else {
      poe(`${contexto(no)}|@${pai.name} ${norm(pai.params)}`, prop, valor);
    }
  });
  return mapa;
}

export function impressao(css) {
  const mapa = mapaEfetivo(css);
  const ordenado = Object.keys(mapa)
    .sort()
    .map((k) => [
      k,
      Object.keys(mapa[k])
        .sort()
        .map((p) => [p, mapa[k][p]]),
    ]);
  return crypto
    .createHash("sha1")
    .update(JSON.stringify(ordenado))
    .digest("hex");
}

// 06/12: .anamnese-sora deixou de forçar a Sora (ficha usa Inter, protótipo da barra fixa).
const ORIGINAL = "dc56208c59f2614a17c2acf3435034eafcf761c3";

describe("index.css (rede do CSS efetivo)", () => {
  const css = fs.readFileSync(path.resolve(dirAtual, "index.css"), "utf8");

  it("mantem seletores, declaracoes, keyframes e media iguais ao original", () => {
    expect(impressao(css)).toBe(ORIGINAL);
  });

  it("tem as diretivas tailwind e o keyframes shake", () => {
    const mapa = mapaEfetivo(css);
    for (const d of ["base", "components", "utilities"]) {
      expect(mapa[`@tailwind ${d}`]).toBeDefined();
    }
    expect(Object.keys(mapa).some((k) => k.includes("@keyframes shake"))).toBe(
      true,
    );
  });
});
