import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./AppRefactored.jsx", () => ({
  default: function AplicativoMarcado() {
    return <p>aplicativo refatorado</p>;
  },
}));

import App from "./App.jsx";

describe("App", () => {
  it("entrega o aplicativo refatorado", () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    expect(screen.getByText("aplicativo refatorado")).toBeInTheDocument();
  });
});
