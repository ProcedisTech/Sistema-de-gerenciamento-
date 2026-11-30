import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import {
  ProcedureTimelineEntry,
  ProcedureTimelineHeading,
  ProcedureTimelineLoading,
  ProcedureTimelinePreviewCard,
  ProcedureTimelineProfileVerMaisStrip,
  ProcedureTimelineRail,
  RetornoTimelineBadge,
} from "./ProcedureTimelineBlock.jsx";

const base = {
  dateLabel: "01/01/2026",
  timeLabel: "10:00",
  procedureName: "Toxina",
  professionalName: "Ana",
};
const card = (p = {}) =>
  render(<ProcedureTimelinePreviewCard {...base} {...p} />);

describe("rede: troca de profissional", () => {
  const troca = { profissionalAgendadoNome: "Beatriz" };

  it("titulo da troca sem motivo", () => {
    const { container } = card(troca);
    const t = container.querySelector("p[title]:not([title='Toxina'])");
    expect(t.getAttribute("title")).toBe(
      "Agendado com Beatriz → Realizado por Ana",
    );
    expect(screen.getByText("Agendado com Beatriz")).toBeVisible();
    expect(screen.getByText("Realizado por Ana")).toBeVisible();
  });

  it("titulo da troca com motivo", () => {
    const { container } = card({
      ...troca,
      motivoTrocaProfissional: "Ausencia",
    });
    const t = container.querySelector("p[title]:not([title='Toxina'])");
    expect(t.getAttribute("title")).toBe(
      "Agendado com Beatriz → Realizado por Ana · Motivo: Ausencia",
    );
  });

  it("mesmo nome, vazio ou ausente: sem troca, so Realizado por", () => {
    for (const p of [
      { profissionalAgendadoNome: "Ana" },
      { profissionalAgendadoNome: "" },
      {},
    ]) {
      const { container, unmount } = card({
        ...p,
        motivoTrocaProfissional: "Ausencia",
      });
      expect(screen.getByText("Realizado por Ana")).toBeVisible();
      expect(screen.queryByText(/Agendado com/)).toBeNull();
      expect(container.querySelector("[title*='Motivo']")).toBeNull();
      expect(
        container.querySelector("p[title='Realizado por Ana']"),
      ).not.toBeNull();
      unmount();
    }
  });
});

describe("rede: cabecalho do card", () => {
  it("data, hora, nome e status", () => {
    const { container } = card({ statusNome: "Concluido" });
    expect(container.textContent).toContain("01/01/2026");
    expect(container.textContent).toContain("10:00");
    expect(screen.getByTitle("Toxina").textContent).toBe("Toxina");
    expect(screen.getByText("Concluido")).toBeVisible();
  });

  it("sem hora nao mostra separador", () => {
    const { container } = card({ timeLabel: "" });
    expect(container.textContent).not.toContain("·");
    expect(container.textContent).not.toContain("10:00");
  });

  it("selos de fotos, termo e observacao so aparecem quando ha", () => {
    const { rerender } = card();
    expect(screen.queryByText("Termo")).toBeNull();
    expect(screen.queryByText("Obs")).toBeNull();
    rerender(
      <ProcedureTimelinePreviewCard
        {...base}
        fotosCount={3}
        hasTermo
        hasObservacao
      />,
    );
    expect(screen.getByText("Termo")).toBeVisible();
    expect(screen.getByText("Obs")).toBeVisible();
    expect(screen.getByText("3")).toBeVisible();
  });
});

