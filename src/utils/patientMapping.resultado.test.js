import { describe, expect, it } from "vitest";
import { mapBackendPatient } from "./patientMapping";

describe("mapBackendPatient inativação", () => {
  it("preenche anamnese pendente, data, nome e motivo", () => {
    const paciente = mapBackendPatient({
      id: "p1",
      nomeCompleto: "Ana",
      anamnesePendente: true,
      inativado_em: "2026-01-02",
      inativadoPorNome: "Dra. Ana",
      motivoInativacao: "Mudou",
    });
    expect(paciente.anamnesePendente).toBe(true);
    expect(paciente.inativadoEm).toBe("2026-01-02");
    expect(paciente.inativadoPorNome).toBe("Dra. Ana");
    expect(paciente.motivoInativacao).toBe("Mudou");
  });
});
