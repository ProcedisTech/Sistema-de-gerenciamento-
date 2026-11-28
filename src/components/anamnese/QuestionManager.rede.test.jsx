import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuestionManager } from "./QuestionManager.jsx";

describe("rede · perguntas da anamnese", () => {
  it("monta o gerenciador", () => {
    const { container } = render(<QuestionManager />);
    expect(container.firstChild).toBeTruthy();
  });
});
