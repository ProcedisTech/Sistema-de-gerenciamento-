import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import {
  limparAmbienteSnapshot,
  prepararAmbienteSnapshot,
  assentar,
} from "../../test/snapshotConsulta.jsx";
import {
  termosApi,
  termoAssinaturaApi,
  organizacaoApi,
} from "../../services/api.js";
import { Step3Termos } from "./Step4LGPD.jsx";

vi.mock("../../services/api.js", async (importOriginal) => {
  const { apiVazia } = await import("../../test/snapshotConsulta.jsx");
  return apiVazia(await importOriginal());
});
vi.mock("../../contexts/OrgContext", async (importOriginal) => {
  const { orgComTodasPermissoes } =
    await import("../../test/snapshotConsulta.jsx");
  const { PERMISSOES } = await import("../../constants/permissoes.js");
  return orgComTodasPermissoes(
    await importOriginal(),
    Object.values(PERMISSOES),
  );
});

const noop = () => {};
const termo1 = {
  id: "t1",
  titulo: "Termo Um",
  conteudo: "Texto um.",
  ativo: true,
};
const termo2 = {
  id: "t2",
  titulo: "Termo Dois",
  conteudo: "Texto dois.",
  ativo: true,
};

function Harness() {
  const [assinados, setAssinados] = useState([]);
  const [pendentes, setPendentes] = useState(["t1", "t2"]);
  return (
    <Step3Termos
      setTermoLido={noop}
      termoAssinaturaDataUrl=""
      setTermoAssinaturaDataUrl={noop}
      setTermoAssinado={noop}
      profissionalAssinaturaDataUrl="data:image/png;base64,PROF"
      setProfissionalAssinaturaDataUrl={noop}
      setStep4Errors={noop}
      termosAssinados={assinados}
      setTermosAssinados={setAssinados}
      termosPendentesIds={pendentes}
      setTermosPendentesIds={setPendentes}
      termoTitulo=""
      termoConteudo=""
      onTermoChange={noop}
      onAssinaturaSalva={noop}
      pacienteId="pac-1"
      procedimentoFeitoId={null}
      roleUserId="ru-1"
      pacienteCtx={{ nome: "Ana", cpf: "1", telefone: "1" }}
      clinicaCtx={{ nome: "Clinica", cnpj: "1", endereco: "R", telefone: "1" }}
      profissionalCtx={{ nome: "Dra", cpf: "1", telefone: "1" }}
      onConcluir={noop}
      catalogoIds={[]}
      exigirFilaVinculo={false}
      atendimentoId="at-1"
      termosDaConsulta={[]}
    />
  );
}

describe("Step3Termos — recusa e próximo termo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prepararAmbienteSnapshot();
    termosApi.list.mockResolvedValue([termo1, termo2]);
    termosApi.resolver.mockResolvedValue(null);
    organizacaoApi.getMinhas.mockResolvedValue([]);
    termoAssinaturaApi.listarPorPaciente.mockResolvedValue([]);
    termoAssinaturaApi.criar.mockResolvedValue({
      id: "ass-1",
      termoId: "t1",
      statusCodigo: "RECUSADO",
      recusadoEm: "2026-10-06T13:00:00.000Z",
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    limparAmbienteSnapshot();
  });

  it("recusa pede confirmação, cancela sem gravar e confirmar grava a recusa", async () => {
    render(<Harness />);
    fireEvent.click(
      await screen
        .findAllByRole("button", { name: "Ler e Assinar" })
        .then((botoes) => botoes[0]),
    );
    await assentar();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Confirmar recusa" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/se recusa a assinar o documento/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(
      screen.queryByRole("heading", { name: "Confirmar recusa" }),
    ).not.toBeInTheDocument();
    expect(termoAssinaturaApi.criar).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Recusar a assinar" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Sim, registrar recusa" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).toBeInTheDocument();
    expect(termoAssinaturaApi.criar).toHaveBeenCalled();
    const corpo = termoAssinaturaApi.criar.mock.calls.at(-1)[0];
    expect(corpo.statusCodigo).toBe("RECUSADO");
    expect(corpo.assinaturaPaciente).toBeNull();
  });

  it("depois da recusa, o diálogo oferece o próximo termo e pode ser adiado", async () => {
    render(<Harness />);
    fireEvent.click(
      await screen
        .findAllByRole("button", { name: "Ler e Assinar" })
        .then((botoes) => botoes[0]),
    );
    await assentar();
    fireEvent.click(
      await screen.findByRole("button", { name: "Recusar a assinar" }),
    );
    fireEvent.click(
      await screen.findByRole("button", { name: "Sim, registrar recusa" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Deixar para depois" }));
    expect(
      screen.queryByRole("heading", { name: "Termo salvo com sucesso!" }),
    ).not.toBeInTheDocument();
  });
});
