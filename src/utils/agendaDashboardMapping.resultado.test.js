import { describe, expect, it } from "vitest";
import { mapAgendaDtoToDashboardRow } from "./agendaDashboardMapping";

describe("linha da agenda", () => {
  it("copia foto, identificador, nome original e motivo da troca", () => {
    const linha = mapAgendaDtoToDashboardRow({
      id: "ag-1",
      dataAgendamento: "2026-10-20",
      horaInicio: "09:00:00",
      horaFim: "10:00:00",
      pacienteFotoUrl: "https://foto.exemplo/ana.jpg",
      profissionalOriginalRoleUserId: "ru-orig",
      profissionalOriginalNome: "Dra. Ana",
      motivoTrocaProfissional: "Férias",
    });
    expect(linha.pacienteFotoUrl).toBe("https://foto.exemplo/ana.jpg");
    expect(linha.profissionalOriginalRoleUserId).toBe("ru-orig");
    expect(linha.profissionalOriginalNome).toBe("Dra. Ana");
    expect(linha.motivoTrocaProfissional).toBe("Férias");
  });
});
