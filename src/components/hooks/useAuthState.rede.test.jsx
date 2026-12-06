import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  sessao: null,
  toast: { success: null, info: null, error: null },
}));

vi.mock("../../lib/supabaseClient.js", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: fake.sessao },
        error: null,
      })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: () => {} } },
      })),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(async () => ({ error: null })),
    },
  },
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => fake.toast,
}));

import { supabase } from "../../lib/supabaseClient.js";
import { LIMITE_SIGNOUT_LOCAL_MS, useAuthState } from "./useAuthState";

const SENHA_FALSA = "senha-falsa-1";

async function montar(opcoes = {}) {
  const hook = renderHook(() => useAuthState(opcoes));
  await waitFor(() => expect(hook.result.current.authReady).toBe(true));
  return hook;
}

async function preencher(
  hook,
  usuario = "  ana@clinica.test  ",
  senha = SENHA_FALSA,
) {
  act(() => {
    hook.result.current.setUsername(usuario);
    hook.result.current.setPassword(senha);
  });
}

beforeEach(() => {
  fake.sessao = null;
  fake.toast = { success: vi.fn(), info: vi.fn(), error: vi.fn() };
  vi.clearAllMocks();
  supabase.auth.getSession.mockImplementation(async () => ({
    data: { session: fake.sessao },
    error: null,
  }));
  supabase.auth.signOut.mockImplementation(async () => ({ error: null }));
  sessionStorage.clear();
  localStorage.clear();
});

describe("useAuthState rede - valores iniciais e forma", () => {
  it("expõe as chaves esperadas com os valores de partida", async () => {
    const { result } = await montar();
    const v = result.current;
    expect(Object.keys(v).sort()).toEqual(
      [
        "authReady",
        "authUser",
        "handleLogin",
        "handleLogout",
        "isLoggedIn",
        "loginError",
        "loginSubmitting",
        "loginTentativas",
        "loginBloqueadoAte",
        "password",
        "setIsLoggedIn",
        "setLoginError",
        "setPassword",
        "setShowPassword",
        "setUsername",
        "showPassword",
        "username",
      ].sort(),
    );
    expect(v.isLoggedIn).toBe(false);
    expect(v.authUser).toBeNull();
    expect(v.loginSubmitting).toBe(false);
    expect(v.loginError).toBe("");
    expect(v.username).toBe("");
    expect(v.password).toBe("");
    expect(v.showPassword).toBe(false);
    expect(LIMITE_SIGNOUT_LOCAL_MS).toBe(3000);
  });

  it("sessão já existente liga o login e guarda só id e e-mail", async () => {
    fake.sessao = {
      access_token: "token-falso",
      user: { id: "u9", email: "u9@clinica.test", x: 1 },
    };
    const { result } = await montar();
    await waitFor(() => expect(result.current.isLoggedIn).toBe(true));
    expect(result.current.authUser).toEqual({
      id: "u9",
      email: "u9@clinica.test",
    });
  });

  it("setters expostos mudam o estado", async () => {
    const { result } = await montar();
    act(() => {
      result.current.setShowPassword(true);
      result.current.setLoginError("erro falso");
      result.current.setIsLoggedIn(true);
    });
    expect(result.current.showPassword).toBe(true);
    expect(result.current.loginError).toBe("erro falso");
    expect(result.current.isLoggedIn).toBe(true);
  });
});

