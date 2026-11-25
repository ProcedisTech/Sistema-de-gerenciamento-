// Indicadores da Gestão de equipe (D5): cartão estreito por container query.
// A garantia vive nas classes Tailwind do elemento renderizado (o jsdom não aplica CSS, então o teste lê
// as classes exatas, escritas à mão). Antes lia gestaoEquipe.css.
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { propsListaEquipe } from "./propsListaEquipe";

vi.mock("../../components/configuracoes/BarraPerfis", () => ({
  BarraPerfis: ({ children }) => children,
}));

import { ListaEquipe } from "../../components/configuracoes/ListaEquipe";

afterEach(cleanup);

const C = "[@container_(max-width:136px)]";
const classes = (el) => [...el.classList];
const cartoes = () => {
  render(React.createElement(ListaEquipe, propsListaEquipe()));
  const todos = within(screen.getByTestId("kpis")).getAllByTestId("kpi");
  expect(todos).toHaveLength(5); // sinal positivo
  return todos;
};

describe("D5: cartão estreito (classes Tailwind do cartão)", () => {
  it("o cartão é container inline-size", () => {
    for (const k of cartoes())
      expect(classes(k)).toContain("[container-type:inline-size]");
  });
  it(`${C}: selo absoluto em 48px/16px; rótulo com 28px e 0.02em`, () => {
    for (const k of cartoes()) {
      const selo = classes(within(k).getByTestId("kpi-selo"));
      for (const c of [`${C}:absolute`, `${C}:top-[48px]`, `${C}:right-4`])
        expect(selo).toContain(c);
      const rotulo = classes(within(k).getByTestId("kpi-rotulo"));
      expect(rotulo).toContain(`${C}:min-h-[28px]`);
      expect(rotulo).toContain(`${C}:tracking-[0.02em]`);
    }
  });
  it(`abaixo de 768px (max-md) + ${C}: selo em 43px/12px`, () => {
    for (const k of cartoes()) {
      const selo = classes(within(k).getByTestId("kpi-selo"));
      expect(selo).toContain(`max-md:${C}:top-[43px]`);
      expect(selo).toContain(`max-md:${C}:right-3`);
    }
  });
  it("fora de qualquer container query o selo não é absoluto", () => {
    for (const k of cartoes()) {
      const selo = classes(within(k).getByTestId("kpi-selo"));
      expect(selo).toContain("shrink-0"); // sinal positivo: é o selo em fluxo
      // nenhuma classe de posição sem o prefixo da container query
      expect(selo.filter((c) => /^(absolute|fixed|sticky)$/.test(c))).toEqual(
        [],
      );
    }
  });
  it("rótulo: sem reticências e fonte nunca abaixo de 11px, em qualquer classe", () => {
    for (const k of cartoes()) {
      const rotulo = within(k).getByTestId("kpi-rotulo");
      const cl = classes(rotulo);
      expect(cl.length).toBeGreaterThan(0); // sinal positivo
      for (const corta of [
        "truncate",
        "text-ellipsis",
        "whitespace-nowrap",
        "overflow-hidden",
      ])
        expect(cl, rotulo.textContent).not.toContain(corta);
      const tamanhos = cl
        .map((c) => c.match(/(?:^|:)text-\[(\d+(?:\.\d+)?)px\]$/)?.[1])
        .filter(Boolean);
      expect(tamanhos.length).toBeGreaterThan(0); // sinal positivo: o tamanho está escrito
      for (const t of tamanhos)
        expect(parseFloat(t)).toBeGreaterThanOrEqual(11);
      // nada de text-xs/sm... pequeno demais: só as escalas >= 12px do Tailwind
      expect(cl.some((c) => /(^|:)text-\[?(?:[0-9]|10)px\]?$/.test(c))).toBe(
        false,
      );
    }
  });
});
