import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConsultaHub } from "./ConsultaHub.jsx";

vi.mock("../../hooks/useTermosPendentes", () => ({
  useTermosPendentes: () => ({
    count: 2,
    resolucao: { faltantes: [] },
    loading: false,
  }),
}));

vi.mock("../../hooks/useAnamneseStatusPaciente", () => ({
  useAnamneseStatusPaciente: () => ({ pendente: false, desatualizada: true }),
}));

vi.mock("../planos/usePlanosPaciente.js", () => ({
  usePlanosPaciente: () => ({ planos: [], carregando: false }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ tem: () => true }),
}));

vi.mock("../../hooks/useChaveDeAviso.js", () => ({
  useChaveDeAviso: () => null,
}));

describe("rede · hub da consulta", () => {
  it("mostra o aviso de anamnese desatualizada e o de termos no plural", () => {
    render(
      <ConsultaHub
        paciente={{ id: "p1", nome: "Ana", statusPlanoCodigo: "sem_plano" }}
        onSelectModule={vi.fn()}
        getPatientInitials={() => "AN"}
      />,
    );
    expect(
      screen.getByLabelText(
        "Anamnese desatualizada — revisar antes de continuar",
      ),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("2 termos pendentes de assinatura"),
    ).toBeTruthy();
  });
});
