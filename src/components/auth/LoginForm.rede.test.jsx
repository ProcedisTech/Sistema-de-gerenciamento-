import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ signUp: vi.fn(), resolver: null }));

vi.mock("../../lib/supabaseClient.js", () => ({
  supabase: { auth: { signUp: fake.signUp } },
}));

import { LoginForm } from "./LoginForm";

const SENHA_FALSA = "senha-falsa-1";

function props(extra = {}) {
  return {
    username: "",
    setUsername: vi.fn(),
    password: "",
    setPassword: vi.fn(),
    showPassword: false,
    setShowPassword: vi.fn(),
    handleLogin: vi.fn((e) => e.preventDefault()),
    loginSubmitting: false,
    loginError: "",
    ...extra,
  };
}

function desenhar(extra) {
  const p = props(extra);
  const r = render(
    <StrictMode>
      <LoginForm {...p} />
    </StrictMode>,
  );
  return { p, ...r };
}

const irParaCadastro = () =>
  fireEvent.click(
    screen.getByRole("button", { name: "Não tem conta? Cadastre-se" }),
  );
const formDaTela = (container) => container.querySelector("form");

describe("LoginForm rede - modo entrar", () => {
  it("textos fixos, campos e atributos", () => {
    desenhar();
    expect(
      screen.getByText("Sistema de Gerenciamento Premium"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Servidor da API conectado — você pode entrar\./),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Acesse com seu e-mail e senha"),
    ).toBeInTheDocument();
    expect(screen.getByText("E-mail ou nome completo")).toBeInTheDocument();
    expect(screen.getByText("Senha")).toBeInTheDocument();
    const usuario = screen.getByPlaceholderText("E-mail ou nome cadastrado");
    expect(usuario).toHaveAttribute("type", "text");
    expect(usuario).toHaveAttribute("autocomplete", "username");
    expect(usuario).toBeRequired();
    const senha = screen.getByPlaceholderText("Sua senha");
    expect(senha).toHaveAttribute("type", "password");
    expect(senha).toHaveAttribute("autocomplete", "current-password");
    expect(senha).toBeRequired();
  });

  it("digitar chama os setters com o texto e o submit chama handleLogin com o evento", () => {
    const { p, container } = desenhar({
      username: "ana",
      password: SENHA_FALSA,
    });
    fireEvent.change(screen.getByPlaceholderText("E-mail ou nome cadastrado"), {
      target: { value: "bia" },
    });
    fireEvent.change(screen.getByPlaceholderText("Sua senha"), {
      target: { value: "outra-falsa" },
    });
    expect(p.setUsername).toHaveBeenCalledWith("bia");
    expect(p.setPassword).toHaveBeenCalledWith("outra-falsa");
    expect(
      screen.getByPlaceholderText("E-mail ou nome cadastrado"),
    ).toHaveValue("ana");
    fireEvent.submit(formDaTela(container));
    expect(p.handleLogin).toHaveBeenCalledTimes(1);
    expect(p.handleLogin.mock.calls[0][0].type).toBe("submit");
  });

  it("o olho alterna a senha pedindo o inverso ao pai e mostra o texto quando showPassword", () => {
    const { p } = desenhar();
    const botaoOlho = screen
      .getByPlaceholderText("Sua senha")
      .parentElement.querySelector("button[type=button]");
    fireEvent.click(botaoOlho);
    expect(p.setShowPassword).toHaveBeenCalledTimes(1);
    const arg = p.setShowPassword.mock.calls[0][0];
    expect(typeof arg).toBe("function");
    expect(arg(false)).toBe(true);
    expect(arg(true)).toBe(false);
  });

  it("showPassword mostra o campo como texto", () => {
    desenhar({ showPassword: true });
    expect(screen.getByPlaceholderText("Sua senha")).toHaveAttribute(
      "type",
      "text",
    );
  });

  it("enviando desabilita campos, olho e troca de modo", () => {
    desenhar({ loginSubmitting: true });
    expect(
      screen.getByPlaceholderText("E-mail ou nome cadastrado"),
    ).toBeDisabled();
    expect(screen.getByPlaceholderText("Sua senha")).toBeDisabled();
    expect(
      screen
        .getByPlaceholderText("Sua senha")
        .parentElement.querySelector("button[type=button]"),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Não tem conta? Cadastre-se" }),
    ).toBeDisabled();
  });

  it("o erro de entrada aparece no banner e some do cadastro", () => {
    desenhar({ loginError: "Erro falso de entrada" });
    expect(screen.getByText("Erro falso de entrada")).toBeInTheDocument();
    irParaCadastro();
    expect(screen.queryByText("Erro falso de entrada")).not.toBeInTheDocument();
  });
});

