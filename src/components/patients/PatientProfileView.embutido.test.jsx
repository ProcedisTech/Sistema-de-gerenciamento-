import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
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
const planos = vi.hoisted(() => ({ props: null }));
vi.mock("../planos/PlanosTab.jsx", () => ({
  PlanosTab: (props) => {
    planos.props = props;
    return <div data-testid="planos-tab-mock" />;
  },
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

const PACIENTE = { id: "p1", nome: "Ana Souza", cpf: "111", ativo: true };

/** Modo embutido (painel lateral da consulta): monta SEM roteador, de propósito. */
function montar(extra = {}) {
  const props = {
    setSelectedPatientCpf: vi.fn(),
    onStartAttendance: vi.fn(),
    voltarParaLista: vi.fn(),
    irPara: vi.fn(),
    onAbaEmbutidaChange: vi.fn(),
    ...extra,
  };
  render(
    <PatientProfileView
      selectedPatient={PACIENTE}
      embutido
      abaEmbutida="planos"
      getPatientInitials={() => "AS"}
      roleUserId="11111111-1111-1111-1111-111111111111"
      rota={{ pacienteId: "p1", planejamentoId: "pl-9" }}
      {...props}
    />,
  );
  return props;
}

describe("PatientProfileView embutido no painel da consulta", () => {
  beforeEach(() => {
    planos.props = null;
    papel.atual = {
      canSeeOrcamentos: true,
      canSeeProntuario: true,
      canStartAnamnese: true,
      canSeeRespostasAnamnese: true,
      canSeeDocumentos: true,
      canInativarPacientes: true,
      canEditPacientes: true,
    };
  });

  it("sem breadcrumb, sem Iniciar atendimento e sem Inativar", () => {
    montar();
    expect(screen.queryByLabelText("Navegação do perfil")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Iniciar atendimento")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /inativar/i })).not.toBeInTheDocument();
  });

  it("R1: trocar de aba não navega nem troca o paciente", () => {
    const p = montar();
    fireEvent.click(screen.getByRole("button", { name: "Prontuário Eletrônico" }));
    expect(p.onAbaEmbutidaChange).toHaveBeenCalledWith("prontuario");
    expect(p.irPara).not.toHaveBeenCalled();
    expect(p.setSelectedPatientCpf).not.toHaveBeenCalled();
  });

  it("R2: Planos sem iniciar atendimento e sem plano da rota", () => {
    montar();
    expect(planos.props.onStartAttendance).toBeUndefined();
    expect(planos.props.onAbrirPlano).toBeUndefined();
    expect(planos.props.planejamentoIdAlvo).toBeNull();
    expect(planos.props.gravacaoBloqueada).toBe(false);
  });

  it("R3: com o planejamento aberto na consulta, Planos fica só leitura", () => {
    montar({ planosSomenteLeitura: true, avisoPlanosSomenteLeitura: "só leitura" });
    expect(planos.props.gravacaoBloqueada).toBe(true);
    expect(planos.props.avisoGravacaoBloqueada).toBe("só leitura");
  });

  it("aba sem permissão cai na aba padrão, sem redirecionar", () => {
    papel.atual = { canSeeProntuario: true };
    montar({ abaEmbutida: "planos" });
    expect(screen.getByRole("button", { name: "Prontuário Eletrônico" })).toHaveAttribute("aria-pressed", "true");
  });
});
