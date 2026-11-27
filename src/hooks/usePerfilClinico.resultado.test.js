import { describe, expect, it } from "vitest";
import { mapGetToState } from "./usePerfilClinico.js";

describe("mapGetToState", () => {
  it("usa o código como id quando o id do catálogo falta", () => {
    const estado = mapGetToState({
      alergias: [{ codigo: "dipirona", nome: "Dipirona" }],
    });

    expect(estado.alergias[0].id).toBe("dipirona");
    expect(estado.alergias[0].usoContinuo).toBe(true);
  });
});