describe("LoginForm rede - modo cadastro", () => {
  beforeEach(() => {
    fake.signUp.mockReset();
  });

  it("alterna e volta, com os textos de cada modo e campos de cadastro", () => {
    desenhar();
    irParaCadastro();
    expect(screen.getByText("Crie sua conta")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cadastrar" })).toBeEnabled();
    const email = screen.getByPlaceholderText("seu@email.com");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("autocomplete", "email");
    const senha = screen.getByPlaceholderText("Mínimo 6 caracteres");
    expect(senha).toHaveAttribute("autocomplete", "new-password");
    expect(senha).toHaveAttribute("minlength", "6");
    expect(screen.getByPlaceholderText("Repita a senha")).toHaveAttribute(
      "type",
      "password",
    );
    expect(screen.getByText("(mín. 6 caracteres)")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Já tem conta? Entrar" }),
    );
    expect(
      screen.getByText("Acesse com seu e-mail e senha"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Entrar no Sistema" }),
    ).toBeInTheDocument();
  });

  it("validações na ordem e sem chamar o servidor", () => {
    const a = desenhar({ username: "   ", password: "" });
    irParaCadastro();
    fireEvent.submit(formDaTela(a.container));
    expect(screen.getByText("Informe o e-mail.")).toBeInTheDocument();
    a.unmount();

    const b = desenhar({ username: "a@b.test", password: "12345" });
    irParaCadastro();
    fireEvent.submit(formDaTela(b.container));
    expect(
      screen.getByText("A senha deve ter no mínimo 6 caracteres."),
    ).toBeInTheDocument();
    b.unmount();

    const c = desenhar({ username: "a@b.test", password: SENHA_FALSA });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: "diferente" },
    });
    fireEvent.submit(formDaTela(c.container));
    expect(
      screen.getByText("A confirmação de senha não confere."),
    ).toBeInTheDocument();
    expect(fake.signUp).not.toHaveBeenCalled();
    expect(c.p.handleLogin).not.toHaveBeenCalled();
  });

  it("sucesso: signUp com e-mail aparado e senha, mensagem de conta criada", async () => {
    let resolver;
    fake.signUp.mockImplementation(() => new Promise((r) => (resolver = r)));
    const { container } = desenhar({
      username: "  ana@clinica.test  ",
      password: SENHA_FALSA,
    });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: SENHA_FALSA },
    });
    fireEvent.submit(formDaTela(container));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Criando conta…" }),
      ).toBeDisabled(),
    );
    expect(fake.signUp).toHaveBeenCalledWith({
      email: "ana@clinica.test",
      password: SENHA_FALSA,
    });
    resolver({ error: null });
    await waitFor(() =>
      expect(
        screen.getByText(
          "Conta criada! Verifique seu e-mail para confirmar o cadastro.",
        ),
      ).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Cadastrar" })).toBeEnabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Já tem conta? Entrar" }),
    );
    expect(screen.queryByText(/Conta criada!/)).not.toBeInTheDocument();
  });

  it("erro do servidor mostra a mensagem; sem mensagem usa o texto padrão", async () => {
    fake.signUp.mockResolvedValueOnce({
      error: { message: "Erro falso do servidor" },
    });
    const a = desenhar({ username: "a@b.test", password: SENHA_FALSA });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: SENHA_FALSA },
    });
    fireEvent.submit(formDaTela(a.container));
    expect(
      await screen.findByText("Erro falso do servidor"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Conta criada!/)).not.toBeInTheDocument();
    a.unmount();

    fake.signUp.mockResolvedValueOnce({ error: {} });
    const b = desenhar({ username: "a@b.test", password: SENHA_FALSA });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: SENHA_FALSA },
    });
    fireEvent.submit(formDaTela(b.container));
    expect(
      await screen.findByText("Não foi possível criar a conta."),
    ).toBeInTheDocument();
  });

  it("signUp que rejeita mostra a mensagem ou o texto padrão e libera o botão", async () => {
    fake.signUp.mockRejectedValueOnce(new Error("Rede falsa fora"));
    const a = desenhar({ username: "a@b.test", password: SENHA_FALSA });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: SENHA_FALSA },
    });
    fireEvent.submit(formDaTela(a.container));
    expect(await screen.findByText("Rede falsa fora")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cadastrar" })).toBeEnabled();
    a.unmount();

    fake.signUp.mockRejectedValueOnce({});
    const b = desenhar({ username: "a@b.test", password: SENHA_FALSA });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: SENHA_FALSA },
    });
    fireEvent.submit(formDaTela(b.container));
    expect(
      await screen.findByText("Não foi possível criar a conta."),
    ).toBeInTheDocument();
  });

  it("trocar de modo limpa a confirmação e o erro de cadastro", () => {
    const { container } = desenhar({
      username: "a@b.test",
      password: SENHA_FALSA,
    });
    irParaCadastro();
    fireEvent.change(screen.getByPlaceholderText("Repita a senha"), {
      target: { value: "diferente" },
    });
    fireEvent.submit(formDaTela(container));
    expect(
      screen.getByText("A confirmação de senha não confere."),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Já tem conta? Entrar" }),
    );
    expect(
      screen.queryByText("A confirmação de senha não confere."),
    ).not.toBeInTheDocument();
    irParaCadastro();
    expect(screen.getByPlaceholderText("Repita a senha")).toHaveValue("");
  });
});
