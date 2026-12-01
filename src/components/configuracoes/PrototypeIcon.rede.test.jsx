import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "@testing-library/jest-dom";
import { PrototypeIcon } from "./PrototypeIcon.jsx";

const svgDe = (props) =>
  render(<PrototypeIcon {...props} />).container.querySelector("svg");
const miolo = (svg) => svg.innerHTML;

describe("rede: PrototypeIcon", () => {
  it("classes: shrink-0 sempre; sem className nao sobra espaco", () => {
    const svg = svgDe({ name: "x" });
    expect(svg.getAttribute("class")).toContain("prototype-icon");
    expect(svg.getAttribute("class")).toContain("shrink-0");
    expect(svg.getAttribute("class")).not.toMatch(/\s$/);
    const comClasse = svgDe({ name: "x", className: "a b" });
    expect(comClasse).toHaveClass("prototype-icon", "shrink-0", "a", "b");
  });

  it("pares que desenham o mesmo icone", () => {
    expect(miolo(svgDe({ name: "book" }))).toBe(
      miolo(svgDe({ name: "sparkles" })),
    );
    expect(miolo(svgDe({ name: "fold" }))).toBe(miolo(svgDe({ name: "file" })));
    expect(miolo(svgDe({ name: "book" }))).not.toBe(
      miolo(svgDe({ name: "file" })),
    );
  });

  it("nome vazio, nulo ou fora da lista cai no escudo", () => {
    const escudo = miolo(svgDe({ name: "shield" }));
    for (const name of ["", null, undefined, "SHIELD"]) {
      expect(miolo(svgDe({ name }))).toBe(escudo);
    }
  });

  it("tamanho: 0 vale 0, string numerica cai no padrao, nulo cai no padrao", () => {
    expect(svgDe({ name: "x", size: 0 }).getAttribute("width")).toBe("0");
    expect(svgDe({ name: "x", size: "30" }).getAttribute("width")).toBe("18");
    expect(svgDe({ name: "x", size: null }).getAttribute("width")).toBe("18");
    expect(svgDe({ name: "x", size: "s" }).getAttribute("height")).toBe("16");
  });

  it("props extras (data, role, style) chegam ao svg", () => {
    const svg = svgDe({
      name: "bell",
      "data-testid": "ic",
      role: "img",
      style: { color: "red" },
    });
    expect(svg.getAttribute("data-testid")).toBe("ic");
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.style.color).toBe("red");
  });

  it("aria-hidden vale true e quem chama pode trocar", () => {
    expect(svgDe({ name: "x" }).getAttribute("aria-hidden")).toBe("true");
    expect(
      svgDe({ name: "x", "aria-hidden": false }).getAttribute("aria-hidden"),
    ).toBe("false");
    expect(svgDe({ name: "x" }).getAttributeNames()).toEqual([
      "xmlns",
      "width",
      "height",
      "viewBox",
      "fill",
      "stroke",
      "stroke-width",
      "stroke-linecap",
      "stroke-linejoin",
      "class",
      "aria-hidden",
    ]);
  });
});
