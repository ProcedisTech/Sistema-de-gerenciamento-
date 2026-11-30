import { describe, expect, it } from "vitest";
import * as barrel from "./index.js";
import { AuditoriaView } from "./AuditoriaView";
import { ConfiguracoesView } from "./ConfiguracoesView";
import { GestaoUsuariosView } from "./GestaoUsuariosView";
import { PacientesInativadosPanel } from "./PacientesInativadosPanel";

describe("configuracoes/index (rede)", () => {
  it("exporta exatamente o conjunto de nomes", () => {
    expect(Object.keys(barrel).sort()).toEqual([
      "AuditoriaView",
      "ConfiguracoesView",
      "GestaoUsuariosView",
      "PacientesInativadosPanel",
    ]);
  });

  it("cada nome e o mesmo valor do modulo de origem", () => {
    expect(barrel.AuditoriaView).toBe(AuditoriaView);
    expect(barrel.ConfiguracoesView).toBe(ConfiguracoesView);
    expect(barrel.GestaoUsuariosView).toBe(GestaoUsuariosView);
    expect(barrel.PacientesInativadosPanel).toBe(PacientesInativadosPanel);
  });
});
