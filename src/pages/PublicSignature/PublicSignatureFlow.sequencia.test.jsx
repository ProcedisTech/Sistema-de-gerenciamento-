import React, { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicSignatureFlow } from "./PublicSignatureFlow.jsx";

const gerarPdf = vi.hoisted(() => vi.fn());

vi.mock("../../config/apiEnv", () => ({
  resolveApiUrl: (caminho) => caminho,
}));

vi.mock("../../utils/replaceTermVariables", () => ({
  replaceTermVariables: (conteudo) => conteudo,
}));

vi.mock("../../utils/pdfGenerator", () => ({
  generateTermoPdf: gerarPdf,
}));

function statusPendente(extra) {
  return {
    ok: true,
    json: () =>
      Promise.resolve({
        status: "PENDENTE",
        titulo: "Termo curto",
        conteudoSnapshot: "<p>Texto</p>",
        ...extra,
      }),
  };
}

describe("PublicSignatureFlow — sequência e sucesso", () => {
  beforeEach(() => {
    gerarPdf.mockReset();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("location", { pathname: "/assinar/sessao-1" });
    vi.stubGlobal("alert", vi.fn());
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage: vi.fn(),
      clearRect: vi.fn(),
    });
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/png;base64,AAAA",
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("pede o código, busca o status de novo e recusa sem corpo", async () => {
    let otpValidado = false;
    fetch.mockImplementation((url) => {
      if (String(url).includes("/validar-otp")) {
        otpValidado = true;
        return Promise.resolve({ ok: true, json: () => Promise.resolve(true) });
      }
      if (String(url).includes("/status")) {
        return Promise.resolve(
          statusPendente({ precisaOtp: true, otpValidado }),
        );
      }
      if (String(url).includes("/recusar")) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });

    render(
      <StrictMode>
        <PublicSignatureFlow />
      </StrictMode>,
    );

    const campo = await screen.findByPlaceholderText("000000");
    await userEvent.type(campo, "123456");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    await screen.findByRole("button", { name: "Recusar" });
    await userEvent.click(screen.getByRole("button", { name: "Recusar" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar recusa" }),
    );
    await screen.findByText("Assinatura recusada");

    await waitFor(() => {
      const urls = fetch.mock.calls.map((chamada) => String(chamada[0]));
      expect(urls.filter((url) => url.endsWith("/validar-otp"))).toHaveLength(
        1,
      );
      expect(urls.filter((url) => url.endsWith("/recusar"))).toHaveLength(1);
    });

    const otp = fetch.mock.calls.find((chamada) =>
      String(chamada[0]).endsWith("/validar-otp"),
    );
    expect(otp[1]).toEqual(
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ otpCode: "123456" }),
      }),
    );
    const recusa = fetch.mock.calls.find((chamada) =>
      String(chamada[0]).endsWith("/recusar"),
    );
    expect(recusa[1].body ?? null).toBeNull();
    expect(recusa[1].headers).toEqual(
      expect.objectContaining({ "X-Requested-With": "XMLHttpRequest" }),
    );

    const urls = fetch.mock.calls.map((chamada) => String(chamada[0]));
    const indiceOtp = urls.findIndex((url) => url.endsWith("/validar-otp"));
    const indiceRecusa = urls.findIndex((url) => url.endsWith("/recusar"));
    expect(
      urls.slice(0, indiceOtp).every((url) => url.endsWith("/status")),
    ).toBe(true);
    expect(urls[indiceOtp + 1].endsWith("/status")).toBe(true);
    expect(indiceRecusa).toBeGreaterThan(indiceOtp);
  });

  it("mostra Tudo Certo e avisa quando o PDF falha", async () => {
    fetch.mockImplementation((url, opcoes) => {
      if (String(url).includes("/status")) {
        return Promise.resolve(
          statusPendente({ precisaOtp: false, otpValidado: true }),
        );
      }
      if (String(url).includes("/assinar") && opcoes?.method === "POST") {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });
    gerarPdf.mockRejectedValue(new Error("pdf"));

    const { container } = render(
      <StrictMode>
        <PublicSignatureFlow />
      </StrictMode>,
    );
    await userEvent.click(await screen.findByRole("checkbox"));
    await userEvent.click(
      screen.getByRole("button", { name: "Avançar para Identificação" }),
    );
    await userEvent.click(screen.getByRole("button", { name: /Tirar Foto/ }));
    await userEvent.click(screen.getByRole("button", { name: "Avançar" }));
    fireEvent.pointerDown(container.querySelector("canvas"), {
      clientX: 4,
      clientY: 4,
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar Assinatura" }),
    );

    expect(await screen.findByText("Tudo Certo!")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Baixar PDF com Assinatura" }),
    );
    await waitFor(() => {
      expect(alert).toHaveBeenCalledWith(
        "Não foi possível gerar o PDF. Tente novamente.",
      );
    });
  });
});