describe("useAuthState rede - handleLogin", () => {
  it("sucesso: pedido com e-mail aparado, toast, retorno true, estado e senha limpa", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u1", email: "ana@clinica.test", extra: "x" } },
      error: null,
    });
    const hook = await montar();
    await preencher(hook);
    act(() => hook.result.current.setLoginError("erro velho"));
    const preventDefault = vi.fn();
    let retorno;
    await act(async () => {
      retorno = await hook.result.current.handleLogin({ preventDefault });
    });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "ana@clinica.test",
      password: SENHA_FALSA,
    });
    expect(retorno).toBe(true);
    expect(fake.toast.success).toHaveBeenCalledWith(
      "Login realizado com sucesso.",
    );
    expect(hook.result.current.isLoggedIn).toBe(true);
    expect(hook.result.current.authUser).toEqual({
      id: "u1",
      email: "ana@clinica.test",
    });
    expect(hook.result.current.password).toBe("");
    expect(hook.result.current.username).toBe("  ana@clinica.test  ");
    expect(hook.result.current.loginError).toBe("");
    expect(hook.result.current.loginSubmitting).toBe(false);
  });

  it("sem evento também funciona", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: { id: "u1", email: "a@b.test" } },
      error: null,
    });
    const hook = await montar();
    await preencher(hook, "a@b.test");
    let retorno;
    await act(async () => {
      retorno = await hook.result.current.handleLogin();
    });
    expect(retorno).toBe(true);
    expect(hook.result.current.isLoggedIn).toBe(true);
  });

  it("resposta sem usuário: retorna true, avisa, mas não liga o login", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: null,
    });
    const hook = await montar();
    await preencher(hook);
    let retorno;
    await act(async () => {
      retorno = await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(retorno).toBe(true);
    expect(hook.result.current.isLoggedIn).toBe(false);
    expect(hook.result.current.authUser).toBeNull();
    expect(hook.result.current.password).toBe("");
    expect(fake.toast.success).toHaveBeenCalledWith(
      "Login realizado com sucesso.",
    );
  });

  it("erro de credencial: frase única em português, retorna false, limpa a senha, conta a tentativa, sem toast", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials", status: 400 },
    });
    const hook = await montar();
    await preencher(hook);
    let retorno;
    await act(async () => {
      retorno = await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(retorno).toBe(false);
    expect(hook.result.current.loginError).toBe(
      "E-mail ou senha incorretos. Confira e tente de novo.",
    );
    expect(hook.result.current.password).toBe("");
    expect(hook.result.current.loginTentativas).toBe(1);
    expect(hook.result.current.isLoggedIn).toBe(false);
    expect(hook.result.current.loginSubmitting).toBe(false);
    expect(fake.toast.success).not.toHaveBeenCalled();
  });

  it("erro sem mensagem usa a frase padrão", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: {},
    });
    const hook = await montar();
    await preencher(hook);
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(hook.result.current.loginError).toBe(
      "E-mail ou senha incorretos. Confira e tente de novo.",
    );
  });

  it("rejeição: frase de conexão em português; libera o envio", async () => {
    supabase.auth.signInWithPassword.mockRejectedValueOnce(
      new Error("Rede falsa fora"),
    );
    const hook = await montar();
    await preencher(hook);
    let retorno;
    await act(async () => {
      retorno = await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(retorno).toBe(false);
    expect(hook.result.current.loginError).toBe(
      "Não conseguimos entrar agora. Confira a conexão e tente de novo.",
    );
    expect(hook.result.current.loginSubmitting).toBe(false);
    supabase.auth.signInWithPassword.mockRejectedValueOnce({});
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(hook.result.current.loginError).toBe(
      "Não conseguimos entrar agora. Confira a conexão e tente de novo.",
    );
  });

  it("liga loginSubmitting enquanto espera e limpa o erro antigo ao começar", async () => {
    let resolver;
    supabase.auth.signInWithPassword.mockImplementation(
      () => new Promise((r) => (resolver = r)),
    );
    const hook = await montar();
    await preencher(hook);
    act(() => hook.result.current.setLoginError("erro velho"));
    let envio;
    act(() => {
      envio = hook.result.current.handleLogin({ preventDefault() {} });
    });
    await waitFor(() => expect(hook.result.current.loginSubmitting).toBe(true));
    expect(hook.result.current.loginError).toBe("");
    resolver({ data: { user: null }, error: { message: "x" } });
    await act(async () => {
      await envio;
    });
    expect(hook.result.current.loginSubmitting).toBe(false);
  });
});

