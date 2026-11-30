import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./AppRefactored.jsx", () => ({
  default: function Painel() {
    return <p>painel simulado</p>;
  },
}));

import App from "./App.jsx";

describe("App (rede)", () => {
  it("é uma função de componente que não recebe argumentos", () => {
    expect(typeof App).toBe("function");
    expect(App.length).toBe(0);
  });

  it("desenha o painel uma vez, com ou sem props", () => {
    render(<App ignorada="x" />);
    expect(screen.getAllByText("painel simulado")).toHaveLength(1);
  });

  it("devolve um elemento React, não um texto", () => {
    const el = App();
    expect(el && typeof el === "object" && "type" in el).toBe(true);
  });

  it("monta e desmonta em StrictMode sem erro", () => {
    const { unmount } = render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    expect(() => unmount()).not.toThrow();
  });
});
