// @vitest-environment node
// Contrato de CSS da Onda 3 (E1, V1, V2): CSS lido do arquivo real, esperado escrito a mao.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const RAIZ = fileURLToPath(new URL("../../../", import.meta.url));
const lerCss = (rel) =>
  postcss.parse(fs.readFileSync(path.resolve(RAIZ, rel), "utf8"));

// Declaracoes de todas as regras cujo seletor, em lista, e exatamente `sel` (a ultima declaracao vence).
function decl(root, sel) {
  const d = {};
  let achou = 0;
  root.walkRules((r) => {
    if (!r.selectors.map((s) => s.trim()).includes(sel)) return;
    achou++;
    r.walkDecls((x) => {
      d[x.prop] = x.value;
    });
  });
  expect(achou).toBeGreaterThan(0); // sinal positivo: a regra existe
  return d;
}

const equipe = lerCss("src/components/configuracoes/gestaoEquipe.css");
const pessoa = lerCss("src/components/configuracoes/equipePessoa.css");

describe("truncamento com reticencias", () => {
  it("E1: .chip corta com reticencias", () => {
    const d = decl(equipe, ".prototype-equipe .chip");
    expect(d.overflow).toBe("hidden");
    expect(d["text-overflow"]).toBe("ellipsis");
  });
  it("V1: nome em .who .t b corta com reticencias numa linha", () => {
    const d = decl(equipe, ".prototype-equipe .who .t b");
    expect(d.overflow).toBe("hidden");
    expect(d["text-overflow"]).toBe("ellipsis");
    expect(d["white-space"]).toBe("nowrap");
  });
});

describe("V2: avatar da ficha deixa a coroa aparecer", () => {
  it(".av nao corta (sem overflow:hidden) e continua redondo", () => {
    const d = decl(pessoa, ".equipe-pessoa .av");
    expect(d.overflow).not.toBe("hidden");
    expect(d["border-radius"]).toBe("50%");
  });
  it("a foto do avatar e arredondada", () => {
    expect(decl(pessoa, ".equipe-pessoa .av img")["border-radius"]).toBe("50%");
  });
});
