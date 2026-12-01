import React from "react";
import { createHash } from "node:crypto";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TermoVisualizacao } from "./TermoVisualizacao.jsx";

function retrato(el) {
  const classes = [...el.classList].sort().join(" ");
  return [
    el.tagName,
    el.parentElement.tagName,
    el.children.length,
    [...el.attributes].map((a) => a.name).join(","),
    el.classList.length,
    createHash("sha1").update(classes).digest("hex").slice(0, 16),
  ].join(" ");
}

describe("TermoVisualizacao · lote 9T-17 · moldura do cabeçalho", () => {
  it("duas caixas (ícone e três linhas), por impressão digital", () => {
    const { container } = render(<TermoVisualizacao />);
    const header = container.querySelector("header");
    expect([...header.querySelectorAll("div")].map(retrato)).toEqual([
      "DIV HEADER 1 class 4 ff72d792ba1e8fb0",
      "DIV DIV 1 class 11 c8ded02eae39dc5c",
      "DIV HEADER 3 class 4 8af45996c85f7ee7",
    ]);
    const [fora, caixa, coluna] = header.querySelectorAll("div");
    expect(caixa.parentElement).toBe(fora);
    expect(caixa.firstElementChild.tagName).toBe("svg");
    expect([...header.children]).toEqual([fora, coluna]);
  });
});
