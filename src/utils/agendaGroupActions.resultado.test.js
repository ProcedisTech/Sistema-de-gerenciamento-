import { describe, expect, it } from "vitest";
import { resolveActionAppointments } from "./agendaGroupActions";

describe("resolveActionAppointments", () => {
  it("alvo único devolve o agendamento", () => {
    const agendamento = { id: "ag-1" };
    expect(
      resolveActionAppointments({ kind: "single", appointment: agendamento }),
    ).toEqual([agendamento]);
  });

  it("alvo único sem agendamento devolve lista vazia", () => {
    expect(resolveActionAppointments({ kind: "single" })).toEqual([]);
    expect(
      resolveActionAppointments({ kind: "single", appointment: null }),
    ).toEqual([]);
  });
});
