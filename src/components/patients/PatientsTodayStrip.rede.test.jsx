import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { PatientsTodayStrip } from "./PatientsTodayStrip.jsx";

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({
    fuso: "America/Sao_Paulo",
    pronto: true,
    recarregarFuso: () => {},
  }),
}));

const NOW = new Date("2026-10-02T12:00:00Z");
const ag = (extra) => ({
  id: "a",
  pacienteId: "p1",
  pacienteNome: "Maria Silva",
  horaInicio: "10:00:00",
  ...extra,
});
const simples = (extra) => ({ kind: "single", appointment: ag(extra) });

describe("PatientsTodayStrip: rede de caixa-preta", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("carregando: so o aviso, sem resumo", () => {
    render(<PatientsTodayStrip loading kpi={{ entradasHoje: [simples()] }} />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByText("Maria Silva")).toBeNull();
  });

  it("sem kpi ou sem entradas: nenhum agendamento hoje", () => {
    const { unmount } = render(<PatientsTodayStrip />);
    expect(
      screen.getByRole("region", { name: "Resumo de hoje" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Nenhum agendamento hoje")).toBeInTheDocument();
    unmount();
    render(<PatientsTodayStrip kpi={{ entradasHoje: [] }} />);
    expect(screen.getByText("Nenhum agendamento hoje")).toBeInTheDocument();
    expect(screen.queryByText(/mais hoje/)).toBeNull();
  });

  it("card simples: nome, hora cortada em 5 e clique seleciona o paciente", () => {
    const onSelectPatient = vi.fn();
    render(
      <PatientsTodayStrip
        kpi={{ entradasHoje: [simples()] }}
        onSelectPatient={onSelectPatient}
      />,
    );
    expect(screen.getByText("10:00")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Maria Silva"));
    expect(onSelectPatient).toHaveBeenCalledTimes(1);
    expect(onSelectPatient.mock.calls[0][0].pacienteId).toBe("p1");
  });

  it("sem pacienteId nao seleciona; sem nome mostra Paciente; sem hora, vazio", () => {
    const onSelectPatient = vi.fn();
    render(
      <PatientsTodayStrip
        kpi={{
          entradasHoje: [
            simples({ pacienteId: null, pacienteNome: "", horaInicio: null }),
          ],
        }}
        onSelectPatient={onSelectPatient}
      />,
    );
    fireEvent.click(screen.getByText("Paciente"));
    expect(onSelectPatient).not.toHaveBeenCalled();
  });

  it("clique sem callback nao quebra", () => {
    render(<PatientsTodayStrip kpi={{ entradasHoje: [simples()] }} />);
    expect(() =>
      fireEvent.click(screen.getByText("Maria Silva")),
    ).not.toThrow();
  });

  it("grupo: usa a primeira agenda; tres entradas: +2 mais hoje", () => {
    const grupo = {
      kind: "group",
      appointments: [
        ag({ pacienteNome: "Ana Grupo", horaInicio: "09:30" }),
        ag({ id: "b" }),
      ],
    };
    render(
      <PatientsTodayStrip
        kpi={{ entradasHoje: [grupo, simples(), simples()] }}
      />,
    );
    expect(screen.getByText("Ana Grupo")).toBeInTheDocument();
    expect(screen.getByText("09:30")).toBeInTheDocument();
    expect(screen.getByText("+2 mais hoje")).toBeInTheDocument();
  });

  it("aniversariantes de hoje: um so mostra o primeiro nome; varios mostram +N", () => {
    const hoje = (nome) => ({ nome, dataNascimento: "1990-10-02" });
    const outro = { nome: "Fora Dia", dataNascimento: "1990-11-20" };
    const { unmount } = render(
      <PatientsTodayStrip
        kpi={{
          entradasHoje: [],
          aniversariantesList: [hoje("Carla Dias"), outro],
        }}
      />,
    );
    expect(screen.getByText("Carla")).toBeInTheDocument();
    expect(screen.queryByText(/Fora/)).toBeNull();
    unmount();
    const { container } = render(
      <PatientsTodayStrip
        kpi={{
          entradasHoje: [],
          aniversariantesList: [
            hoje("Carla Dias"),
            hoje("  Beto Lima"),
            hoje("Caio"),
          ],
        }}
      />,
    );
    expect(container.textContent).toMatch(/Carla \S \+2 anivers\S+rios$/);
  });

  it("sem aniversariantes: nada de aniversario", () => {
    const { container } = render(
      <PatientsTodayStrip
        kpi={{ entradasHoje: [], aniversariantesList: [] }}
      />,
    );
    expect(container.querySelector("svg.lucide-cake")).toBeNull();
  });
});
