import React, { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentosAssinadosTab } from "./DocumentosAssinadosTab.jsx";
import { buildPacienteCtx } from "../../../utils/pacienteCtx";

const estado = vi.hoisted(() => ({
  orgId: "11111111-1111-1111-1111-111111111111",
  aviso: null,
}));

vi.mock("../../../services/api", () => ({
  getFreshToken: vi.fn(async () => "token-falso"),
}));

vi.mock("../../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: estado.orgId, fusoHorario: "America/Sao_Paulo" }),
}));

vi.mock("../../../contexts/useAviso.js", () => ({
  useAviso: (prefixo, callback, opcoes) => {
    estado.aviso = { prefixo, callback, opcoes };
  },
}));

vi.mock("../../../utils/pdfGenerator", () => ({
  generateTermoPdf: vi.fn(async () => {}),
}));

vi.mock("../../termos/TermoIntegridadeSelo.jsx", () => ({
  TermoIntegridadeSelo: () => <span>selo</span>,
}));

const { generateTermoPdf } = await import("../../../utils/pdfGenerator");

function documento(extra) {
  return {
    id: "doc-1",
    titulo: "Termo curto",
    dataAssinatura: "2026-11-25T12:00:00Z",
    conteudoSnapshot: "<p>Texto</p>",
    ipOrigem: "10.0.0.1",
    statusCodigo: "ASSINADO",
    vigente: true,
    ...extra,
  };
}

function renderizar(props) {
  return render(
    <StrictMode>
      <DocumentosAssinadosTab
        pacienteId="pac-1"
        paciente={{ nomeCompleto: "Ana", cpf: "1" }}
        clinicaInfo={{ nome: "Clinica Sol" }}
        perfilInfo={{ nome: "Dra Lua" }}
        {...props}
      />
    </StrictMode>,
  );
}

describe("DocumentosAssinadosTab", () => {
  beforeEach(() => {
    estado.orgId = "11111111-1111-1111-1111-111111111111";
    estado.aviso = null;
    generateTermoPdf.mockClear();
    vi.stubGlobal("fetch", vi.fn());
  });

  it("sem organização o giro continua e a busca não sai", async () => {
    estado.orgId = null;
    const { container } = renderizar();
    await waitFor(() => {
      expect(container.querySelector(".animate-spin")).toBeTruthy();
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("mostra a falha e, vazio, as duas frases", async () => {
    fetch.mockResolvedValue({ ok: false, json: async () => ({}) });
    renderizar();
    expect(
      await screen.findByText("Falha ao carregar documentos assinados."),
    ).toBeInTheDocument();

    fetch.mockResolvedValue({ ok: true, json: async () => [] });
    renderizar();
    expect(
      await screen.findByText("Nenhum documento assinado encontrado"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Quando o paciente assinar termos, eles aparecerão aqui.",
      ),
    ).toBeInTheDocument();
  });

  it("pede a lista com Bearer e organização, expande e baixa com o contexto do paciente", async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => [documento()] });
    renderizar();
    await screen.findByText("Termo curto");
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    const chamada = fetch.mock.calls.find((item) =>
      String(item[0]).includes("documentos-assinados"),
    );
    expect(chamada[1].headers.Authorization).toBe("Bearer token-falso");
    expect(chamada[1].headers["X-Org-Id"]).toBe(
      "11111111-1111-1111-1111-111111111111",
    );

    await userEvent.click(screen.getByText("Termo curto"));
    expect(
      await screen.findByText("Conteúdo do Documento"),
    ).toBeInTheDocument();
    expect(screen.getByText("Dados da Assinatura")).toBeInTheDocument();

    await userEvent.click(screen.getByText("Baixar PDF"));
    await waitFor(() => expect(generateTermoPdf).toHaveBeenCalled());
    expect(generateTermoPdf.mock.calls[0][0].pacienteCtx).toEqual(
      buildPacienteCtx({ nomeCompleto: "Ana", cpf: "1" }),
    );
  });

  it("recusa sem miniatura e avisa quando não há fotografia do conteúdo", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [
        documento({
          statusCodigo: "RECUSADO",
          assinaturaBase64: "data:a",
          selfieUrl: "http://foto",
          conteudoSnapshot: "",
        }),
      ],
    });
    const { container } = renderizar();
    expect(
      await screen.findByText("RECUSADO PELO PACIENTE"),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
    await userEvent.click(screen.getByText("Baixar PDF"));
    expect(
      await screen.findByText(
        "O conteúdo deste documento não está disponível para download.",
      ),
    ).toBeInTheDocument();
  });

  it("descarta a resposta antiga e a rebusca do aviso não liga o giro", async () => {
    const pendentes = [];
    fetch.mockImplementation(
      () =>
        new Promise((resolver) => {
          pendentes.push(resolver);
        }),
    );
    const tela = renderizar();
    await waitFor(() => expect(pendentes.length).toBeGreaterThan(0));
    const antiga = pendentes.at(-1);
    fetch.mockResolvedValue({
      ok: true,
      json: async () => [documento({ titulo: "Novo" })],
    });
    await estado.aviso.callback();
    expect(await screen.findByText("Novo")).toBeInTheDocument();
    await act(async () => {
      antiga({ ok: true, json: async () => [documento({ titulo: "Velho" })] });
    });
    expect(screen.queryByText("Velho")).toBeNull();
    expect(screen.getByText("Novo")).toBeInTheDocument();
    expect(tela.container.querySelector(".animate-spin")).toBeNull();
    expect(estado.aviso.opcoes.debounceMs).toBe(400);
  });
});
