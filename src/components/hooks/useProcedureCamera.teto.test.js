import { createElement, StrictMode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useProcedureCamera } from "./useProcedureCamera.js";

function envoltorio({ children }) {
  return createElement(StrictMode, null, children);
}

function props(extra) {
  return {
    currentStep: 3,
    journeyId: "jornada-teste",
    setJourneyId: vi.fn(),
    selectedPatientCpf: "12345678901",
    cpf: "12345678901",
    setPatients: vi.fn(),
    isProcedimentoMode: false,
    ...extra,
  };
}

function foto(indice) {
  return { url: "blob:foto-" + indice, blob: new Blob(["f"]), meta: {} };
}

describe("useProcedureCamera · teto, falha e captura", () => {
  const midiaOriginal = navigator.mediaDevices;

  function semCamera(midia) {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: midia,
    });
  }
  afterEach(() => {
    vi.restoreAllMocks();
    if (midiaOriginal) {
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: midiaOriginal,
      });
    }
  });

  it("com 100 fotos o modal não abre e avisa o teto", async () => {
    const { result } = renderHook(() => useProcedureCamera(props()), {
      wrapper: envoltorio,
    });
    act(() => {
      result.current.setEvaluationCapturedPhotos(
        Array.from({ length: 100 }, (_, i) => foto(i)),
      );
    });
    act(() => {
      result.current.openPhotoModal();
    });
    await waitFor(() => {
      expect(result.current.cameraError).toBe("Limite de 100 fotos atingido.");
    });
    expect(result.current.photoModalOpen).toBe(false);
  });

  it("sem getUserMedia avisa que o navegador não suporta câmera", async () => {
    semCamera({});
    const { result } = renderHook(() => useProcedureCamera(props()), {
      wrapper: envoltorio,
    });
    act(() => {
      result.current.openPhotoModal();
    });
    await waitFor(() => {
      expect(result.current.cameraError).toBe(
        "Seu navegador nao suporta camera.",
      );
    });
  });

  it("NotAllowedError e outra falha usam as frases da descrição", async () => {
    const pedir = vi.fn().mockRejectedValue({ name: "NotAllowedError" });
    semCamera({ getUserMedia: pedir });
    const negado = renderHook(() => useProcedureCamera(props()), {
      wrapper: envoltorio,
    });
    act(() => {
      negado.result.current.openPhotoModal();
    });
    await waitFor(() => {
      expect(negado.result.current.cameraError).toBe(
        "Permissao da camera negada. Ajuste as permissoes do navegador.",
      );
    });
    negado.unmount();

    const outra = vi.fn().mockRejectedValue(new Error("ocupada"));
    semCamera({ getUserMedia: outra });
    const falha = renderHook(() => useProcedureCamera(props()), {
      wrapper: envoltorio,
    });
    act(() => {
      falha.result.current.openPhotoModal();
    });
    await waitFor(() => {
      expect(falha.result.current.cameraError).toBe(
        "Nao foi possivel acessar a camera.",
      );
    });
  });

  it("captura pede jpeg com qualidade 0,92", async () => {
    const toBlob = vi.fn((callback, tipo, qualidade) => {
      expect(tipo).toBe("image/jpeg");
      expect(qualidade).toBe(0.92);
      callback(new Blob(["jpg"], { type: "image/jpeg" }));
    });
    const criar = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag) => {
      if (tag !== "canvas") return criar(tag);
      return {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage() {} }),
        toBlob,
      };
    });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:previa");
    const { result } = renderHook(() => useProcedureCamera(props()), {
      wrapper: envoltorio,
    });
    result.current.videoRef.current = { videoWidth: 640, videoHeight: 480 };
    await act(async () => {
      result.current.capturePhoto();
    });
    await waitFor(() => {
      expect(toBlob).toHaveBeenCalled();
    });
  });

  it("categoria fora do conjunto cai em antes e o envio além do teto avisa", async () => {
    const { result } = renderHook(() => useProcedureCamera(props()), {
      wrapper: envoltorio,
    });
    const arquivo = new File(["a"], "a.png", { type: "image/png" });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:envio");
    act(() => {
      result.current.uploadProcedureFiles(
        [arquivo, arquivo],
        "categoria-inexistente",
      );
    });
    await waitFor(() => {
      expect(result.current.procedureCapturedPhotos).toHaveLength(2);
    });
    expect(result.current.procedureCapturedPhotos[0].meta.categoria).toBe(
      "antes",
    );

    act(() => {
      result.current.setEvaluationCapturedPhotos(
        Array.from({ length: 99 }, (_, i) => foto(i)),
      );
    });
    const tres = [arquivo, arquivo, arquivo];
    act(() => {
      result.current.uploadPhotoFiles(tres);
    });
    await waitFor(() => {
      expect(result.current.cameraError).toBe(
        "Foram adicionadas 1 fotos. Limite de 100 atingido.",
      );
    });
    expect(result.current.evaluationCapturedPhotos).toHaveLength(100);
  });
});
