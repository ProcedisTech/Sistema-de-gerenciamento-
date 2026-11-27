import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AgendaWeekSlotDetailModal } from "./AgendaWeekSlotDetailModal.jsx";
import { AgendaDayRailBody } from "./AgendaDayRailBody.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: vi.fn(),
}));

vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

function papel(dados) {
  usePapel.mockReturnValue({
    roleUserId: "ru-1",
    canStartAnamnese: true,
    canDeleteAgenda: true,
    ...dados,
  });
}

function compromisso() {
  return {
    id: "ag-1",
    status: "confirmado",
    tipo: "agendamento",
    horaInicio: "09:00",
    duracaoMin: 30,
    pacienteNome: "Ana",
    profissionalNome: "Dr. Bruno",
  };
}

function desenhar(elemento) {
  return render(React.createElement(React.StrictMode, null, elemento));
}

describe("modal da semana e trilho", () => {
  it("repassa nivel 1 ao cartao", async () => {
    papel();
    desenhar(
      React.createElement(AgendaWeekSlotDetailModal, {
        target: compromisso(),
        isNivel1: true,
        onClose() {},
      }),
    );
    await waitFor(function faixa() {
      expect(
        screen.getByText("Nível 1: Apenas visualização").textContent,
      ).toContain("Nível 1");
    });
  });

  it("clique em anamnese no trilho conta um", async () => {
    papel();
    const aoEnviar = vi.fn();
    desenhar(
      React.createElement(AgendaDayRailBody, {
        selectedDay: "2026-11-20",
        todayIso: "2026-11-21",
        appointments: [compromisso()],
        nowMinutes: 0,
        onEnviarAnamnese: aoEnviar,
      }),
    );
    const botao = await waitFor(function achar() {
      return screen.getByRole("button", { name: "Enviar Anamnese" });
    });
    fireEvent.click(botao);
    expect(aoEnviar.mock.calls.length).toBe(1);
  });
});
