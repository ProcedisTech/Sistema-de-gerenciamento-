import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ signUp: vi.fn() }));

vi.mock("../../lib/supabaseClient.js", () => ({
  supabase: { auth: { signUp: fake.signUp } },
}));

import { LoginForm } from "./LoginForm";

const SENHA_BOA = "Rosa-azul-27";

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
  fireEvent.click(screen.getByRole("button", { name: "Cadastre-se" }));
const formDaTela = (container) => container.querySelector("form");
const preencherNome = (nome = "Ana Souza") =>
  fireEvent.change(screen.getByLabelText("Nome completo"), {
    target: { value: nome },
  });

describe("LoginForm rede - modo entrar", () => {
  it("só e-mail, sem recado técnico, rótulos ligados aos campos", () => {
    desenhar();
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Servidor da API/)).not.toBeInTheDocument();
    expect(screen.queryByText(/nome completo/i)).not.toBeInTheDocument();
    const email = screen.getByLabelText("E-mail");
    expect(email).toHaveAttribute("type", "email");
    expect(email).toHaveAttribute("autocomplete", "username");
    expect(email).toHaveClass("text-[16px]");
    const senha = screen.getByLabelText("Senha");
    expect(senha).toHaveAttribute("type", "password");
    expect(senha).toHaveAttribute("autocomplete", "current-password");
  });

  it("digitar chama os setters e o submit chama handleLogin com o evento", () => {
    const { p, container } = desenhar({ username: "ana@b.test" });
    fireEvent.change(screen.getByLabelText("E-mail"), {
      target: { value: "bia@b.test" },
    });
    fireEvent.change(screen.getByLabelText("Senha"), {
      target: { value: "outra" },
    });
    expect(p.setUsername).toHaveBeenCalledWith("bia@b.test");
    expect(p.setPassword).toHaveBeenCalledWith("outra");
    fireEvent.submit(formDaTela(container));
    expect(p.handleLogin).toHaveBeenCalledTimes(1);
    expect(p.handleLogin.mock.calls[0][0].type).toBe("submit");
  });

  it("o olho tem nome acessível e pede o inverso ao pai", () => {
    const { p } = desenhar();
    fireEvent.click(screen.getByRole("button", { name: "Mostrar senha" }));
    const arg = p.setShowPassword.mock.calls[0][0];
    expect(arg(false)).toBe(true);
    expect(arg(true)).toBe(false);
  });

  it("showPassword mostra o campo como texto e o olho vira Ocultar", () => {
    desenhar({ showPassword: true });
    expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Ocultar senha" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("enviando desabilita campos, olho e Cadastre-se", () => {
    desenhar({ loginSubmitting: true });
    expect(screen.getByLabelText("E-mail")).toBeDisabled();
    expect(screen.getByLabelText("Senha")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Mostrar senha" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cadastre-se" })).toBeDisabled();
  });

  it("o erro de entrada aparece como alerta e some no cadastro", () => {
    desenhar({ loginError: "E-mail ou senha incorretos." });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "E-mail ou senha incorretos.",
    );
    irParaCadastro();
    expect(
      screen.queryByText("E-mail ou senha incorretos."),
    ).not.toBeInTheDocument();
  });
});

