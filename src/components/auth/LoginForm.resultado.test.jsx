import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LoginForm } from "./LoginForm";

const base = {
  username: "",
  setUsername: () => {},
  password: "",
  setPassword: () => {},
  showPassword: false,
  setShowPassword: () => {},
  handleLogin: () => {},
};

function desenhar(extra) {
  render(
    <StrictMode>
      <LoginForm {...base} {...extra} />
    </StrictMode>,
  );
}

describe("LoginForm estados", () => {
  it("vazio mostra Entrar no Sistema", () => {
    desenhar({ loginSubmitting: false, loginError: "" });
    expect(
      screen.getByRole("button", { name: "Entrar no Sistema" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("heading", { name: "Procedi" }),
    ).toBeInTheDocument();
  });

  it("enviando mostra Entrando e desabilita o botão", () => {
    desenhar({ loginSubmitting: true, loginError: "" });
    expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
  });

  it("erro mostra a frase de senha incorreta", () => {
    desenhar({
      loginSubmitting: false,
      loginError: "Usuário ou senha incorretos.",
    });
    expect(
      screen.getByText("Usuário ou senha incorretos."),
    ).toBeInTheDocument();
  });
});
