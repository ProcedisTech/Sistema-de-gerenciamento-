import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaNextUpCard } from "./AgendaNextUpCard.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: vi.fn(),
}));

function papel(dados) {
  usePapel.mockReturnValue({ roleUserId: "ru-1", ...dados });
}

function compromisso(extra) {
  return {
    id: "ag-1",
    status: "confirmado",
    tipo: "agendamento",
    horaInicio: "09:30",
    pacienteNome: "Ana",
    profissionalNome: "Dr. Bruno",
    procedimentoNome: "Limpeza",
    ...extra,
  };
}

describe("rede: AgendaNextUpCard", () => {
  it("sem compromisso nao desenha", () => {
    papel({});
    const { container } = render(<AgendaNextUpCard appointment={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("mostra paciente, procedimento, hora e contagem", () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    const { container } = render(
      <AgendaNextUpCard appointment={compromisso()} nowMinutes={540} />,
    );
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(container.textContent).toContain("Limpeza");
    expect(container.textContent).toContain("09:30");
    expect(screen.getByText("30min")).toBeTruthy();
    expect(screen.getByText("Em")).toBeTruthy();
  });

  it("usa os textos de reserva quando faltam nomes", () => {
    papel({});
    const { container } = render(
      <AgendaNextUpCard
        appointment={compromisso({ pacienteNome: "", procedimentoNome: "" })}
        nowMinutes={600}
        isNivel1
      />,
    );
    expect(screen.getByText("Paciente")).toBeTruthy();
    expect(container.textContent).toContain("Sem procedimento");
    expect(screen.getByText("agora")).toBeTruthy();
  });

  it("profissional so aparece com showProfissional", () => {
    papel({});
    const { container, rerender } = render(
      <AgendaNextUpCard appointment={compromisso()} nowMinutes={0} isNivel1 />,
    );
    expect(container.textContent).not.toContain("Dr. Bruno");
    rerender(
      <AgendaNextUpCard
        appointment={compromisso()}
        nowMinutes={0}
        isNivel1
        showProfissional
      />,
    );
    expect(container.textContent).toContain("Dr. Bruno");
  });

  it("selo de substituicao leva o motivo no titulo", () => {
    papel({});
    const { container } = render(
      <AgendaNextUpCard
        appointment={compromisso({
          profissionalOriginalNome: "Dra. Clara",
          motivoTrocaProfissional: "Atestado",
        })}
        nowMinutes={0}
        isNivel1
      />,
    );
    const selo = container.querySelector("span[title]");
    expect(selo.getAttribute("title")).toContain("Dra. Clara");
    expect(selo.getAttribute("title")).toContain("Atestado");
  });

  it("sem selo quando o original e o atual sao o mesmo", () => {
    papel({});
    const { container } = render(
      <AgendaNextUpCard
        appointment={compromisso({
          profissionalOriginalNome: " Dr. Bruno ",
          motivoTrocaProfissional: "Atestado",
        })}
        nowMinutes={0}
        isNivel1
      />,
    );
    expect(container.querySelector("span[title]")).toBeNull();
    expect(container.textContent).not.toContain("era");
  });

  it("clicar no cartao abre o detalhe; clicar em botao nao", () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    const abrir = vi.fn();
    const checkIn = vi.fn();
    const { container } = render(
      <AgendaNextUpCard
        appointment={compromisso()}
        nowMinutes={0}
        onOpenSlotDetail={abrir}
        onCheckIn={checkIn}
      />,
    );
    fireEvent.click(container.querySelector("article"));
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.mock.calls[0][0].id).toBe("ag-1");
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(checkIn).toHaveBeenCalledTimes(1);
  });

  it("nivel 1 esconde as acoes", () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    render(
      <AgendaNextUpCard
        appointment={compromisso()}
        nowMinutes={0}
        isNivel1
        onCancelar={vi.fn()}
      />,
    );
    expect(screen.queryAllByRole("button").length).toBe(0);
  });

  it("nivel 1 com consulta em andamento mostra o selo", () => {
    papel({});
    render(
      <AgendaNextUpCard
        appointment={compromisso({
          atendimentoId: "at-1",
          atendimentoStatusCodigo: "ABERTO",
          atendimentoAnfitriaoRoleUserId: "ru-1",
        })}
        nowMinutes={0}
        isNivel1
      />,
    );
    expect(screen.getByText("Em andamento")).toBeTruthy();
  });

  it("cancelar so com permissao e callback; clique chama uma vez", () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    const cancelar = vi.fn();
    render(
      <AgendaNextUpCard
        appointment={compromisso()}
        nowMinutes={0}
        onCancelar={cancelar}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar agendamento" }),
    );
    expect(cancelar).toHaveBeenCalledTimes(1);
  });

  it("consulta em andamento de outro tira cancelar", () => {
    papel({ canStartAnamnese: true, canDeleteAgenda: true });
    render(
      <AgendaNextUpCard
        appointment={compromisso({
          atendimentoId: "at-1",
          atendimentoStatusCodigo: "aberto",
          atendimentoAnfitriaoRoleUserId: "outro",
        })}
        nowMinutes={0}
        onCancelar={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Cancelar agendamento" }),
    ).toBeNull();
  });
});
