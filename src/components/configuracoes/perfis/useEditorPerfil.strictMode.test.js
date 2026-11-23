import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { useEditorPerfil } from "./useEditorPerfil";

vi.mock("../../../contexts/useToast.js", () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));
vi.mock("../../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
vi.mock("../../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));

const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    modulo: "Agenda",
    nome: "Ver agenda",
  },
  { permissaoId: 2, codigo: "AGENDA_CRIAR", modulo: "Agenda", nome: "Criar" },
];
const perfis = [{ id: 10, nome: "Recepção", organizacaoSaudeDonaId: 5 }];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("editor de perfil sob React.StrictMode", () => {
  it("abre perfil existente: carrega as funções e desliga o carregando", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => [1, 2] })),
    );
    const { result } = renderHook(
      () =>
        useEditorPerfil({
          perfisAcesso: perfis,
          permissoes: catalogo,
          usuarios: [],
          fetchHeaders: async () => ({}),
          canEdit: true,
          perfilParaAbrir: 10,
          onPerfilParaAbrirConsumido: vi.fn(),
        }),
      { wrapper: StrictMode },
    );
    await waitFor(() => expect(result.current.carregando).toBe(false));
    await waitFor(() => expect(result.current.marcadas).toBe(2));
  });
});
