import { createHash } from "node:crypto";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/supabaseClient.js", () => ({
  supabase: { auth: { signUp: vi.fn() } },
}));
vi.mock("../../services/api.js", () => ({
  organizacaoApi: { criar: vi.fn() },
  ufApi: { listar: vi.fn(async () => []) },
  getApiErrorToastMessage: vi.fn(),
  authHeadersForFetch: vi.fn(async () => ({})),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));

import { LoginForm } from "./LoginForm";
import { CadastrarClinica } from "./CadastrarClinica";

const digital = (no) =>
  createHash("sha1").update(no.outerHTML).digest("hex").slice(0, 12);

const login = (extra) =>
  render(
    <LoginForm
      username=""
      setUsername={vi.fn()}
      password=""
      setPassword={vi.fn()}
      showPassword={false}
      setShowPassword={vi.fn()}
      handleLogin={vi.fn()}
      loginSubmitting={false}
      loginError=""
      {...extra}
    />,
  ).container.querySelector("form");

describe("rede 9T-05 - impressao digital do DOM", () => {
  it("formulario de entrar, parado", () => {
    expect(digital(login())).toBe("7270eed6746d");
  });

  it("formulario de entrar, preenchido e enviando", () => {
    const form = login({
      username: "ana",
      disabled: true,
      loginSubmitting: true,
    });
    expect(digital(form)).toBe("4c4ba8468956");
  });

  it("cartao de cargo do cadastro da clinica", async () => {
    render(<CadastrarClinica onComplete={vi.fn()} />);
    const select = await screen.findByLabelText(
      "Sua profissão / cargo na clínica",
    );
    expect(select.value).toBe("esteticista");
    expect(digital(select.parentElement.parentElement)).toBe("4084642ebe56");
  });
});
