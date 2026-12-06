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
  it("vazio mostra Entrar", () => {
    desenhar({ loginSubmitting: false, loginError: "" });
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar" }),
    ).toBeInTheDocument();
  });

  it("enviando mostra Entrando e desabilita o botão", () => {
    desenhar({ loginSubmitting: true, loginError: "" });
    expect(screen.getByRole("button", { name: "Entrando…" })).toBeDisabled();
  });

  it("da 3ª tentativa errada em diante sugere pedir ajuda com a senha", () => {
    desenhar({ loginError: "E-mail ou senha incorretos.", loginTentativas: 3 });
    expect(screen.getByRole("alert")).toHaveTextContent(/se esqueceu a senha/i);
  });

  it("bloqueado mostra a contagem e trava o botão", () => {
    desenhar({
      loginError: "Muitas tentativas.",
      loginTentativas: 5,
      loginBloqueadoAte: Date.now() + 30000,
    });
    expect(
      screen.getByRole("button", { name: /Tente de novo em 0:(30|29)/ }),
    ).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Muitas tentativas.");
  });

  it("erro mostra a frase de senha incorreta", () => {
    desenhar({
      loginSubmitting: false,
      loginError: "E-mail ou senha incorretos.",
    });
    expect(
      screen.getByText("E-mail ou senha incorretos."),
    ).toBeInTheDocument();
  });
});
