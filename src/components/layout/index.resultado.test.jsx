import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  GlobalHeader,
  MobileNavigation,
  PageSlot,
  Sidebar,
  Stepper,
} from "./index.js";
import {
  VIEWPORT_DIALOG_OPEN_EVENT,
  ViewportDialog,
} from "../shared/ViewportDialog.jsx";

function desenhar(elemento) {
  window.matchMedia = function media() {
    return { matches: false, addEventListener() {}, removeEventListener() {} };
  };
  return render(React.createElement(React.StrictMode, null, elemento));
}

describe("barril de layout e dialogo", () => {
  it("reexporta as cinco pecas", () => {
    expect(typeof Sidebar).toBe("function");
    expect(typeof Stepper).toBe("function");
    expect(typeof MobileNavigation).toBe("function");
    expect(typeof GlobalHeader).toBe("function");
    expect(typeof PageSlot).toBe("function");
  });

  it("o evento do dialogo tem o nome combinado", () => {
    expect(VIEWPORT_DIALOG_OPEN_EVENT).toBe("procedi:viewport-dialog-open");
  });

  it("aberto mostra o miolo", () => {
    desenhar(
      React.createElement(
        ViewportDialog,
        { open: true, onDismiss() {}, titleId: "t" },
        React.createElement("p", null, "Miolo do dialogo"),
      ),
    );
    expect(screen.getByText("Miolo do dialogo").textContent).toMatch(/Miolo/);
  });
});
