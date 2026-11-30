import { describe, expect, it } from "vitest";
import { mapBackendPatient } from "./patientMapping";

const CAMPOS = [
  "anamnesePendente",
  "inativadoEm",
  "inativadoPorNome",
  "motivoInativacao",
];
const TABELA = [
  [{}, [false, null, "", ""]],
  [
    {
      anamnesePendente: true,
      inativadoEm: "2026-01-02",
      inativadoPorNome: "A",
      motivoInativacao: "M",
    },
    [true, "2026-01-02", "A", "M"],
  ],
  [{ anamnesePendente: false }, [false, null, "", ""]],
  [{ anamnesePendente: "true" }, [false, null, "", ""]],
  [{ anamnesePendente: 1 }, [false, null, "", ""]],
  [
    {
      anamnese_pendente: true,
      inativado_em: "2026-01-02",
      inativado_por_nome: "B",
      motivo_inativacao: "N",
    },
    [false, "2026-01-02", "B", "N"],
  ],
  [
    {
      inativadoEm: "  2026-01-02T10:00:00Z  ",
      inativadoPorNome: "  C  ",
      motivoInativacao: "  D  ",
    },
    [false, "2026-01-02T10:00:00Z", "C", "D"],
  ],
  [
    {
      inativadoEm: null,
      inativadoPorNome: null,
      motivoInativacao: null,
      anamnesePendente: null,
    },
    [false, null, "", ""],
  ],
  [
    { inativadoEm: "", inativadoPorNome: "", motivoInativacao: "" },
    [false, null, "", ""],
  ],
  [
    { inativadoEm: 5, inativadoPorNome: 7, motivoInativacao: 9 },
    [false, "5", "7", "9"],
  ],
  [{ inativadoEm: "X", inativado_em: "Y" }, [false, "X", "", ""]],
];

describe("mapBackendPatient · quatro campos de inativação (rede)", () => {
  it.each(TABELA)("entrada %j", (entrada, esperado) => {
    const p = mapBackendPatient({ id: "1", ...entrada });
    expect(CAMPOS.map((c) => p[c])).toEqual(esperado);
  });

  it("o objeto tem 61 chaves e os quatro campos existem", () => {
    const chaves = Object.keys(mapBackendPatient({ id: "1" }));
    expect(chaves).toHaveLength(61);
    for (const c of CAMPOS) expect(chaves).toContain(c);
  });
});
