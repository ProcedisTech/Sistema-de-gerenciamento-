import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, useNavigate } from "react-router";
import { flushSync } from "react-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";

const papel = vi.hoisted(() => ({ atual: {} }));
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => papel.atual }));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => papel.atual }));
vi.mock("../../hooks/useAlertasClinicos", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    isLoading: false,
  }),
}));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    isLoading: false,
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
  }),
}));
vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({ orgId: "org-1" }),
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-11-07",
    agoraMs: 0,
  }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));
vi.mock("../planos/PlanosTab.jsx", () => ({
  PlanosTab: () => <div data-testid="planos-tab-mock" />,
}));
vi.mock("./documentos/DocumentosAssinadosTab.jsx", () => ({
  DocumentosAssinadosTab: (props) => (
    <div
      data-testid="documentos-tab-mock"
      data-ativa={String(props.ativa)}
      data-paciente={String(props.pacienteId)}
    />
  ),
}));

import { PatientProfileView } from "./PatientProfileView.jsx";
import { useRotaAtual } from "../../rotas/useRotaAtual.js";
import { caminhos } from "../../rotas/caminhos.js";

const PACIENTE = { id: "p1", nome: "Ana Souza", cpf: "" };
const ROTULOS = [
  "Planos de Tratamento & Evolução Fotográfica",
  "Procedimentos e Atendimentos Sem Plano",
  "Prontuário Eletrônico",
  "Anamnese",
  "Documentos Assinados",
];

function Perfil() {
  const rota = useRotaAtual();
  const navigate = useNavigate();
  const [paciente, setPaciente] = useState(PACIENTE);
  return (
    <>
      <button
        type="button"
        onClick={() => setPaciente({ id: "p2", nome: "Bia Costa", cpf: "" })}
      >
        trocar paciente do teste
      </button>
      <PatientProfileView
        selectedPatient={paciente}
        patientDetailTab={rota.patientDetailTab ?? "planos"}
        rota={rota}
        irPara={navigate}
        voltarParaLista={() => navigate(caminhos.pacientes())}
        getPatientInitials={() => "AS"}
        roleUserId="11111111-1111-1111-1111-111111111111"
      />
    </>
  );
}

function montar() {
  const roteador = createMemoryRouter(
    [{ path: "/pacientes/:pacienteId/*", element: <Perfil /> }],
    { initialEntries: ["/pacientes/p1"] },
  );
  render(<RouterProvider router={roteador} flushSync={flushSync} />);
}

describe("faixa de abas e aba Documentos montada", () => {
  beforeEach(() => {
    papel.atual = {
      canSeeOrcamentos: true,
      canSeeProntuario: true,
      canStartAnamnese: true,
      canSeeRespostasAnamnese: true,
      canSeeDocumentos: true,
    };
  });

  it("a faixa quebra linha, sem rolagem, e as 5 abas ficam no DOM", () => {
    montar();
    const botoes = ROTULOS.map((nome) =>
      screen.getByRole("button", { name: nome }),
    );
    const faixa = botoes[0].parentElement;
    expect(faixa.className).not.toContain("overflow-x-auto");
    expect(faixa.className).not.toContain("no-scrollbar");
    expect(faixa.className).toContain("flex-wrap");
    expect(faixa.className).not.toContain("flex-nowrap");
    expect(botoes[0]).toHaveTextContent("Planos & Evolução");
    expect(botoes[1]).toHaveTextContent("Atendimentos Sem Plano");
    expect(botoes[2]).toHaveTextContent("Prontuário");
    expect(botoes[3]).toHaveTextContent("Anamnese");
    expect(botoes[4]).toHaveTextContent("Documentos");
    expect(botoes).toHaveLength(5);
  });

  it("sair de Documentos esconde a aba sem desmontar; outro paciente desmonta", () => {
    montar();
    expect(screen.getByTestId("planos-tab-mock")).toBeInTheDocument();
    expect(screen.queryByTestId("documentos-tab-mock")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Documentos Assinados" }),
    );
    const aberto = screen.getByTestId("documentos-tab-mock");
    expect(aberto).toHaveAttribute("data-ativa", "true");
    expect(aberto).toHaveAttribute("data-paciente", "p1");
    expect(aberto.parentElement.hidden).toBe(false);
    expect(screen.queryByTestId("planos-tab-mock")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Prontuário Eletrônico" }),
    );
    const escondido = screen.getByTestId("documentos-tab-mock");
    expect(escondido).toHaveAttribute("data-ativa", "false");
    expect(escondido.parentElement.hidden).toBe(true);
    expect(screen.queryByTestId("planos-tab-mock")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Documentos Assinados" }),
    );
    const deVolta = screen.getByTestId("documentos-tab-mock");
    expect(deVolta).toHaveAttribute("data-ativa", "true");
    expect(deVolta.parentElement.hidden).toBe(false);

    fireEvent.click(
      screen.getByRole("button", { name: "Prontuário Eletrônico" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "trocar paciente do teste" }),
    );
    expect(screen.queryByTestId("documentos-tab-mock")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Documentos Assinados" }),
    );
    const outro = screen.getByTestId("documentos-tab-mock");
    expect(outro).toHaveAttribute("data-paciente", "p2");
    expect(outro).toHaveAttribute("data-ativa", "true");
    expect(outro.parentElement.hidden).toBe(false);
  });
});
