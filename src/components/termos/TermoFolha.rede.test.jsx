import { describe, expect, it } from "vitest";
import { TermoFolha } from "./TermoFolha.jsx";

describe("rede · folha do termo", () => {
  it("a folha é uma função", () => {
    expect(typeof TermoFolha).toBe("function");
  });
});
