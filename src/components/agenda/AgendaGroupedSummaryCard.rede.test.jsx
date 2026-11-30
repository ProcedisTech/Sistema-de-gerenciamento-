import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaGroupedSummaryCard } from "./AgendaGroupedSummaryCard.jsx";
import { usePapel } from "../../hooks/usePapel.js";

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: vi.fn() }));

const PAPEL = {
  canStartAnamnese: true,
  canDeleteAgenda: true,
  roleUserId: "ru-1",
};

function linha(extra) {
  return {
    id: "a1",
    agendaId: "abcdef12-0000",
    status: "confirmado",
    procedimentoNome: "Limpeza",
    ...extra,
  };
}

function grupo(linhas, extra) {
  return {
    horaInicio: "09:00",
    horaFim: "10:00",
    duracaoTotalMin: 60,
    pacienteNome: "Ana Souza",
    profissionalNome: "Dr. Bruno",
    appointments: linhas,
    ...extra,
  };
}

const MISTO = () => [
  linha({ id: "a1", status: "confirmado" }),
  linha({ id: "a2", status: "pendente", procedimentoNome: "" }),
];

function desenhar(props, papel = PAPEL) {
  usePapel.mockReturnValue(papel);
  return render(<AgendaGroupedSummaryCard {...props} />);
}

describe("AgendaGroupedSummaryCard (rede)", () => {
  it("sem linhas nao desenha nada", () => {
    const { container } = desenhar({ group: grupo([]) });
    expect(container.innerHTML).toBe("");
  });

  it("mostra paciente, iniciais, procedimentos, horario e profissional", () => {
    const { container } = desenhar({ group: grupo(MISTO()) });
    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("AS")).toBeTruthy();
    expect(screen.getByText("Limpeza")).toBeTruthy();
    expect(screen.getByText("Sem procedimento")).toBeTruthy();
    expect(screen.getByText("1)")).toBeTruthy();
    expect(screen.getByText("2)")).toBeTruthy();
    expect(container.textContent).toContain("09:00 → 10:00 (60 min)");
    expect(screen.getByText("Dr. Bruno")).toBeTruthy();
    expect(container.querySelectorAll("li").length).toBe(2);
  });

  it("sem profissional nao mostra a linha dele", () => {
    desenhar({ group: grupo(MISTO(), { profissionalNome: "" }) });
    expect(screen.queryByText("Dr. Bruno")).toBeNull();
  });

  it("botao primario depende do estado: pendente confirma, so confirmado inicia", () => {
    const a = desenhar({ group: grupo(MISTO()), onPrimary: vi.fn() });
    const textoA = [...a.container.querySelectorAll("button")].map(
      (b) => b.textContent,
    );
    a.unmount();
    const b = desenhar({ group: grupo([linha()]), onPrimary: vi.fn() });
    const textoB = [...b.container.querySelectorAll("button")].map(
      (x) => x.textContent,
    );
    expect({ textoA, textoB }).toMatchInlineSnapshot(`
      {
        "textoA": [
          "Confirmar",
        ],
        "textoB": [
          "Iniciar",
        ],
      }
    `);
  });

  it("clique no primario chama onPrimary com o grupo", () => {
    const onPrimary = vi.fn();
    const group = grupo(MISTO());
    const { container } = desenhar({ group, onPrimary });
    fireEvent.click(container.querySelector("button"));
    expect(onPrimary).toHaveBeenCalledTimes(1);
    expect(onPrimary).toHaveBeenCalledWith(group);
  });

  it("todos realizados: sem botao primario", () => {
    const { container } = desenhar({
      group: grupo([linha({ status: "realizado" })]),
    });
    expect(container.querySelectorAll("button").length).toBe(0);
  });

  it("nivel 1: so visualizacao, sem botoes", () => {
    const { container } = desenhar({ group: grupo(MISTO()), isNivel1: true });
    expect(screen.getByText("Nível 1: Apenas visualização")).toBeTruthy();
    expect(container.querySelectorAll("button").length).toBe(0);
  });

  it("renderSlotActions entra no rodape com o grupo", () => {
    const group = grupo(MISTO());
    const renderSlotActions = vi.fn(() => <em>extra</em>);
    desenhar({ group, renderSlotActions });
    expect(screen.getByText("extra")).toBeTruthy();
    expect(renderSlotActions).toHaveBeenCalledWith(group);
  });

  it("badge e rotulo vem do grupo", () => {
    const { container } = desenhar({ group: grupo(MISTO()) });
    const pills = [...container.querySelectorAll("span.rounded-full")].map(
      (s) => s.textContent,
    );
    expect(pills).toMatchInlineSnapshot(`
      [
        "",
        "",
        "1 pend · 1 conf",
      ]
    `);
  });
  it("consulta em andamento: chip e botao de voltar chama onVoltarConsulta", () => {
    const onVoltarConsulta = vi.fn();
    const onPrimary = vi.fn();
    const andamento = {
      atendimentoStatusCodigo: "aberto",
      atendimentoId: "at-9",
      atendimentoAnfitriaoRoleUserId: "ru-1",
    };
    const { container } = desenhar({
      group: grupo([linha({ status: "em_atendimento", ...andamento })]),
      onVoltarConsulta,
      onPrimary,
    });
    const botoes = [...container.querySelectorAll("button")];
    expect({
      textos: botoes.map((b) => b.textContent),
      chip: container.textContent.includes("andamento"),
    }).toMatchInlineSnapshot(`
      {
        "chip": true,
        "textos": [
          "Voltar à consulta",
        ],
      }
    `);
    fireEvent.click(botoes[0]);
    expect({
      voltar: onVoltarConsulta.mock.calls,
      primario: onPrimary.mock.calls.length,
    }).toMatchInlineSnapshot(`
      {
        "primario": 0,
        "voltar": [
          [
            "at-9",
          ],
        ],
      }
    `);
  });
});
