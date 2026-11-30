import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import postcss from "postcss";

const dir = path.dirname(fileURLToPath(import.meta.url));
const norm = (s) =>
  s
    .replace(/\s+/g, " ")
    .replace(/\s*,\s*/g, ",")
    .trim()
    .toLowerCase();

// Seletor (com o contexto de @media) -> declaracoes efetivas, sem depender da ordem dentro da regra.
function mapaEfetivo(css) {
  const mapa = new Map();
  postcss.parse(css).walkRules((rule) => {
    const ctx = [];
    for (let p = rule.parent; p && p.type === "atrule"; p = p.parent) {
      ctx.unshift(`@${p.name} ${norm(p.params)}`);
    }
    for (const sel of rule.selectors) {
      const chave = `${ctx.join(" > ")} | ${norm(sel)}`;
      const decl = mapa.get(chave) ?? {};
      rule.walkDecls((d) => {
        decl[norm(d.prop)] = norm(d.value) + (d.important ? "!important" : "");
      });
      mapa.set(chave, decl);
    }
  });
  return mapa;
}

function impressao(css) {
  const linhas = [...mapaEfetivo(css).entries()]
    .map(
      ([k, v]) =>
        `${k}{${Object.keys(v)
          .sort()
          .map((p) => `${p}:${v[p]}`)
          .join(";")}}`,
    )
    .sort();
  return {
    n: linhas.length,
    sha1: createHash("sha1").update(linhas.join("\n")).digest("hex"),
  };
}

describe("rede do css · equipePessoa.css", () => {
  it("mantem o css efetivo (seletor -> declaracoes) do original", () => {
    const css = fs.readFileSync(path.join(dir, "equipePessoa.css"), "utf8");
    expect(impressao(css)).toEqual({
      n: 10,
      sha1: "a56d34d752a78bf81f164d2ed07634a8bd626726",
    });
  });
});