describe("useAuthState rede - validação e tentativas", () => {
  it("sem e-mail válido ou sem senha não chama o servidor", async () => {
    const hook = await montar();
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(hook.result.current.loginError).toBe("Digite seu e-mail.");
    await preencher(hook, "ana sem arroba");
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(hook.result.current.loginError).toMatch(/^Confira o e-mail/);
    await preencher(hook, "ana@clinica.test", "");
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(hook.result.current.loginError).toBe("Digite sua senha.");
    expect(supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("e-mail não confirmado tem frase própria e não conta tentativa", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { code: "email_not_confirmed", message: "Email not confirmed" },
    });
    const hook = await montar();
    await preencher(hook);
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(hook.result.current.loginError).toMatch(/^Confirme seu e-mail/);
    expect(hook.result.current.loginTentativas).toBe(0);
  });

  it("na 5ª senha errada espera 30 s sem chamar o servidor", async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: { message: "Invalid login credentials", status: 400 },
    });
    const hook = await montar();
    for (let i = 0; i < 5; i += 1) {
      await preencher(hook);
      await act(async () => {
        await hook.result.current.handleLogin({ preventDefault() {} });
      });
    }
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(5);
    expect(hook.result.current.loginTentativas).toBe(5);
    expect(hook.result.current.loginBloqueadoAte).toBeGreaterThan(Date.now() + 25000);
    expect(hook.result.current.loginError).toMatch(/^Muitas tentativas/);
    await preencher(hook);
    await act(async () => {
      await hook.result.current.handleLogin({ preventDefault() {} });
    });
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledTimes(5);
  });
});

describe("useAuthState rede - handleLogout e visibilidade", () => {
  async function logado() {
    fake.sessao = {
      access_token: "token-falso",
      user: { id: "u1", email: "u1@clinica.test" },
    };
    const hook = await montar();
    await waitFor(() => expect(hook.result.current.isLoggedIn).toBe(true));
    return hook;
  }

  it("global: signOut com scope global, toast de sessão encerrada e estado limpo", async () => {
    const hook = await logado();
    await act(async () => {
      await hook.result.current.handleLogout();
    });
    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "global" });
    expect(fake.toast.info).toHaveBeenCalledWith("Sessão encerrada.");
    expect(hook.result.current.isLoggedIn).toBe(false);
    expect(hook.result.current.authUser).toBeNull();
    expect(hook.result.current.loginError).toBe("");
  });

  it("deslogado: sair não faz nada", async () => {
    const hook = await montar();
    await act(async () => {
      await hook.result.current.handleLogout();
    });
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(fake.toast.info).not.toHaveBeenCalled();
  });

  it("local: signOut com scope local e limpa chaves de sessão, prefixo de aniversário e fotos", async () => {
    sessionStorage.setItem("activeView", "agenda");
    sessionStorage.setItem("procedi_config_tab", "x");
    sessionStorage.setItem("procedi_bday_modal_2026", "1");
    sessionStorage.setItem("procedi_consulta_fila_u1_1", "fila");
    sessionStorage.setItem("outra_chave", "fica");
    localStorage.setItem("procedi_paciente_foto_1", "f");
    localStorage.setItem("outra_local", "fica");
    const hook = await logado();
    await act(async () => {
      await hook.result.current.handleLogout({ scope: "local" });
    });
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(sessionStorage.getItem("activeView")).toBeNull();
    expect(sessionStorage.getItem("procedi_config_tab")).toBeNull();
    expect(sessionStorage.getItem("procedi_bday_modal_2026")).toBeNull();
    expect(sessionStorage.getItem("procedi_consulta_fila_u1_1")).toBe("fila");
    expect(sessionStorage.getItem("outra_chave")).toBe("fica");
    expect(localStorage.getItem("procedi_paciente_foto_1")).toBeNull();
    expect(localStorage.getItem("outra_local")).toBe("fica");
  });

  it("voltar a aba visível consulta a sessão sem derrubar nada", async () => {
    const hook = await montar();
    supabase.auth.getSession.mockClear();
    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(supabase.auth.getSession).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, "visibilityState", {
      value: "hidden",
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(supabase.auth.getSession).toHaveBeenCalledTimes(1);
    expect(hook.result.current.isLoggedIn).toBe(false);
    Object.defineProperty(document, "visibilityState", {
      value: "visible",
      configurable: true,
    });
  });
});
