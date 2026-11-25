import React from "react";
import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DefaultIcon, { PrototypeIcon } from "./PrototypeIcon";

const NOMES = [
  "users",
  "cal",
  "calok",
  "caloff",
  "ucog",
  "gear",
  "out",
  "bell",
  "search",
  "filter",
  "cr",
  "cd",
  "cl",
  "plus",
  "check",
  "x",
  "crown",
  "wa",
  "shield",
  "sort",
  "sliders",
  "pen",
  "copy",
  "trash",
  "info",
  "lock",
  "uplus",
  "hist",
  "mail",
  "phone",
  "clip",
  "steth",
  "book",
  "bld",
  "file",
  "fold",
  "bulb",
  "sparkles",
  "shield-check",
  "pin",
];

const miolo = (html) =>
  html.slice(html.indexOf(">") + 1, html.lastIndexOf("</svg>"));
const svgDe = (props) =>
  render(<PrototypeIcon {...props} />).container.querySelector("svg");

describe("PrototypeIcon", () => {
  it("tem 40 nomes distintos na lista do contrato", () => {
    expect(new Set(NOMES).size).toBe(40);
  });

  it.each(NOMES)("%s renderiza um svg com desenho", (name) => {
    const svg = svgDe({ name });
    expect(svg).not.toBeNull();
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.children.length).toBeGreaterThan(0);
  });

  it("nome desconhecido ou ausente cai no escudo", () => {
    const escudo = miolo(renderToStaticMarkup(<PrototypeIcon name="shield" />));
    expect(
      miolo(renderToStaticMarkup(<PrototypeIcon name="nao-existe" />)),
    ).toBe(escudo);
    expect(miolo(renderToStaticMarkup(<PrototypeIcon />))).toBe(escudo);
  });

  it("todo nome com desenho próprio é diferente do escudo", () => {
    const escudo = miolo(renderToStaticMarkup(<PrototypeIcon name="shield" />));
    for (const n of NOMES.filter((x) => x !== "shield")) {
      expect(
        miolo(renderToStaticMarkup(<PrototypeIcon name={n} />)),
        n,
      ).not.toBe(escudo);
    }
  });

  it("export nomeado e padrão são o mesmo componente", () => {
    expect(DefaultIcon).toBe(PrototypeIcon);
  });

  it("tamanhos: número, s, l e padrão", () => {
    expect(svgDe({ name: "x", size: 30 }).getAttribute("width")).toBe("30");
    expect(svgDe({ name: "x", size: "s" }).getAttribute("width")).toBe("16");
    expect(svgDe({ name: "x", size: "l" }).getAttribute("height")).toBe("22");
    expect(svgDe({ name: "x", size: "m" }).getAttribute("width")).toBe("18");
    expect(svgDe({ name: "x" }).getAttribute("width")).toBe("18");
  });

  it("classe, aria-hidden e props repassadas", () => {
    const svg = svgDe({
      name: "x",
      className: "custom",
      "aria-label": "Fechar",
    });
    expect(svg).toHaveClass("prototype-icon", "custom");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("aria-label")).toBe("Fechar");
    expect(
      svgDe({ name: "x", "aria-hidden": "false" }).getAttribute("aria-hidden"),
    ).toBe("false");
  });

  it("monta dentro de React.StrictMode", () => {
    const { container } = render(
      <React.StrictMode>
        <PrototypeIcon name="crown" size="l" className="a" />
      </React.StrictMode>,
    );
    const svgs = container.querySelectorAll("svg");
    expect(svgs).toHaveLength(1);
    expect(svgs[0].getAttribute("width")).toBe("22");
    expect(svgs[0]).toHaveClass("prototype-icon", "a");
  });
});

describe("PrototypeIcon: nao encolhe ao lado de texto que quebra", () => {
  it.each(["check", "shield", "x"])(
    "%s tem shrink-0 e mantem a classe do contrato",
    (name) => {
      const c = svgDe({ name, className: "extra" })
        .getAttribute("class")
        .split(/\s+/);
      expect(c).toEqual(
        expect.arrayContaining(["prototype-icon", "shrink-0", "extra"]),
      );
    },
  );
});
