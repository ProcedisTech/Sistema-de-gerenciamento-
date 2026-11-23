import { describe, it, expect } from "vitest";
import * as barril from "./index";

describe("barril de auth", () => {
  it("exporta LoginForm", () => {
    expect(barril.LoginForm).toBeTypeOf("function");
  });

  it("não exporta os componentes apagados (R11)", () => {
    expect(Object.keys(barril)).toEqual(["LoginForm"]);
    expect(barril).not.toHaveProperty("AuthLoadingScreen");
    expect(barril).not.toHaveProperty("SessionConsentBanner");
    expect(barril).not.toHaveProperty("CookieConsent");
  });
});
