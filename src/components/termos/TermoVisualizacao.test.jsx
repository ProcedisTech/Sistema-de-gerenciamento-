import React, { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TermoVisualizacao } from "./TermoVisualizacao";

function montar(props) {
  return render(
    <StrictMode>
      <TermoVisualizacao {...props} />
    </StrictMode>,
  );
}

function faixa(rotulo) {
  return screen.getByText(
    (_, el) => el?.tagName === "P" && (el.textContent || "").includes(rotulo),
  );
}

describe("TermoVisualizacao", () => {
  it("sem título mostra o reserva e, sem dados, os colchetes da faixa", async () => {
    montar({});
    await waitFor(() => {
      expect(
        screen.getByText("Termo de Consentimento LGPD"),
      ).toBeInTheDocument();
    });
    expect(faixa("CLÍNICA:")).toBeInTheDocument();
    expect(faixa("PROFISSIONAL:")).toBeInTheDocument();
    expect(faixa("PACIENTE:")).toBeInTheDocument();
    expect(screen.getByText(/\[Nome da Clínica\]/)).toBeInTheDocument();
    expect(screen.getByText(/\[Endereço da Clínica\]/)).toBeInTheDocument();
    expect(screen.getByText(/\[Telefone da Clínica\]/)).toBeInTheDocument();
    expect(screen.getByText(/\[Nome do Profissional\]/)).toBeInTheDocument();
    expect(
      screen.getByText(/\[CPF\/CRM do Profissional\]/),
    ).toBeInTheDocument();
    expect(screen.getByText(/\[Nome do Paciente\]/)).toBeInTheDocument();
    expect(screen.getByText(/\[CPF do Paciente\]/)).toBeInTheDocument();
    expect(screen.getByText(/\[Telefone do Paciente\]/)).toBeInTheDocument();
  });

  it("na faixa, o nome curto vence o nome completo e o CPF vence o CRM", async () => {
    montar({
      pacienteCtx: {
        nome: "Ana",
        nomeCompleto: "Ana Completa",
        cpf: "1",
        telefone: "9",
      },
      profissionalCtx: { nome: "Dra Lua", cpf: "111", crm: "CRM-9" },
      clinicaCtx: { nome: "Sol", endereco: "Rua A", telefone: "11" },
    });
    await waitFor(() => {
      expect(faixa("PACIENTE:").textContent).toContain("Ana");
    });
    const paciente = faixa("PACIENTE:").textContent;
    expect(paciente).toContain("Ana");
    expect(paciente).not.toContain("Ana Completa");
    expect(faixa("PROFISSIONAL:").textContent).toContain("111");
    expect(faixa("PROFISSIONAL:").textContent).not.toContain("CRM-9");
  });

  it("sem nome curto, usa o nome completo; sem CPF, usa o CRM", async () => {
    montar({
      pacienteCtx: { nomeCompleto: "Ana Completa" },
      profissionalCtx: { nome: "Dra Lua", crm: "CRM-9" },
    });
    await waitFor(() => {
      expect(faixa("PACIENTE:").textContent).toContain("Ana Completa");
    });
    expect(faixa("PROFISSIONAL:").textContent).toContain("CRM-9");
  });

  it("sem conteúdo, os dois parágrafos de reserva aparecem pelo sentido", async () => {
    montar({});
    await waitFor(() => {
      expect(screen.getByText(/procedimento estético/)).toBeInTheDocument();
    });
    expect(
      screen.getByText(/histórico que informei é verdadeiro/),
    ).toBeInTheDocument();
  });

  it("com conteúdo, troca o token e mostra o filho na faixa de baixo", async () => {
    montar({
      titulo: "Termo curto",
      conteudo: "Oi [NOME DO PACIENTE]",
      pacienteCtx: { nome: "Ana" },
      children: <span>Assinatura do responsável</span>,
    });
    await waitFor(() => {
      expect(screen.getByText("Oi Ana")).toBeInTheDocument();
    });
    expect(screen.getByText("Termo curto")).toBeInTheDocument();
    expect(screen.getByText("Assinatura do responsável")).toBeInTheDocument();
    expect(screen.queryByText(/procedimento estético/)).not.toBeInTheDocument();
  });
});