describe("LoginForm rede - modo cadastro", () => {
  beforeEach(() => {
    fake.signUp.mockReset();
  });

  it("pede nome, e-mail e senha e volta para entrar", () => {
    desenhar();
    irParaCadastro();
    expect(
      screen.getByRole("heading", { level: 1, name: "Crie sua conta" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nome completo")).toHaveAttribute(
      "autocomplete",
      "name",
    );
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("Senha")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
    expect(screen.getByText("Pelo menos 6 caracteres")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para entrar" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar" }),
    ).toBeInTheDocument();
  });

  it("senha de 6 caracteres que cumpre as regras é aceita", async () => {
    fake.signUp.mockResolvedValueOnce({ error: null });
    const { container } = desenhar({ username: "ana@b.test", password: "Rosa27" });
    irParaCadastro();
    preencherNome();
    fireEvent.submit(formDaTela(container));
    await waitFor(() => expect(fake.signUp).toHaveBeenCalledTimes(1));
  });

  it("validações na ordem e sem chamar o servidor", () => {
    const a = desenhar({ username: "a@b.test", password: SENHA_BOA });
    irParaCadastro();
    fireEvent.submit(formDaTela(a.container));
    expect(screen.getByText("Digite seu nome completo.")).toBeInTheDocument();
    a.unmount();

    const b = desenhar({ username: "sem-arroba", password: SENHA_BOA });
    irParaCadastro();
    preencherNome();
    fireEvent.submit(formDaTela(b.container));
    expect(screen.getByText(/^Confira o e-mail/)).toBeInTheDocument();
    b.unmount();

    for (const senha of ["curta", "123456", "anaclara2026"]) {
      const c = desenhar({ username: "anaclara@b.test", password: senha });
      irParaCadastro();
      preencherNome();
      fireEvent.submit(formDaTela(c.container));
      expect(
        screen.getByText("A senha ainda não cumpre as regras abaixo dela."),
      ).toBeInTheDocument();
      c.unmount();
    }
    expect(fake.signUp).not.toHaveBeenCalled();
  });

  it("sucesso: signUp com nome no metadado e tela Confirme seu e-mail", async () => {
    let resolver;
    fake.signUp.mockImplementation(() => new Promise((r) => (resolver = r)));
    const { container, p } = desenhar({
      username: "  ana@clinica.test  ",
      password: SENHA_BOA,
    });
    irParaCadastro();
    preencherNome("  Ana   Souza ");
    fireEvent.submit(formDaTela(container));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Criando…" })).toBeDisabled(),
    );
    expect(fake.signUp).toHaveBeenCalledWith({
      email: "ana@clinica.test",
      password: SENHA_BOA,
      options: { data: { nome_completo: "Ana Souza" } },
    });
    resolver({ error: null });
    expect(
      await screen.findByRole("heading", { name: "Confirme seu e-mail" }),
    ).toBeInTheDocument();
    expect(screen.getByText("ana@clinica.test")).toBeInTheDocument();
    expect(p.setPassword).toHaveBeenCalledWith("");
    fireEvent.click(screen.getByRole("button", { name: "Voltar para entrar" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Entrar" }),
    ).toBeInTheDocument();
  });

  it("erro do Supabase vira frase em português", async () => {
    fake.signUp.mockResolvedValueOnce({
      error: { code: "user_already_exists", message: "User already registered" },
    });
    const a = desenhar({ username: "a@b.test", password: SENHA_BOA });
    irParaCadastro();
    preencherNome();
    fireEvent.submit(formDaTela(a.container));
    expect(
      await screen.findByText(/Já existe uma conta com esse e-mail/),
    ).toBeInTheDocument();
    a.unmount();

    fake.signUp.mockResolvedValueOnce({ error: {} });
    const b = desenhar({ username: "a@b.test", password: SENHA_BOA });
    irParaCadastro();
    preencherNome();
    fireEvent.submit(formDaTela(b.container));
    expect(
      await screen.findByText(/^Não foi possível criar a conta agora/),
    ).toBeInTheDocument();
  });

  it("signUp que rejeita mostra a frase de conexão e libera o botão", async () => {
    fake.signUp.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const a = desenhar({ username: "a@b.test", password: SENHA_BOA });
    irParaCadastro();
    preencherNome();
    fireEvent.submit(formDaTela(a.container));
    expect(
      await screen.findByText(/Confira a conexão e tente de novo/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar conta" })).toBeEnabled();
  });

  it("trocar de modo limpa o erro de cadastro e a senha", () => {
    const { container, p } = desenhar({
      username: "a@b.test",
      password: SENHA_BOA,
    });
    irParaCadastro();
    fireEvent.submit(formDaTela(container));
    expect(screen.getByText("Digite seu nome completo.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para entrar" }));
    expect(
      screen.queryByText("Digite seu nome completo."),
    ).not.toBeInTheDocument();
    expect(p.setPassword).toHaveBeenCalledWith("");
  });
});