describe("rede: retornos", () => {
  it("contagem no singular e no plural", () => {
    const { rerender } = card({ retornoCount: 1 });
    expect(screen.getByText("1 retorno")).toBeVisible();
    rerender(<ProcedureTimelinePreviewCard {...base} retornoCount={2} />);
    expect(screen.getByText("2 retornos")).toBeVisible();
  });

  it("filho (depth>0) mostra selo Retorno ou Retoque e nao conta nem expande", () => {
    const aoAlternar = vi.fn();
    const { rerender } = card({
      depth: 1,
      retornoCount: 2,
      onToggleRetornos: aoAlternar,
    });
    expect(screen.getByText("Retorno")).toBeVisible();
    expect(screen.queryByText("2 retornos")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<ProcedureTimelinePreviewCard {...base} depth={1} isRetoque />);
    expect(screen.getByText("Retoque")).toBeVisible();
  });

  it("botao de expandir: textos, singular, plural e clique sem propagar", () => {
    const aoAlternar = vi.fn();
    const aoPressionar = vi.fn();
    const { rerender } = card({
      retornoCount: 1,
      onToggleRetornos: aoAlternar,
      onPress: aoPressionar,
    });
    expect(screen.getByText("Ver 1 retorno vinculado")).toBeVisible();
    expect(screen.getByText("Expandir")).toBeVisible();
    fireEvent.click(screen.getByText("Expandir"));
    expect(aoAlternar).toHaveBeenCalledTimes(1);
    expect(aoPressionar).not.toHaveBeenCalled();
    rerender(
      <ProcedureTimelinePreviewCard
        {...base}
        retornoCount={2}
        onToggleRetornos={aoAlternar}
        isRetornosExpanded
      />,
    );
    expect(screen.getByText("Ocultar 2 retornos")).toBeVisible();
    expect(screen.getByText("Recolher")).toBeVisible();
    rerender(
      <ProcedureTimelinePreviewCard
        {...base}
        retornoCount={2}
        onToggleRetornos={aoAlternar}
      />,
    );
    expect(screen.getByText("Ver 2 retornos vinculados")).toBeVisible();
  });

  it("sem onToggleRetornos nao ha botao", () => {
    card({ retornoCount: 2 });
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("rede: clique no card", () => {
  it("sem onPress nao e botao; com onPress, clique, Enter e Espaco abrem", () => {
    const { unmount } = card();
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
    const aoPressionar = vi.fn();
    card({ onPress: aoPressionar });
    const b = screen.getByRole("button");
    expect(b.getAttribute("tabindex")).toBe("0");
    fireEvent.click(b);
    fireEvent.keyDown(b, { key: "Enter" });
    fireEvent.keyDown(b, { key: " " });
    fireEvent.keyDown(b, { key: "a" });
    expect(aoPressionar).toHaveBeenCalledTimes(3);
    expect(b.textContent).toContain("Ver prontuário: Toxina, 01/01/2026 10:00");
  });

  it("texto lido sem hora", () => {
    card({ onPress: () => {}, timeLabel: "" });
    expect(screen.getByRole("button").textContent).toContain(
      "Ver prontuário: Toxina, 01/01/2026",
    );
  });
});

describe("rede: pecas soltas", () => {
  it("titulo, carregando (com e sem mensagem) e Ver mais", () => {
    const { rerender } = render(<ProcedureTimelineHeading title="Linha" />);
    expect(screen.getByRole("heading", { name: "Linha" })).toBeVisible();
    rerender(<ProcedureTimelineLoading />);
    expect(screen.getByText(/Carregando procedimentos/)).toBeVisible();
    rerender(<ProcedureTimelineLoading message="Aguarde" />);
    expect(screen.getByText("Aguarde")).toBeVisible();
    const abrir = vi.fn();
    rerender(<ProcedureTimelineProfileVerMaisStrip onExpand={abrir} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Ver mais procedimentos" }),
    );
    expect(abrir).toHaveBeenCalledTimes(1);
    rerender(
      <ProcedureTimelineProfileVerMaisStrip onExpand={abrir} label="Mais" />,
    );
    expect(screen.getByRole("button", { name: "Mais" })).toBeVisible();
  });

  it("trilho: vazio nao renderiza; com itens vira lista", () => {
    const { container, rerender } = render(<ProcedureTimelineRail />);
    expect(container.innerHTML).toBe("");
    rerender(
      <ProcedureTimelineRail>
        <ProcedureTimelineEntry>
          <span>a</span>
        </ProcedureTimelineEntry>
        <ProcedureTimelineEntry depth={1}>
          <span>b</span>
        </ProcedureTimelineEntry>
      </ProcedureTimelineRail>,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("list")).toBeVisible();
  });

  it("selo de retorno", () => {
    const { rerender } = render(<RetornoTimelineBadge />);
    expect(screen.getByText("Retorno")).toBeVisible();
    rerender(<RetornoTimelineBadge isRetoque />);
    expect(screen.getByText("Retoque")).toBeVisible();
  });
});
