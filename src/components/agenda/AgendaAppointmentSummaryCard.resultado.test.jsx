import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AgendaAppointmentSummaryCard } from "./AgendaAppointmentSummaryCard.jsx";
import { AgendaGroupedAppointmentCard } from "./AgendaGroupedAppointmentCard.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: vi.fn(),
}));

vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

function papel(dados) {
  usePapel.mockReturnValue({ roleUserId: "ru-1", ...dados });
}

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

function desenhar(elemento) {
  return render(React.createElement(React.StrictMode, null, elemento));
}

function cartao(props) {
  return React.createElement(AgendaAppointmentSummaryCard, {
    onPrimary() {},
    ...props,
  });
}

describe("cartao de resumo e de grupo", () => {
  it("faixa de nivel 1 e sem botao de inicio", async () => {
    papel({ canStartAnamnese: false, canDeleteAgenda: true });
    desenhar(cartao({ appointment: compromisso(), isNivel1: true }));
    await waitFor(function faixa() {
      expect(
        screen.getByText("Nível 1: Apenas visualização").textContent,
      ).toContain("Nível 1");
    });
    expect(screen.queryByRole("button", { name: /iniciar/i })).toBeNull();
  });

  it("pendente segue com confirmar sem permissao de anamnese", () => {
    papel({ canStartAnamnese: false, canDeleteAgenda: true });
    desenhar(cartao({ appointment: compromisso({ status: "pendente" }) }));
    expect(
      screen.getByRole("button", { name: /confirmar/i }).textContent,
    ).toMatch(/Confirmar/);
  });

  it("selo quando o original difere do atual", async () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    desenhar(
      cartao({
        appointment: compromisso({
          profissionalOriginalNome: "Dra. Clara",
          profissionalNome: "Dr. Bruno",
        }),
      }),
    );
    await waitFor(function selo() {
      expect(
        screen.getByText("Substituído · era Dra. Clara").textContent,
      ).toMatch(/Clara/);
    });
  });

  it("cancelar nao dispara sem permissao nem sem callback", async () => {
    const aoCancelar = vi.fn();
    papel({ canStartAnamnese: true, canDeleteAgenda: false });
    const grupo = {
      pacienteNome: "Ana",
      profissionalNome: "Dr. Bruno",
      horaInicio: "09:00",
      appointments: [compromisso()],
    };
    const vista = desenhar(
      React.createElement(AgendaGroupedAppointmentCard, {
        group: grupo,
        onCancelar: aoCancelar,
      }),
    );
    await waitFor(function semPermissao() {
      expect(aoCancelar.mock.calls.length).toBe(0);
    });
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    vista.rerender(
      React.createElement(
        React.StrictMode,
        null,
        React.createElement(AgendaGroupedAppointmentCard, { group: grupo }),
      ),
    );
    await waitFor(function semCallback() {
      expect(aoCancelar.mock.calls.length).toBe(0);
    });
  });
});
