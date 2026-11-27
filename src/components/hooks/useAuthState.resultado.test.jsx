import { StrictMode } from "react";
import { renderHook, act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  resolver: null,
}));

vi.mock("../../lib/supabaseClient.js", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: () => {} } },
      })),
      signInWithPassword: vi.fn(
        () =>
          new Promise((resolver) => {
            fake.resolver = resolver;
          }),
      ),
      signOut: vi.fn(async () => ({ error: null })),
    },
  },
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: () => {}, info: () => {}, error: () => {} }),
}));

import { useAuthState } from "./useAuthState";

describe("useAuthState envio", () => {
  it("liga o envio e limpa a senha quando o provedor aceita", async () => {
    const hook = renderHook(() => useAuthState({}), {
      wrapper: ({ children }) => <StrictMode>{children}</StrictMode>,
    });
    await waitFor(() => expect(hook.result.current.authReady).toBe(true));
    act(() => {
      hook.result.current.setUsername("ana@clinica.test");
      hook.result.current.setPassword("segredo");
    });
    let envio;
    act(() => {
      envio = hook.result.current.handleLogin({ preventDefault: () => {} });
    });
    await waitFor(() => expect(hook.result.current.loginSubmitting).toBe(true));
    fake.resolver({
      data: { user: { id: "u1", email: "ana@clinica.test" } },
      error: null,
    });
    await act(async () => {
      await envio;
    });
    expect(hook.result.current.password).toBe("");
    expect(hook.result.current.loginSubmitting).toBe(false);
  });
});
