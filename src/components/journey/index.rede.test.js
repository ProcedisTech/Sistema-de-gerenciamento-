import { describe, expect, it } from "vitest";
import {
  Step1CheckIn,
  Step2Anamnese,
  Step3Evaluation,
  Step5Finalization,
} from "./index.js";

describe("rede · barril da jornada", () => {
  it("reexporta os quatro passos dele", () => {
    expect(Step1CheckIn).toBeTruthy();
    expect(Step2Anamnese).toBeTruthy();
    expect(Step3Evaluation).toBeTruthy();
    expect(Step5Finalization).toBeTruthy();
  });
});
