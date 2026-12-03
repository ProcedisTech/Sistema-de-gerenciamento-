/** Rede caixa-preta: botão Fechar, casca do diálogo e limpeza entre sessões. */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AguardandoPacienteModal } from "./AguardandoPacienteModal.jsx";

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (path) => path }));
vi.mock("../../services/api", () => ({
  authHeadersForFetch: vi.fn().mockResolvedValue({}),
}));

const escolha = {
  metodoCodigo: "DISPOSITIVO_PROPRIO_LOCAL",
  canalCodigo: null,
};
const elemento = (extra = {}) => (
  <AguardandoPacienteModal
    open
    escolha={escolha}
    sessaoExternaPayload={{ termoAssinaturaId: "t1", telefonePaciente: "" }}
    {...extra}
  />
);
const ok = (corpo) => ({ ok: true, json: async () => corpo });
const assentar = () => act(() => new Promise((r) => setTimeout(r, 0)));

describe("rede · aguardando o paciente: fechar e limpeza", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("a raiz é o próprio diálogo; sem sessão mostra só o carregando", () => {
    const { container } = render(elemento());
    expect(container.children.length).toBe(1);
    expect(container.firstChild).toBe(screen.getByRole("dialog"));
    expect(screen.getByText("Gerando sessão segura...")).toBeTruthy();
    expect(screen.queryByText("Aguardando Paciente")).toBeNull();
  });

  it("fechado não deixa nada no DOM", () => {
    const { container } = render(elemento({ open: false }));
    expect(container.innerHTML).toBe("");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("X com onCancelar: chama só onClose", async () => {
    const onClose = vi.fn();
    const onCancelar = vi.fn().mockResolvedValue();
    render(elemento({ onClose, onCancelar }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCancelar).not.toHaveBeenCalled();
  });

  it("X sem onCancelar: chama onClose", async () => {
    const onClose = vi.fn();
    render(elemento({ onClose }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("falha de rede mostra a mensagem do erro e encerra o carregando", async () => {
    fetch.mockRejectedValue(new Error("rede caiu"));
    render(elemento());
    await assentar();
    expect(screen.getByText("rede caiu")).toBeTruthy();
    expect(screen.queryByText("Gerando sessão segura...")).toBeNull();
  });

  it("sem termo depois de uma sessão: some a sessão e o erro", async () => {
    fetch.mockImplementation(async (url) =>
      String(url).includes("/status")
        ? ok({ status: "EXPIRADO" })
        : ok({ sessaoId: "s1" }),
    );
    const { rerender } = render(elemento());
    await assentar();
    await assentar();
    expect(screen.getByText("Sessão expirada")).toBeTruthy();
    expect(screen.getByText("Aguardando Paciente")).toBeTruthy();
    rerender(elemento({ sessaoExternaPayload: {} }));
    expect(screen.queryByText("Sessão expirada")).toBeNull();
    expect(screen.queryByText("Aguardando Paciente")).toBeNull();
  });

  it("concluída e depois sem termo: sai o aviso de conclusão", async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).includes("/status")) return ok({ status: "CONCLUIDO" });
      if (String(url).includes("/termos/")) return ok({});
      return ok({ sessaoId: "s2" });
    });
    const { rerender } = render(elemento());
    await assentar();
    await assentar();
    expect(screen.getByText("Assinatura concluída")).toBeTruthy();
    rerender(elemento({ sessaoExternaPayload: {} }));
    expect(screen.queryByText("Assinatura concluída")).toBeNull();
  });

  it("resposta que chega depois de desmontar não consulta o status", async () => {
    let entregar;
    fetch.mockReturnValue(new Promise((r) => (entregar = r)));
    const { unmount } = render(elemento());
    await assentar();
    unmount();
    entregar(ok({ sessaoId: "s3" }));
    await assentar();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
