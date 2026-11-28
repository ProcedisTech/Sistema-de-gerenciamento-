import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "@testing-library/jest-dom";
import {
  ProcedureTimelineEntry,
  ProcedureTimelinePreviewCard,
} from "./ProcedureTimelineBlock.jsx";

describe("rede · bloco da linha do tempo", () => {
  it("o nome do procedimento usa o peso e a cor fechados", () => {
    const { container } = render(
      <ProcedureTimelineEntry depth={0}>
        <ProcedureTimelinePreviewCard
          dateLabel="01/01/2026"
          timeLabel="10:00"
          procedureName="Toxina"
          professionalName="Ana"
          profissionalAgendadoNome="Beatriz"
          depth={0}
          retornoCount={0}
          fotosCount={0}
          hasTermo={false}
          hasObservacao={false}
        />
      </ProcedureTimelineEntry>,
    );
    const nome = screen.getByText("Realizado por Ana");
    expect(nome.className).toContain("font-semibold");
    expect(nome.className).toContain("text-[#0f172a]");
    expect(container.innerHTML).toContain("h-2.5");
    expect(container.innerHTML).toContain("w-2.5");
    expect(container.innerHTML).toContain("text-amber-600");
  });
});
