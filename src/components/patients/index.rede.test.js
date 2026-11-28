import { describe, expect, it } from "vitest";
import * as barril from "./index.js";

describe("rede · barril de pacientes", () => {
  it("reexporta a lista, a visão e a ficha", () => {
    expect(typeof barril.PatientsView).toBe("function");
    expect(typeof barril.PatientsListView).toBe("function");
    expect(typeof barril.PatientProfileView).toBe("function");
  });
});
