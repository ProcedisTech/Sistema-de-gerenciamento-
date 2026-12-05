// Rede caixa-preta: confirmPhoto na avaliação com a câmera ligada.
import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useProcedureCamera } from "./useProcedureCamera.js";

describe("useProcedureCamera — confirmar foto de avaliação", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete navigator.mediaDevices;
  });

  it("fechar o modal solta o vídeo e mantém o aviso de erro", () => {
    const { result } = renderHook(() =>
      useProcedureCamera({ setPatients: vi.fn() }),
    );
    const video = { srcObject: "algo" };
    result.current.videoRef.current = video;
    act(() => result.current.setCameraError("aviso"));
    act(() => result.current.closePhotoModal());

    expect(video.srcObject).toBeUndefined();
    expect(result.current.cameraError).toBe("aviso");
  });

  it("espelha url e blob na anamnese, para a câmera e não mexe no índice selecionado", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:u1");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const trilha = { stop: vi.fn() };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [trilha] }),
      },
    });
    const criar = document.createElement.bind(document);
    const blob = new Blob(["x"]);
    vi.spyOn(document, "createElement").mockImplementation((tag) =>
      tag === "canvas"
        ? { getContext: () => ({ drawImage() {} }), toBlob: (cb) => cb(blob) }
        : criar(tag),
    );
    const video = {
      videoWidth: 5,
      videoHeight: 5,
      play: () => Promise.resolve(),
    };
    const setPatients = vi.fn();
    const { result } = renderHook(() =>
      useProcedureCamera({
        currentStep: 3,
        journeyId: "j",
        setPatients,
        isProcedimentoMode: false,
      }),
    );
    result.current.videoRef.current = video;
    act(() => result.current.setEvaluationSelectedPhotoIndex(0));
    await act(async () => result.current.openPhotoModal());
    act(() => result.current.capturePhoto());
    act(() => result.current.confirmPhoto());

    expect(result.current.anamnesePhotoUrl).toBe("blob:u1");
    expect(result.current.anamnesePhotoBlob).toBe(blob);
    expect(result.current.evaluationSelectedPhotoIndex).toBe(0);
    expect(trilha.stop).toHaveBeenCalledTimes(1);
    expect(video.srcObject).toBeUndefined();
    expect(result.current.videoReady).toBe(false);
    expect(setPatients).not.toHaveBeenCalled();
  });

  describe("capturePhoto · falhas", () => {
    const MSG_FOTO = "Não foi possível gerar a foto. Tente de novo.";
    const montar = (canvas, video = { videoWidth: 5, videoHeight: 5 }) => {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:u");
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
      const criar = document.createElement.bind(document);
      vi.spyOn(document, "createElement").mockImplementation((tag) =>
        tag === "canvas" ? canvas : criar(tag),
      );
      const hook = renderHook(() => useProcedureCamera({ setPatients: vi.fn() }));
      hook.result.current.videoRef.current = video;
      return hook.result;
    };

    it("sem vídeo avisa", () => {
      const result = montar({}, null);
      act(() => result.current.capturePhoto());
      expect(result.current.cameraError).toBe(MSG_FOTO);
    });

    it("sem contexto 2d avisa", () => {
      const result = montar({ getContext: () => null });
      act(() => result.current.capturePhoto());
      expect(result.current.cameraError).toBe(MSG_FOTO);
    });

    it("blob nulo avisa e sucesso seguinte limpa o aviso", () => {
      let blob = null;
      const result = montar({
        getContext: () => ({ drawImage() {} }),
        toBlob: (cb) => cb(blob),
      });
      act(() => result.current.capturePhoto());
      expect(result.current.cameraError).toBe(MSG_FOTO);
      blob = new Blob(["x"]);
      act(() => result.current.capturePhoto());
      expect(result.current.cameraError).toBe("");
    });
  });
});
