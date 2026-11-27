import { createElement, StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useTermosPendentes } from "./useTermosPendentes.js";

vi.mock("../services/api", () => ({
  termosApi: {
    resolver: vi.fn(),
  },
}));

import { termosApi } from "../services/api";

function Embrulho({ children }) {
  return createElement(StrictMode, null, children);
}

describe("useTermosPendentes", () => {
  beforeEach(() => {
    termosApi.resolver.mockReset();
  });

  it("sem paciente, a lista fica vazia e a resolução não é chamada", async () => {
    const { result } = renderHook(() => useTermosPendentes(null), {
      wrapper: Embrulho,
    });

    await waitFor(() => {
      expect(result.current.pendentes).toEqual([]);
    });
    expect(result.current.isLoading).toBe(false);
    expect(termosApi.resolver).not.toHaveBeenCalled();
  });
});
