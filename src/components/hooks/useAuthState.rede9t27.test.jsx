// Rede de caixa-preta: estado inicial, contrato de retorno, envio do login e saída com falhas.
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
  signInWithPassword: vi.fn(),
  onAuthStateChange: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn() }));

vi.mock("../../lib/supabaseClient.js", () => ({ supabase: { auth } }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => toast }));
vi.mock("../../services/api.js", () => ({
  MENSAGEM_SESSAO_EXPIRADA: "expirou",
}));

import { useAuthState } from "./useAuthState.js";

beforeEach(() => {
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.signOut.mockResolvedValue({});
  auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
  auth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const montar = async (opcoes) => {
  const h = renderHook(() => useAuthState(opcoes));
  await act(async () => {});
  return h;
};

describe("useAuthState (rede 9T-27)", () => {
  it("primeiro render: valores iniciais e chaves do retorno na ordem", () => {
    auth.getSession.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useAuthState());
    expect(Object.keys(result.current)).toEqual([
      "authReady",
      "isLoggedIn",
      "authUser",
      "loginSubmitting",
      "loginError",
      "loginTentativas",
      "loginBloqueadoAte",
      "username",
      "setUsername",
      "password",
      "setPassword",
      "showPassword",
      "setShowPassword",
      "handleLogin",
      "handleLogout",
      "setIsLoggedIn",
      "setLoginError",
    ]);
    expect(result.current).toMatchObject({
      authReady: false,
      isLoggedIn: false,
      authUser: null,
      loginSubmitting: false,
      loginError: "",
      username: "",
      password: "",
      showPassword: false,
    });
  });

  it("login: marca o envio, limpa o erro anterior e libera no fim", async () => {
    let soltar;
    auth.signInWithPassword.mockReturnValue(new Promise((r) => (soltar = r)));
    const { result } = await montar();
    act(() => {
      result.current.setUsername("ana@clinica.test");
      result.current.setPassword("senha-falsa");
      result.current.setLoginError("velho");
    });
    const evento = { preventDefault: vi.fn() };
    let envio;
    act(() => {
      envio = result.current.handleLogin(evento);
    });
    expect(evento.preventDefault).toHaveBeenCalledTimes(1);
    expect(result.current.loginSubmitting).toBe(true);
    expect(result.current.loginError).toBe("");
    await act(async () => {
      soltar({ data: {}, error: { message: "ruim" } });
      expect(await envio).toBe(false);
    });
    expect(result.current.loginSubmitting).toBe(false);
    expect(result.current.loginError).toBe(
      "E-mail ou senha incorretos. Confira e tente de novo.",
    );
  });

  it("saída global com getSession e signOut falhando ainda limpa tudo; a segunda não repete", async () => {
    const clearOrgSession = vi.fn();
    const { result } = await montar({ clearOrgSession });
    auth.getSession.mockRejectedValue(new Error("a"));
    auth.signOut.mockRejectedValue(new Error("b"));
    act(() => {
      result.current.setIsLoggedIn(true);
      result.current.setUsername("u");
      result.current.setPassword("s");
    });
    await act(() => result.current.handleLogout());
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "global" });
    expect(result.current).toMatchObject({
      isLoggedIn: false,
      authUser: null,
      username: "",
      password: "",
    });
    expect(clearOrgSession).toHaveBeenCalledTimes(1);
    await act(() => result.current.handleLogout());
    expect(clearOrgSession).toHaveBeenCalledTimes(1);
  });
});
