import { createElement, StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  useAlertasClinicos,
  clearResumoClinicoCache,
} from "./useAlertasClinicos.js";

vi.mock("../services/api", () => ({
  perfilClinicoApi: {
    resumo: vi.fn(),
  },
}));

import { perfilClinicoApi } from "../services/api";

function Embrulho({ children }) {
  return createElement(StrictMode, null, children);
}

describe("useAlertasClinicos", () => {
  beforeEach(() => {
    clearResumoClinicoCache();
    perfilClinicoApi.resumo.mockReset();
    perfilClinicoApi.resumo.mockResolvedValue({
      temVigente: true,
      vigenteEm: "2026-11-26",
    });
  });

  it("com paciente, o resumo deixa de estar em loading", async () => {
    const { result } = renderHook(() => useAlertasClinicos("pac-resumo"), {
      wrapper: Embrulho,
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.resumo.temVigente).toBe(true);
  });
});
