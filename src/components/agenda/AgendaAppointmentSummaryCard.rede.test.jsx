import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AgendaAppointmentSummaryCard } from "./AgendaAppointmentSummaryCard.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: vi.fn() }));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

function compromisso(extra) {
  return {
    id: "ag-1",
    status: "confirmado",
    tipo: "agendamento",
    horaInicio: "09:00",
    duracaoMin: 30,
    pacienteNome: "Ana",
    profissionalNome: "Dr. Bruno",
    ...extra,
  };
}

function desenhar(props) {
  usePapel.mockReturnValue({ roleUserId: "ru-1", canStartAnamnese: true });
  return render(
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(AgendaAppointmentSummaryCard, {
        onPrimary() {},
        ...props,
      }),
    ),
  );
}

const DIFERE = {
  profissionalOriginalNome: "Dra. Clara",
  profissionalNome: "Dr. Bruno",
};

describe("rede - selo de substituicao e nivel 1 por variante", () => {
  ["panel", "highlight", "default"].forEach((variant) => {
    it(`selo aparece na variante ${variant}`, async () => {
      desenhar({ appointment: compromisso(DIFERE), variant });
      await waitFor(() => {
        expect(screen.getByText(/era Dra\. Clara/)).toBeTruthy();
      });
    });
  });

  it("selo aparece no modo compacto", async () => {
    desenhar({ appointment: compromisso(DIFERE), compact: true });
    await waitFor(() => {
      expect(screen.getByText(/era Dra\. Clara/)).toBeTruthy();
    });
  });

  it("sem diferenca de nome nao ha selo", () => {
    desenhar({
      appointment: compromisso({ profissionalOriginalNome: "Dr. Bruno" }),
      variant: "panel",
    });
    expect(screen.queryByText(/era Dr/)).toBeNull();
  });

  it("sem diferenca de nome nenhuma variante mostra selo nem sobra de texto", () => {
    [{ variant: "panel" }, { variant: "highlight" }, { variant: "default" }, { compact: true }].forEach((extra) => {
      const vista = desenhar({
        appointment: compromisso({ profissionalOriginalNome: "Dr. Bruno" }),
        ...extra,
      });
      expect(vista.container.textContent).not.toMatch(/era Dr|null|false|undefined/);
      expect(screen.queryByText(/Apenas visualiza/)).toBeNull();
      vista.unmount();
    });
  });

  it("nivel 1 na variante padrao mostra a faixa e nao mostra as acoes", () => {
    desenhar({ appointment: compromisso({ status: "pendente" }), isNivel1: true, variant: "default" });
    expect(screen.getByText(/Apenas visualiza/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /confirmar|iniciar/i })).toBeNull();
  });

  it("nivel 1 mostra a faixa e esconde o botao de inicio em panel e compacto", () => {
    [{ variant: "panel" }, { compact: true }].forEach((extra) => {
      const vista = desenhar({
        appointment: compromisso(),
        isNivel1: true,
        ...extra,
      });
      expect(screen.getByText(/Apenas visualiza/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: /iniciar/i })).toBeNull();
      vista.unmount();
    });
  });

  it("nivel 1 esconde a oferta de adiantar", () => {
    const aoAdiantar = vi.fn();
    desenhar({
      appointment: compromisso(),
      isNivel1: true,
      variant: "panel",
      advanceOffer: { targetHoraInicio: "08:30" },
      onAdvanceClick: aoAdiantar,
    });
    expect(screen.queryByText(/Adiantar para/)).toBeNull();
  });
});
