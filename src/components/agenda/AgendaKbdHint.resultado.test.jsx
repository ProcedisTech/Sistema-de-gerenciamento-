import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { AgendaKbdHint } from "./AgendaKbdHint.jsx";

function temTokens(classe, partes) {
  const pedacos = String(classe || "").split(" ");
  partes.forEach(function parte(token) {
    expect(pedacos.indexOf(token) >= 0).toBe(true);
  });
}

describe("faixa de teclado", () => {
  it("fica oculta para o leitor e sobe com a entrada", () => {
    const vista = render(
      React.createElement(
        React.StrictMode,
        null,
        React.createElement(AgendaKbdHint, {
          showEntrance: true,
          className: "extra-faixa",
        }),
      ),
    );
    const faixa = vista.container.querySelector("aside");
    expect(faixa.getAttribute("aria-hidden")).toBe("true");
    temTokens(faixa.className, [
      "pointer-events-none",
      "hidden",
      "shrink-0",
      "items-center",
      "gap-3",
      "font-mono",
      "text-ink-500",
      "lg:flex",
      "animate-agenda-rise",
      "extra-faixa",
    ]);
  });
});
