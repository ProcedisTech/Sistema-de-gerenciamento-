import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { ProfileHero } from "./ProfileHero.jsx";

vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({
    fuso: "America/Sao_Paulo",
    pronto: true,
    recarregarFuso: () => {},
  }),
}));

function desenhar(extra) {
  return render(
    <ProfileHero
      patient={{ id: "p1", nome: "Ana Lima", cpf: "12345678901" }}
      getPatientInitials={() => "AL"}
      canStartAnamnese
      onStartAttendance={() => {}}
      onAgendar={() => {}}
      onGerarPdf={() => {}}
      {...extra}
    />,
  );
}

describe("rede · herói da ficha", () => {
  it("ativo oferece iniciar, agendar e gerar PDF", () => {
    desenhar({ isPerfilAtivo: true });
    expect(
      screen.getByRole("button", { name: "Iniciar atendimento" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Agendar" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Gerar PDF" }),
    ).toBeInTheDocument();
  });

  it("inativado desliga iniciar e agendar e guarda o aviso no título", () => {
    desenhar({ isPerfilAtivo: false });
    expect(
      screen.getByRole("button", { name: "Iniciar atendimento" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Iniciar atendimento" }),
    ).toHaveAttribute(
      "title",
      "Paciente inativado. Reative para iniciar atendimentos.",
    );
    expect(screen.getByRole("button", { name: "Agendar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Agendar" })).toHaveAttribute(
      "title",
      "Paciente inativado. Reative para agendar.",
    );
  });

  it("enquanto gera o PDF o botão diz Gerando...", () => {
    desenhar({ isPerfilAtivo: true, gerarPdfBusy: true });
    expect(
      screen.getByRole("button", { name: "Gerando..." }),
    ).toBeInTheDocument();
  });
});
