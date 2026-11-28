import { describe, expect, it } from "vitest";
import { Step1CheckIn } from "./Step1CheckIn.jsx";
import { Step3Evaluation } from "./Step3Evaluation.jsx";
import { useJourneyState } from "../hooks/useJourneyState.js";

describe("rede · jornada", () => {
  it("o check-in, a avaliação e o estado existem", () => {
    expect(Step1CheckIn).toBeTruthy();
    expect(Step3Evaluation).toBeTruthy();
    expect(typeof useJourneyState).toBe("function");
  });
});
