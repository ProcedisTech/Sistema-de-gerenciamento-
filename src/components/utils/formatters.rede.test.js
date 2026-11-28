import { describe, expect, it, vi } from "vitest";
import {
  calculateAgeFromISODate,
  generateJourneyId,
  getPatientInitials,
  maskCPF,
  maskRG,
  normalizeCpf,
  normalizeTelefone,
} from "./formatters";

describe("rede · máscaras e identificadores", () => {
  it("máscara o CPF e o RG à medida que os dígitos entram", () => {
    expect(maskCPF("52998224725")).toBe("529.982.247-25");
    expect(maskCPF("123")).toBe("123");
    expect(maskCPF("1234")).toBe("123.4");
    expect(maskCPF("123456789")).toBe("123.456.789");
    expect(maskCPF("1234567890")).toBe("123.456.789-0");
    expect(maskCPF("123456789012")).toBe("123.456.789-01");
    expect(maskCPF("")).toBe("");
    expect(() => maskCPF(null)).toThrow(TypeError);
    expect(maskRG("123")).toBe("12.3");
    expect(maskRG("123456789")).toBe("12.345.678-9");
    expect(maskRG("123456789012")).toBe("12.345.678-9");
    expect(maskRG("")).toBe("");
    expect(() => maskRG(null)).toThrow(TypeError);
  });

  it("fica só com os dígitos do CPF e do telefone", () => {
    expect(normalizeCpf("529.982.247-25")).toBe("52998224725");
    expect(normalizeCpf(null)).toBe("");
    expect(normalizeTelefone("(11) 98888-7777")).toBe("11988887777");
    expect(normalizeTelefone(null)).toBe("");
  });

  it("iniciais de até dois nomes, senão P", () => {
    expect(getPatientInitials("Ana Paula Silva")).toBe("AP");
    expect(getPatientInitials("ana")).toBe("A");
    expect(getPatientInitials("José Maria")).toBe("JM");
    expect(getPatientInitials("Ana-Paula Souza")).toBe("AS");
    expect(getPatientInitials("  ")).toBe("P");
    expect(getPatientInitials(null)).toBe("P");
  });

  it("idade no calendário e identificador da jornada", () => {
    expect(calculateAgeFromISODate("1990-05-01", "2026-11-28")).toBe(36);
    expect(calculateAgeFromISODate("1990-12-01", "2026-11-28")).toBe(35);
    expect(calculateAgeFromISODate("", "2026-11-28")).toBe("");
    vi.stubGlobal("crypto", {});
    expect(generateJourneyId()).toMatch(/^journey_/);
    vi.stubGlobal("crypto", { randomUUID: () => "" });
    expect(generateJourneyId()).toBe("");
    vi.stubGlobal("crypto", { randomUUID: () => "abc-uuid" });
    expect(generateJourneyId()).toBe("abc-uuid");
    vi.unstubAllGlobals();
  });
});
