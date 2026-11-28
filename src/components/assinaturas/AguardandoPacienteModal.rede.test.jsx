import React from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AguardandoPacienteModal } from "./AguardandoPacienteModal.jsx";

vi.mock("../../config/apiEnv", () => ({
  resolveApiUrl: (path) => path,
}));

vi.mock("../../services/api", () => ({
  authHeadersForFetch: vi.fn().mockResolvedValue({}),
}));

const payload = {
  termoAssinaturaId: "termo-abc",
  telefonePaciente: "11999998888",
};

function montar(escolha) {
  render(
    <AguardandoPacienteModal
      open
      onClose={vi.fn()}
      escolha={escolha}
      sessaoExternaPayload={payload}
      onAssinaturaConcluida={vi.fn()}
      onCancelar={vi.fn()}
    />,
  );
}

describe("rede · aguardando o paciente", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("fechado não desenha o título", () => {
    render(
      <AguardandoPacienteModal
        open={false}
        onClose={vi.fn()}
        escolha={{
          metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
          canalCodigo: "WHATSAPP",
        }}
        sessaoExternaPayload={payload}
        onAssinaturaConcluida={vi.fn()}
      />,
    );
    expect(screen.queryByText("Aguardando Paciente")).toBeNull();
  });

  it("resposta que não é ok mostra a falha ao gerar a sessão", async () => {
    fetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    montar({
      metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
      canalCodigo: "WHATSAPP",
    });
    expect(await screen.findByText("Falha ao gerar sessão")).toBeTruthy();
    const chamadas = fetch.mock.calls.filter(([url]) =>
      String(url).includes("/api/v1/assinaturas/externa/gerar"),
    );
    expect(chamadas.length).toBe(1);
    expect(chamadas[0][1].method).toBe("POST");
  });

  it("no WhatsApp mostra o código de verificação", async () => {
    fetch.mockImplementation(async (url) => {
      if (String(url).includes("/status")) {
        return { ok: true, json: async () => ({ status: "PENDENTE" }) };
      }
      return {
        ok: true,
        json: async () => ({
          sessaoId: "sess-1",
          urlPublica: "https://procedi.app/assinar/sess-1",
          otpCode: "4821",
        }),
      };
    });
    montar({
      metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
      canalCodigo: "WHATSAPP",
    });
    expect(await screen.findByText("Link gerado com sucesso!")).toBeTruthy();
    expect(screen.getByText(/Código de verificação:/)).toBeTruthy();
    expect(screen.getByText("4821")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Enviar via WhatsApp/i }),
    ).toBeTruthy();
  });
});
