import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.hoisted(() => ({ token: "tok-novo" }));

vi.mock("../lib/supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: {
          session: { access_token: estado.token, refresh_token: "refresh" },
        },
        error: null,
      })),
      refreshSession: vi.fn(),
    },
  },
}));

import { confirmacaoPublicaApi, pacientesApi, setOrgId } from "./api";

const ORG = "11111111-2222-3333-4444-555555555555";

function resposta(status, body = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    statusText: "",
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

describe("api.js pedidos reescritos", () => {
  beforeEach(() => {
    estado.token = "tok-novo";
    setOrgId(ORG);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => resposta(200, { content: [], totalElements: 0 })),
    );
  });

  it("lista com semAgendamentoFuturo manda esse filtro na query", async () => {
    await pacientesApi.list({ semAgendamentoFuturo: true });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    const pedido = new URL(url, "http://localhost");
    expect(pedido.pathname).toBe("/api/v1/pacientes");
    expect(pedido.searchParams.get("semAgendamentoFuturo")).toBe("true");
    expect(init.method ?? "GET").toBe("GET");
    expect(init.headers["X-Org-Id"]).toBe(ORG);
    expect(init.headers.Authorization).toBe("Bearer tok-novo");
  });

  it("resposta pública sai em POST com os dois cabeçalhos, sem corpo", async () => {
    await confirmacaoPublicaApi.responder("tok-publico", "confirmado");
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    const pedido = new URL(url, "http://localhost");
    expect(pedido.pathname).toBe("/c/tok-publico/responder");
    expect(pedido.searchParams.get("resposta")).toBe("confirmado");
    expect(init.method).toBe("POST");
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(init.headers["X-Requested-With"]).toBe("XMLHttpRequest");
    expect(init.body ?? null).toBeNull();
    expect(init.credentials).toBe("omit");
  });
});
