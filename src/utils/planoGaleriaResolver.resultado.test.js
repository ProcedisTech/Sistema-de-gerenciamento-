import { describe, expect, it } from "vitest";
import { resolverFotosEPlanos } from "./planoGaleriaResolver";

describe("cópia da troca no atendimento avulso", () => {
  it("copia nome agendado e motivo na montagem nova e no card já existente", () => {
    const base = {
      atendimentoId: "at-troca",
      procedimentoNome: "Toxina",
      planejamentoItemId: null,
      agendaId: null,
      criadoEm: "2026-10-18T14:00:00Z",
      profissionalNome: "Dra. Beatriz",
      profissionalAgendadoNome: "Dr. Bruno",
      motivoTrocaProfissional: "Férias",
    };
    const { atendimentosAvulsos } = resolverFotosEPlanos(
      [],
      [],
      [
        { ...base, id: "pf-1" },
        { ...base, id: "pf-2" },
      ],
      "America/Sao_Paulo",
    );
    expect(atendimentosAvulsos).toHaveLength(1);
    expect(atendimentosAvulsos[0].profissionalAgendadoNome).toBe("Dr. Bruno");
    expect(atendimentosAvulsos[0].motivoTrocaProfissional).toBe("Férias");
  });
});
