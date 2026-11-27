import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { PageSlot } from "./PageSlot.jsx";

function desenhar(props) {
  return render(
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(PageSlot, props),
    ),
  );
}

describe("slot da pagina", () => {
  it("com titulo mostra pacientes e a lista", () => {
    desenhar({
      title: "Pacientes",
      breadcrumb: "Lista",
    });
    const slot = screen.getByTestId("global-header-page-slot");
    expect(slot.textContent).toMatch(/Pacientes/);
    expect(slot.textContent).toMatch(/Lista/);
    expect(slot.querySelector("[aria-hidden='true']")).not.toBeNull();
  });

  it("sem titulo o html fica vazio", () => {
    const vista = desenhar({ breadcrumb: "Lista" });
    expect(vista.container.innerHTML).toBe("");
  });
});
