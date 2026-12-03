import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { PublicSignatureFlow } from "./PublicSignatureFlow.jsx";
import {
  extrairSessaoUuid,
  normalizarSessaoPublica,
  possuiTracoValido,
  traduzirErroSessaoPublica,
} from "./assinaturaPublicaHelpers.js";

const substituirSpy = vi.hoisted(() => vi.fn());
const gerarPdfSpy = vi.hoisted(() => vi.fn());

vi.mock("../../config/apiEnv", () => ({
  resolveApiUrl: (p) => p,
}));

vi.mock("../../utils/replaceTermVariables", () => ({
  replaceTermVariables: (conteudo, vars) => {
    substituirSpy(conteudo, vars);
    return String(conteudo || "");
  },
}));

vi.mock("../../utils/pdfGenerator", () => ({
  generateTermoPdf: gerarPdfSpy,
}));

const UUID_VALIDO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const JPEG_VALIDO = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const PNG_VALIDO = "data:image/png;base64,iVBORw0KGgo=";

function mockMidiaECanvas() {
  const stopTrack = vi.fn();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockResolvedValue({
        getTracks: () => [{ stop: stopTrack }],
      }),
    },
  });
  Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", {
    configurable: true,
    get: () => 640,
  });
  Object.defineProperty(HTMLVideoElement.prototype, "videoHeight", {
    configurable: true,
    get: () => 480,
  });
  Object.defineProperty(HTMLMediaElement.prototype, "readyState", {
    configurable: true,
    get: () => 4,
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    closePath: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    scale: vi.fn(),
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation((tipo) =>
    tipo === "image/jpeg" ? JPEG_VALIDO : PNG_VALIDO,
  );
  return { stopTrack };
}

describe("Card 03 — PublicSignatureFlow e helpers", () => {
  beforeEach(() => {
    substituirSpy.mockReset();
    gerarPdfSpy.mockReset();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("A-06: rejeita pathname com código/espaço (%20) e não chama fetch", async () => {
    expect(extrairSessaoUuid(`/assinar/${UUID_VALIDO}%20123456`)).toBeNull();
    expect(extrairSessaoUuid(`/assinar/${UUID_VALIDO}/`)).toBe(UUID_VALIDO);

    vi.stubGlobal("location", { pathname: `/assinar/${UUID_VALIDO}%20123456` });
    render(<PublicSignatureFlow />);

    expect(
      await screen.findByText(
        "Link de assinatura inválido. Solicite um novo link à clínica.",
      ),
    ).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("V-43: sanitiza HTML perigoso removendo script e onerror", async () => {
    vi.stubGlobal("location", { pathname: `/assinar/${UUID_VALIDO}` });
    fetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          status: "PENDENTE",
          precisaOtp: false,
          otpValidado: true,
          titulo: "Termo XSS",
          conteudoSnapshot:
            '<p>Seguro</p><img src="x" onerror="window.xss=1" /><script>window.xss2=1</script>',
        }),
    });

    const { container } = render(<PublicSignatureFlow />);
    expect(await screen.findByText("Seguro")).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    const img = container.querySelector("img");
    expect(img?.getAttribute("onerror")).toBeNull();
  });

  it("V-41: normalizarSessaoPublica preenche chaves de paciente, clínica, profissional e procedimento", async () => {
    const normalizada = normalizarSessaoPublica({
      status: "PENDENTE",
      precisaOtp: false,
      otpValidado: true,
      titulo: "TCLE Toxina",
      conteudoSnapshot: "<p>[NOME DO PROCEDIMENTO]</p>",
      clinicaNome: "Clínica Alpha",
      clinicaEndereco: "Rua A, 10",
      clinicaContato: "1133334444",
      profissionalNome: "Dra. Beatriz",
      profissionalDoc: "CRM 123",
      pacienteNome: "João",
      pacienteCpf: "12345678900",
      pacienteDataNascimento: "1990-05-06",
      pacienteContato: "11999990000",
      procedimentoNome: "Toxina Botulínica",
    });

    expect(normalizada.pacienteContato).toBe("11999990000");
    expect(normalizada.procedimentoNome).toBe("Toxina Botulínica");

    vi.stubGlobal("location", { pathname: `/assinar/${UUID_VALIDO}` });
    fetch.mockResolvedValue({ ok: true, json: () => Promise.resolve(normalizada) });

    render(<PublicSignatureFlow />);
    await screen.findByRole("checkbox");

    expect(substituirSpy).toHaveBeenCalledWith(
      "<p>[NOME DO PROCEDIMENTO]</p>",
      expect.objectContaining({
        nomeProcedimento: "Toxina Botulínica",
        pac: expect.objectContaining({
          dataNascimento: "1990-05-06",
          telefone: "11999990000",
        }),
        clinica: expect.objectContaining({
          endereco: "Rua A, 10",
          telefone: "1133334444",
        }),
        prof: expect.objectContaining({ crm: "CRM 123" }),
      }),
    );
  });

  it("V-03 / DJ-03: sem câmera bloqueia avanço e não cria selfie falsa; com câmera gera JPEG real e para tracks", async () => {
    vi.stubGlobal("location", { pathname: `/assinar/${UUID_VALIDO}` });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(new Error("Permission denied")),
      },
    });
    fetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          status: "PENDENTE",
          precisaOtp: false,
          otpValidado: true,
          titulo: "Termo",
          conteudoSnapshot: "<p>Ok</p>",
        }),
    });

    render(<PublicSignatureFlow />);
    await userEvent.click(await screen.findByRole("checkbox"));
    await userEvent.click(
      screen.getByRole("button", { name: "Avançar para Identificação" }),
    );

    expect(
      await screen.findByText(/Não foi possível acessar a câmera/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Avançar" })).toBeNull();
    expect(screen.queryByAltText("Selfie de segurança")).toBeNull();
  });

  it("V-01, V-02 e V-52: toque único não libera Confirmar; traço real envia assinaturaBase64, selfieBase64 e geolocalizacao texto sem ipify", async () => {
    vi.stubGlobal("location", { pathname: `/assinar/${UUID_VALIDO}` });
    const { stopTrack } = mockMidiaECanvas();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (ok) =>
          ok({ coords: { latitude: -23.55, longitude: -46.63 } }),
      },
    });
    fetch.mockImplementation((url, opts) => {
      if (String(url).includes("/status")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              status: "PENDENTE",
              precisaOtp: false,
              otpValidado: true,
              titulo: "Termo",
              conteudoSnapshot: "<p>Ok</p>",
            }),
        });
      }
      if (String(url).includes("/assinar") && opts?.method === "POST") {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });

    const { container } = render(<PublicSignatureFlow />);
    await userEvent.click(await screen.findByRole("checkbox"));
    await userEvent.click(
      screen.getByRole("button", { name: "Avançar para Identificação" }),
    );

    const tirar = await screen.findByRole("button", { name: /Tirar Foto/ });
    await waitFor(() => expect(tirar).toBeEnabled());
    await userEvent.click(tirar);
    expect(stopTrack).toHaveBeenCalled();
    expect(screen.getByAltText("Selfie de segurança")).toHaveAttribute(
      "src",
      JPEG_VALIDO,
    );
    await userEvent.click(screen.getByRole("button", { name: "Avançar" }));

    const canvas = container.querySelector("canvas");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 300,
      height: 150,
    });
    const confirmar = screen.getByRole("button", { name: "Confirmar Assinatura" });
    expect(confirmar).toBeDisabled();

    // Toque único não libera
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20, which: 1, buttons: 1 });
    fireEvent.mouseUp(canvas, { clientX: 20, clientY: 20, which: 1, buttons: 0 });
    expect(confirmar).toBeDisabled();

    // Traço real libera
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20, which: 1, buttons: 1 });
    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 50, which: 1, buttons: 1 });
    fireEvent.mouseUp(canvas, { clientX: 60, clientY: 50, which: 1, buttons: 0 });
    await waitFor(() => expect(confirmar).toBeEnabled());

    await userEvent.click(confirmar);
    expect(await screen.findByText("Tudo Certo!")).toBeInTheDocument();

    expect(
      fetch.mock.calls.some(([u]) => String(u).includes("ipify")),
    ).toBe(false);
    const [, opc] = fetch.mock.calls.find(([u]) =>
      String(u).includes("/assinar"),
    );
    expect(JSON.parse(opc.body)).toEqual({
      assinaturaBase64: PNG_VALIDO,
      selfieBase64: JPEG_VALIDO,
      geolocalizacao: "-23.55,-46.63",
    });
  });

  it("V-42 e V-77: traduz 404, 410, 429, CONCLUIDO, CANCELADO e erro de rede sem enum cru", () => {
    expect(traduzirErroSessaoPublica({ statusSessao: "CONCLUIDO" })).toBe(
      "Este documento já foi assinado.",
    );
    expect(traduzirErroSessaoPublica({ statusSessao: "CONCLUIDO" })).not.toContain(
      "CONCLUIDO",
    );
    expect(traduzirErroSessaoPublica({ statusSessao: "CANCELADO" })).toMatch(
      /cancelado/i,
    );
    expect(traduzirErroSessaoPublica({ statusHttp: 410 })).toMatch(/expirou/i);
    expect(traduzirErroSessaoPublica({ statusHttp: 404 })).toMatch(
      /não encontrada/i,
    );
    expect(traduzirErroSessaoPublica({ statusHttp: 429 })).toMatch(
      /Muitas tentativas/i,
    );
    expect(traduzirErroSessaoPublica({ erroRede: true })).toMatch(
      /Sem conexão/i,
    );
  });

  it("possuiTracoValido distingue toque único de traço real", () => {
    expect(
      possuiTracoValido({ toData: () => [{ points: [{ x: 10, y: 10 }] }] }),
    ).toBe(false);
    expect(
      possuiTracoValido({
        toData: () => [{ points: [{ x: 10, y: 10 }, { x: 11, y: 11 }] }],
      }),
    ).toBe(false);
    expect(
      possuiTracoValido({
        toData: () => [{ points: [{ x: 10, y: 10 }, { x: 30, y: 20 }] }],
      }),
    ).toBe(true);
  });
});
