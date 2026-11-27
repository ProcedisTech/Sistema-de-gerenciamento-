import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AgendaNextUpCard } from "./AgendaNextUpCard.jsx";
import { AgendaAppointmentCardRich } from "./AgendaAppointmentCardRich.jsx";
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

describe("proximo e cartao rico", () => {
  it("selo do proximo quando o original difere", async () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    desenhar(
      React.createElement(AgendaNextUpCard, {
        appointment: compromisso({
          profissionalOriginalNome: "Dra. Clara",
          profissionalNome: "Dr. Bruno",
        }),
        nowMinutes: 0,
        showProfissional: true,
      }),
    );
    await waitFor(function seloProximo() {
      expect(
        screen.getByText("Substituído · era Dra. Clara").textContent,
      ).toMatch(/Clara/);
    });
  });

  it("selo do cartao rico quando o original difere", async () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    desenhar(
      React.createElement(AgendaAppointmentCardRich, {
        appointment: compromisso({
          profissionalOriginalNome: "Dra. Clara",
          profissionalNome: "Dr. Bruno",
        }),
      }),
    );
    await waitFor(function seloRico() {
      expect(
        screen.getByText("Substituído · era Dra. Clara").textContent,
      ).toMatch(/Clara/);
    });
  });

  it("cancelar do proximo nao aparece sem permissao nem sem callback", async () => {
    const aoCancelar = vi.fn();
    papel({ canStartAnamnese: true, canDeleteAgenda: false });
    const vista = desenhar(
      React.createElement(AgendaNextUpCard, {
        appointment: compromisso(),
        nowMinutes: 0,
        onCancelar: aoCancelar,
      }),
    );
    await waitFor(function semPermissao() {
      expect(
        screen.queryByRole("button", { name: "Cancelar agendamento" }),
      ).toBeNull();
      expect(aoCancelar.mock.calls.length).toBe(0);
    });
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    vista.rerender(
      React.createElement(
        React.StrictMode,
        null,
        React.createElement(AgendaNextUpCard, {
          appointment: compromisso(),
          nowMinutes: 0,
        }),
      ),
    );
    await waitFor(function semCallback() {
      expect(
        screen.queryByRole("button", { name: "Cancelar agendamento" }),
      ).toBeNull();
      expect(aoCancelar.mock.calls.length).toBe(0);
    });
  });

  it("cancelar do cartao rico nao aparece sem permissao", async () => {
    const aoCancelar = vi.fn();
    papel({ canStartAnamnese: true, canDeleteAgenda: false });
    desenhar(
      React.createElement(AgendaAppointmentCardRich, {
        appointment: compromisso(),
        onCancelar: aoCancelar,
      }),
    );
    await waitFor(function semPermissaoRico() {
      expect(
        screen.queryByRole("button", { name: "Cancelar agendamento" }),
      ).toBeNull();
      expect(aoCancelar.mock.calls.length).toBe(0);
    });
  });

  it("clique na anamnese do proximo conta um", async () => {
    const aoEnviar = vi.fn();
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    desenhar(
      React.createElement(AgendaNextUpCard, {
        appointment: compromisso(),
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
