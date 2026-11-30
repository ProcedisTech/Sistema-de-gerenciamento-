import { describe, expect, it } from "vitest";
import * as barril from "./index.js";
import * as origem from "./ProcedureCameraWidget.jsx";

describe("canvas/index: reexportes", () => {
  it("exporta so os nomes esperados", () => {
    expect(Object.keys(barril).sort()).toEqual(["ProcedureCameraWidget"]);
    expect(Object.keys(barril)).not.toContain("default");
  });

  it("cada nome e o mesmo objeto do modulo de origem", () => {
    expect(typeof barril.ProcedureCameraWidget).toBe("function");
    expect(barril.ProcedureCameraWidget).toBe(origem.ProcedureCameraWidget);
  });
});
