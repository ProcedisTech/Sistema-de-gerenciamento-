import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaWeekSlotDetailModal } from "./AgendaWeekSlotDetailModal.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: vi.fn() }));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

const unico = (extra) => ({
  id: "ag-1",
  status: "confirmado",
  tipo: "agendamento",
  horaInicio: "09:00",
  duracaoMin: 30,
  pacienteNome: "Ana",
  profissionalNome: "Dr. Bruno",
  ...extra,
});

function montar(props) {
  usePapel.mockReturnValue({ roleUserId: "ru-1", canStartAnamnese: true });
  return render(<AgendaWeekSlotDetailModal onClose={() => {}} {...props} />);
}

describe("rede · detalhe do slot da semana", () => {
  it("sem alvo ou sem compromisso nao desenha nada", () => {
    expect(montar({ target: null }).container.innerHTML).toBe("");
    expect(
      montar({ target: { kind: "group", appointments: [] } }).container
        .innerHTML,
    ).toBe("");
  });

  it("agendamento unico: titulo, hora e paciente no cabecalho", () => {
    montar({ target: unico() });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Agendamento",
    );
    expect(screen.getByText("09:00 · Ana")).toBeTruthy();
  });

  it("bloqueio mostra motivo (observacao, senao procedimento, senao 'Bloqueio')", () => {
    const base = { tipo: "bloqueio", status: "agendado" };
    const a = montar({ target: unico({ ...base, observacao: "  Reuniao  " }) });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Horário bloqueado",
    );
    expect(screen.getByText("09:00 · Reuniao")).toBeTruthy();
    a.unmount();
    const b = montar({
      target: unico({ ...base, procedimentoNome: "Limpeza" }),
    });
    expect(screen.getByText("09:00 · Limpeza")).toBeTruthy();
    b.unmount();
    montar({ target: unico(base) });
    expect(screen.getByText("09:00 · Bloqueio")).toBeTruthy();
  });

  it("bloqueio cancelado volta a ser agendamento", () => {
    montar({ target: unico({ tipo: "bloqueio", status: "cancelado" }) });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Agendamento",
    );
  });

  it("grupo mostra a faixa horaInicio -> horaFim", () => {
    montar({
      target: {
        kind: "group",
        horaInicio: "09:00",
        horaFim: "10:00",
        appointments: [unico()],
      },
    });
    expect(screen.getByText("09:00 → 10:00 · Ana")).toBeTruthy();
  });

  it("fundo e botao X chamam onClose uma vez cada", () => {
    const onClose = vi.fn();
    const { container } = montar({ target: unico(), onClose });
    fireEvent.click(screen.getByLabelText("Fechar detalhe do agendamento"));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(container.querySelector("button.shrink-0"));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("nivel 1 so vale com true estrito", () => {
    const a = montar({ target: unico(), isNivel1: "sim" });
    expect(screen.queryByText(/Nível 1/)).toBeNull();
    a.unmount();
    montar({ target: unico(), isNivel1: true });
    expect(screen.getByText(/Nível 1/)).toBeTruthy();
  });
});

describe("rede · repasse ao cartao", () => {
  it("renderSlotActions recebe o que o cartao pede e seu retorno aparece", () => {
    const renderSlotActions = vi.fn(() => <i data-testid="acoes-x">acoes</i>);
    montar({ target: unico(), renderSlotActions });
    expect(renderSlotActions.mock.calls.length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("acoes-x").length).toBeGreaterThan(0);
  });
});
