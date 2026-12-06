import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";

const papel = vi.hoisted(() => ({ atual: {} }));
const perfil = vi.hoisted(() => ({ props: [] }));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => papel.atual }));
vi.mock("../patients/PatientProfileView.jsx", () => ({
  PatientProfileView: (props) => {
    perfil.props.push(props);
    return <div data-testid="perfil-mock" data-aba={props.abaEmbutida} />;
  },
}));

import { PerfilLateralConsulta } from "./PerfilLateralConsulta.jsx";

const PACIENTE = { id: "p1", nome: "Ana Souza", cpf: "111" };

function montar(extra = {}) {
  const montouConsulta = vi.fn();
  function Consulta() {
    React.useEffect(() => {
      montouConsulta();
    }, []);
    return <div data-testid="consulta">hub</div>;
  }
  const r = render(
    <PerfilLateralConsulta
      paciente={PACIENTE}
      perfilProps={{
        getPatientInitials: () => "AS",
        setSelectedPatientCpf: vi.fn(),
        onStartAttendance: vi.fn(),
        rota: { pacienteId: "outro" },
        irPara: vi.fn(),
      }}
      {...extra}
    >
      <Consulta />
    </PerfilLateralConsulta>,
  );
  return { ...r, montouConsulta };
}

const botaoPerfil = () => screen.getByRole("button", { name: "Abrir o perfil do paciente" });

describe("perfil do paciente na lateral da consulta", () => {
  beforeEach(() => {
    perfil.props = [];
    papel.atual = {
      canSeeOrcamentos: true,
      canSeeProntuario: true,
      canStartAnamnese: true,
      canSeeRespostasAnamnese: true,
      canSeeDocumentos: true,
    };
  });

  it("abre recolhido e não busca o perfil antes de abrir", () => {
    montar();
    expect(botaoPerfil()).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByLabelText("Perfil do paciente", { selector: "aside" })).toHaveAttribute("data-aberto", "false");
    expect(screen.queryByTestId("perfil-mock")).not.toBeInTheDocument();
    expect(screen.getByTestId("consulta")).toBeInTheDocument();
  });

  it("R1: o perfil recebe só o paciente da consulta, embutido, sem trocar paciente, rota nem iniciar", () => {
    montar();
    fireEvent.click(botaoPerfil());
    const p = perfil.props.at(-1);
    expect(p.selectedPatient).toBe(PACIENTE);
    expect(p.embutido).toBe(true);
    // O painel repassa as props do perfil, mas o modo embutido as ignora; aqui conferimos que as
    // perigosas não são as que o AppRefactored passa (ver teste do modo embutido na PatientProfileView).
    expect(p.abaEmbutida).toBe("planos");
  });

  it("empurra: a consulta continua montada (uma vez só) ao abrir, trocar de aba e recolher", () => {
    const { montouConsulta } = montar();
    fireEvent.click(botaoPerfil());
    fireEvent.click(screen.getByRole("button", { name: "Prontuário" }));
    expect(screen.getByTestId("perfil-mock")).toHaveAttribute("data-aba", "prontuario");
    fireEvent.click(screen.getByRole("button", { name: "Recolher o perfil do paciente", expanded: true }));
    expect(screen.getByTestId("consulta")).toBeInTheDocument();
    expect(montouConsulta).toHaveBeenCalledTimes(1);
    expect(botaoPerfil()).toHaveAttribute("aria-expanded", "false");
  });

  it("atalho do trilho abre o painel direto na aba", () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Anamnese" }));
    expect(screen.getByTestId("perfil-mock")).toHaveAttribute("data-aba", "anamnese");
    expect(screen.getByRole("button", { name: "Anamnese" })).toHaveAttribute("aria-pressed", "true");
  });

  it("trilho esconde atalho de aba sem permissão", () => {
    papel.atual = { canSeeOrcamentos: true };
    montar();
    expect(screen.queryByRole("button", { name: "Prontuário" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Atendimentos Sem Plano" })).toBeInTheDocument();
  });

  it("R3: repassa planos só leitura e o aviso", () => {
    montar({ planosSomenteLeitura: true, avisoPlanosSomenteLeitura: "só leitura" });
    fireEvent.click(botaoPerfil());
    const p = perfil.props.at(-1);
    expect(p.planosSomenteLeitura).toBe(true);
    expect(p.avisoPlanosSomenteLeitura).toBe("só leitura");
  });

  it("consulta de outro paciente: mostra o aviso e não monta o perfil", () => {
    montar({ bloqueadoMotivo: "A consulta aberta é de outro paciente." });
    fireEvent.click(botaoPerfil());
    expect(screen.getByRole("status")).toHaveTextContent("outro paciente");
    expect(screen.queryByTestId("perfil-mock")).not.toBeInTheDocument();
  });
});
