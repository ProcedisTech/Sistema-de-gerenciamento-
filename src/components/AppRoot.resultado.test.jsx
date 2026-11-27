import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import AppRoot from "./AppRoot.jsx";

const controle = vi.hoisted(() => ({ cair: false }));

vi.mock("./App.jsx", () => ({
  default: () => {
    if (controle.cair) throw new Error("queda do aplicativo");
    return <div>aplicativo montado</div>;
  },
}));
vi.mock("./system/BackendGate.jsx", () => ({
  BackendGate: ({ children }) => <div>{children}</div>,
}));
vi.mock("../contexts/OrgContext.jsx", () => ({
  OrgProvider: ({ children }) => <div>{children}</div>,
}));
vi.mock("../config/apiEnv.js", () => ({
  warnDevApiBaseIfMisconfigured: () => {},
}));

describe("AppRoot", () => {
  it("mostra o aplicativo dentro do limite de erro", () => {
    render(
      <StrictMode>
        <AppRoot />
      </StrictMode>,
    );
    expect(screen.getByText("aplicativo montado")).toBeInTheDocument();
  });

  it("o limite de erro segura a queda do aplicativo", () => {
    controle.cair = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <StrictMode>
        <AppRoot />
      </StrictMode>,
    );
    expect(
      screen.getByRole("heading", { name: "O app encontrou um erro" }),
    ).toBeInTheDocument();
    expect(screen.getByText("queda do aplicativo")).toBeInTheDocument();
  });
});
