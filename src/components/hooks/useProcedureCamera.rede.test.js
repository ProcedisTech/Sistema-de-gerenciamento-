import { StrictMode, createElement } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useProcedureCamera } from "./useProcedureCamera.js";

// Rede de caracterização: grava o que o original faz (caixa-preta).
const CHAVES = [
  "EVALUATION_PHOTO_MAX",
  "photoModalOpen",
  "setPhotoModalOpen",
  "cameraError",
  "setCameraError",
  "isCameraStarting",
  "anamnesePhotoUrl",
  "setAnamnesePhotoUrl",
  "anamnesePhotoBlob",
  "setAnamnesePhotoBlob",
  "anamnesePhotoMeta",
  "setAnamnesePhotoMeta",
  "photoPreviewUrl",
  "photoPreviewBlob",
  "videoReady",
  "videoRef",
  "evaluationCapturedPhotos",
  "setEvaluationCapturedPhotos",
  "evaluationSelectedPhotoIndex",
  "setEvaluationSelectedPhotoIndex",
  "openPhotoModal",
  "closePhotoModal",
  "retakePhoto",
  "capturePhoto",
  "confirmPhoto",
  "uploadPhotoFiles",
  "stopCamera",
  "procedureCapturedPhotos",
  "setProcedureCapturedPhotos",
  "resetProcedureCapturedPhotos",
  "resetEvaluationPhotos",
  "uploadProcedureFiles",
  "procedureFotoCategoria",
  "setProcedureFotoCategoria",
  "removeProcedurePhoto",
  "removeEvaluationPhoto",
  "replaceProcedureCapturedPhotoAt",
  "replaceEvaluationCapturedPhotoAt",
  "preferredFacing",
  "toggleCameraFacing",
];

function props(extra) {
  return {
    currentStep: 3,
    journeyId: "j-1",
    setJourneyId: vi.fn(),
    selectedPatientCpf: "123",
    cpf: "123",
    setPatients: vi.fn(),
    isProcedimentoMode: false,
    ...extra,
  };
}
const png = (nome) => new File(["a"], nome, { type: "image/png" });
const envStrict = ({ children }) => createElement(StrictMode, null, children);
function fluxo() {
  const faixas = [{ stop: vi.fn() }, { stop: vi.fn() }];
  return { faixas, stream: { getTracks: () => faixas } };
}

let midiaOriginal;
let seq;
beforeEach(() => {
  midiaOriginal = navigator.mediaDevices;
  seq = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:u${++seq}`);
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: midiaOriginal,
  });
});
function comMidia(gum) {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: gum },
  });
}
function comCanvas(canv) {
  const orig = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((t) =>
    t === "canvas" ? canv : orig(t),
  );
}

describe("useProcedureCamera (rede)", () => {
  it("objeto devolvido: as 40 chaves na ordem, valores iniciais e funções", () => {
    const { result } = renderHook(() => useProcedureCamera(props()));
    const c = result.current;
    expect(Object.keys(c)).toEqual(CHAVES);
    expect(c.EVALUATION_PHOTO_MAX).toBe(100);
    expect(c.photoModalOpen).toBe(false);
    expect(c.cameraError).toBe("");
    expect(c.isCameraStarting).toBe(false);
    expect(c.anamnesePhotoUrl).toBeUndefined();
    expect(c.anamnesePhotoBlob).toBeUndefined();
    expect(c.anamnesePhotoMeta).toBeUndefined();
    expect(c.photoPreviewUrl).toBeUndefined();
    expect(c.photoPreviewBlob).toBeUndefined();
    expect(c.videoReady).toBe(false);
    expect(c.videoRef).toEqual({ current: undefined });
    expect(c.evaluationCapturedPhotos).toEqual([]);
    expect(c.evaluationSelectedPhotoIndex).toBeUndefined();
    expect(c.procedureCapturedPhotos).toEqual([]);
    expect(c.procedureFotoCategoria).toBe("antes");
    expect(c.preferredFacing).toBe("environment");
    const funcoes = CHAVES.filter((k) => typeof c[k] === "function");
    expect(funcoes).toHaveLength(24);
  });

  it("openPhotoModal: abre, limpa erro e prévia; câmera pede facingMode ideal 'environment', liga o vídeo e marca pronto", async () => {
    const { stream } = fluxo();
    const gum = vi.fn().mockResolvedValue(stream);
    comMidia(gum);
    const video = {
      play: vi.fn().mockResolvedValue(undefined),
      srcObject: "ini",
    };
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => {
      result.current.videoRef.current = video;
      result.current.setCameraError("velho");
    });
    act(() => result.current.openPhotoModal());
    expect(result.current.photoModalOpen).toBe(true);
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    expect(gum).toHaveBeenCalledTimes(1);
    expect(gum).toHaveBeenCalledWith({
      video: { facingMode: { ideal: "environment" } },
    });
    expect(video.srcObject).toBe(stream);
    expect(video.play).toHaveBeenCalledTimes(1);
    expect(result.current.cameraError).toBe("");
    expect(result.current.isCameraStarting).toBe(false);
    expect(result.current.photoPreviewUrl).toBeUndefined();
    expect(result.current.photoPreviewBlob).toBeUndefined();
  });

  it("sem elemento de vídeo a câmera mesmo assim fica pronta", async () => {
    comMidia(vi.fn().mockResolvedValue(fluxo().stream));
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    expect(result.current.videoRef.current).toBeUndefined();
  });

  it("alternar a câmera: reinicia com 'user', para as trilhas anteriores e volta a 'environment' ao confirmar", async () => {
    const a = fluxo();
    const b = fluxo();
    const gum = vi
      .fn()
      .mockResolvedValueOnce(a.stream)
      .mockResolvedValue(b.stream);
    comMidia(gum);
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    act(() => result.current.toggleCameraFacing());
    expect(result.current.preferredFacing).toBe("user");
    await waitFor(() => expect(gum).toHaveBeenCalledTimes(2));
    expect(gum.mock.calls[1][0]).toEqual({
      video: { facingMode: { ideal: "user" } },
    });
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([1, 1]);
    expect(b.faixas.map((f) => f.stop.mock.calls.length)).toEqual([0, 0]);
    act(() => result.current.toggleCameraFacing());
    expect(result.current.preferredFacing).toBe("environment");
  });

  it("primeira tentativa falha: tenta o outro lado (environment depois user)", async () => {
    const { stream } = fluxo();
    const gum = vi
      .fn()
      .mockRejectedValueOnce(new Error("x"))
      .mockResolvedValue(stream);
    comMidia(gum);
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    expect(gum.mock.calls.map((c) => c[0].video.facingMode.ideal)).toEqual([
      "environment",
      "user",
    ]);
    expect(result.current.cameraError).toBe("");
  });

  it("permissão negada nas duas tentativas: frase de permissão, não pronta, 'iniciando' desligado", async () => {
    const gum = vi
      .fn()
      .mockRejectedValue(
        Object.assign(new Error("n"), { name: "NotAllowedError" }),
      );
    comMidia(gum);
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.openPhotoModal());
    await waitFor(() =>
      expect(result.current.cameraError).toBe(
        "Permissao da camera negada. Ajuste as permissoes do navegador.",
      ),
    );
    expect(gum).toHaveBeenCalledTimes(2);
    expect(result.current.videoReady).toBe(false);
    expect(result.current.isCameraStarting).toBe(false);
  });

  it("outra falha: 'Nao foi possivel acessar a camera.'; sem mediaDevices: 'Seu navegador nao suporta camera.'", async () => {
    comMidia(vi.fn().mockRejectedValue(new Error("qualquer")));
    const a = renderHook(() => useProcedureCamera(props()));
    act(() => a.result.current.openPhotoModal());
    await waitFor(() =>
      expect(a.result.current.cameraError).toBe(
        "Nao foi possivel acessar a camera.",
      ),
    );
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: undefined,
    });
    const b = renderHook(() => useProcedureCamera(props()));
    act(() => b.result.current.openPhotoModal());
    expect(b.result.current.cameraError).toBe(
      "Seu navegador nao suporta camera.",
    );
    expect(b.result.current.videoReady).toBe(false);
  });

  it("StrictMode: abre uma câmera só; ao desmontar para as trilhas", async () => {
    const a = fluxo();
    const gum = vi.fn().mockResolvedValue(a.stream);
    comMidia(gum);
    const { result, unmount } = renderHook(() => useProcedureCamera(props()), {
      wrapper: envStrict,
    });
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    expect(gum).toHaveBeenCalledTimes(1);
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([0, 0]);
    unmount();
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([1, 1]);
  });

  it("stopCamera: para as trilhas, zera o vídeo e a prontidão; sem câmera ligada não faz nada", async () => {
    const a = fluxo();
    comMidia(vi.fn().mockResolvedValue(a.stream));
    const video = {
      play: vi.fn().mockResolvedValue(undefined),
      srcObject: null,
    };
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.stopCamera());
    act(() => {
      result.current.videoRef.current = video;
    });
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    act(() => result.current.stopCamera());
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([1, 1]);
    expect(video.srcObject).toBeUndefined();
    expect(result.current.videoReady).toBe(false);
    act(() => result.current.stopCamera());
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([1, 1]);
  });

  it("limite: com 100 fotos de avaliação o modal não abre e avisa; no modo procedimento conta as do procedimento", () => {
    const a = renderHook(() => useProcedureCamera(props()));
    act(() =>
      a.result.current.setEvaluationCapturedPhotos(
        Array.from({ length: 100 }, (_, i) => ({ url: `u${i}` })),
      ),
    );
    act(() => a.result.current.openPhotoModal());
    expect(a.result.current.photoModalOpen).toBe(false);
    expect(a.result.current.cameraError).toBe("Limite de 100 fotos atingido.");

    const b = renderHook(() =>
      useProcedureCamera(props({ isProcedimentoMode: true })),
    );
    act(() =>
      b.result.current.setEvaluationCapturedPhotos(
        Array.from({ length: 100 }, (_, i) => ({ url: `u${i}` })),
      ),
    );
    comMidia(vi.fn().mockResolvedValue(fluxo().stream));
    act(() => b.result.current.openPhotoModal());
    expect(b.result.current.photoModalOpen).toBe(true);
    act(() =>
      b.result.current.setProcedureCapturedPhotos(
        Array.from({ length: 100 }, (_, i) => ({ url: `p${i}` })),
      ),
    );
    act(() => b.result.current.setPhotoModalOpen(false));
    act(() => b.result.current.openPhotoModal());
    expect(b.result.current.photoModalOpen).toBe(false);
    expect(b.result.current.cameraError).toBe("Limite de 100 fotos atingido.");
  });

  it("capturePhoto: desenha no canvas do tamanho do vídeo (padrão 640x480), toBlob jpeg 0.92, prévia com URL do blob; sem vídeo ou sem contexto não faz nada", () => {
    const ctx = { drawImage: vi.fn() };
    const canv = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ctx),
      toBlob: vi.fn((cb) => cb(new Blob(["x"], { type: "image/jpeg" }))),
    };
    comCanvas(canv);
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.capturePhoto());
    expect(canv.toBlob).not.toHaveBeenCalled();
    act(() => {
      result.current.videoRef.current = { videoWidth: 800, videoHeight: 600 };
    });
    act(() => result.current.capturePhoto());
    expect(canv.getContext).toHaveBeenCalledWith("2d");
    expect(canv.width).toBe(0);
    expect(canv.height).toBe(0);
    expect(ctx.drawImage).toHaveBeenCalledWith(
      result.current.videoRef.current,
      0,
      0,
      800,
      600,
    );
    expect(canv.toBlob.mock.calls[0].slice(1)).toEqual(["image/jpeg", 0.92]);
    expect(result.current.photoPreviewUrl).toBe("blob:u1");
    expect(result.current.photoPreviewBlob).toBeInstanceOf(Blob);
    // novo quadro revoga a prévia anterior
    act(() => result.current.capturePhoto());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:u1");
    expect(result.current.photoPreviewUrl).toBe("blob:u2");

    canv.getContext.mockReturnValue(null);
    canv.toBlob.mockClear();
    act(() => result.current.capturePhoto());
    expect(canv.toBlob).not.toHaveBeenCalled();
    canv.getContext.mockReturnValue(ctx);
    act(() => {
      result.current.videoRef.current = { videoWidth: 0, videoHeight: 0 };
    });
    act(() => result.current.capturePhoto());
    expect(ctx.drawImage).toHaveBeenLastCalledWith(
      result.current.videoRef.current,
      0,
      0,
      640,
      480,
    );
    expect(canv.width).toBe(0);
    expect(canv.height).toBe(0);
  });

  it("toBlob sem blob não cria prévia; retakePhoto revoga e zera; closePhotoModal fecha, revoga e zera", () => {
    const canv = {
      getContext: vi.fn(() => ({ drawImage: vi.fn() })),
      toBlob: vi.fn((cb) => cb(null)),
    };
    comCanvas(canv);
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => {
      result.current.videoRef.current = { videoWidth: 10, videoHeight: 10 };
    });
    act(() => result.current.capturePhoto());
    expect(result.current.photoPreviewUrl).toBeUndefined();
    canv.toBlob.mockImplementation((cb) => cb(new Blob(["x"])));
    act(() => result.current.capturePhoto());
    expect(result.current.photoPreviewUrl).toBe("blob:u1");
    act(() => result.current.retakePhoto());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:u1");
    expect(result.current.photoPreviewUrl).toBeNull();
    expect(result.current.photoPreviewBlob).toBeUndefined();
    act(() => result.current.capturePhoto());
    act(() => result.current.setPhotoModalOpen(true));
    act(() => result.current.closePhotoModal());
    expect(result.current.photoModalOpen).toBe(false);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:u2");
    expect(result.current.photoPreviewUrl).toBeNull();
    expect(result.current.photoPreviewBlob).toBeUndefined();
  });

  it("confirmPhoto (avaliação): guarda foto com meta camera/passo, copia a meta p/ anamnese, fecha o modal e volta a câmera traseira", () => {
    vi.useFakeTimers({ now: new Date("2026-05-01T10:00:00.000Z") });
    const { result } = renderHook(() =>
      useProcedureCamera(props({ currentStep: 3 })),
    );
    act(() => result.current.confirmPhoto()); // sem prévia: nada
    expect(result.current.evaluationCapturedPhotos).toEqual([]);
    const blob = new Blob(["x"]);
    const canv = {
      getContext: vi.fn(() => ({ drawImage: vi.fn() })),
      toBlob: vi.fn((cb) => cb(blob)),
    };
    comCanvas(canv);
    act(() => {
      result.current.videoRef.current = { videoWidth: 5, videoHeight: 5 };
    });
    act(() => result.current.capturePhoto());
    act(() => result.current.toggleCameraFacing());
    act(() => result.current.setPhotoModalOpen(true));
    act(() => result.current.confirmPhoto());
    const f = result.current.evaluationCapturedPhotos;
    expect(f).toHaveLength(1);
    expect(Object.keys(f[0])).toEqual(["url", "blob", "meta"]);
    expect(f[0].url).toBe("blob:u1");
    expect(f[0].blob).toBe(blob);
    expect(f[0].meta).toEqual({
      journeyId: "j-1",
      capturedAt: "2026-05-01T10:00:00.000Z",
      stepCaptured: 3,
      source: "camera",
    });
    expect(result.current.anamnesePhotoMeta).toEqual(f[0].meta);
    expect(result.current.photoPreviewUrl).toBeUndefined();
    expect(result.current.photoPreviewBlob).toBeUndefined();
    expect(result.current.photoModalOpen).toBe(false);
    expect(result.current.cameraError).toBe("");
    expect(result.current.preferredFacing).toBe("environment");
  });

  it("confirmPhoto no teto de fotos: avisa o limite e não guarda", () => {
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() =>
      result.current.setEvaluationCapturedPhotos(
        Array.from({ length: 100 }, (_, i) => ({ url: `u${i}` })),
      ),
    );
    act(() => result.current.confirmPhoto());
    expect(result.current.cameraError).toBe("Limite de 100 fotos atingido.");
    expect(result.current.evaluationCapturedPhotos).toHaveLength(100);
  });

  it("confirmPhoto (procedimento): entra na lista do procedimento com categoria normalizada e passo 4, espelha na anamnese, limpa prévia, para a câmera e fecha", async () => {
    vi.useFakeTimers({
      now: new Date("2026-05-01T10:00:00.000Z"),
      toFake: ["Date"],
    });
    const a = fluxo();
    comMidia(vi.fn().mockResolvedValue(a.stream));
    const blob = new Blob(["x"]);
    comCanvas({
      getContext: vi.fn(() => ({ drawImage: vi.fn() })),
      toBlob: vi.fn((cb) => cb(blob)),
    });
    const { result } = renderHook(() =>
      useProcedureCamera(props({ isProcedimentoMode: true, journeyId: "" })),
    );
    act(() => {
      result.current.videoRef.current = {
        videoWidth: 5,
        videoHeight: 5,
        play: vi.fn().mockResolvedValue(undefined),
      };
    });
    act(() => result.current.setProcedureFotoCategoria("MAPA"));
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    act(() => result.current.capturePhoto());
    act(() => result.current.confirmPhoto());
    const p = result.current.procedureCapturedPhotos;
    expect(p).toHaveLength(1);
    expect(p[0].url).toBe("blob:u1");
    expect(p[0].blob).toBe(blob);
    expect(p[0].meta).toMatchObject({
      capturedAt: "2026-05-01T10:00:00.000Z",
      stepCaptured: 4,
      source: "camera",
      categoria: "mapa",
    });
    expect(p[0].meta.journeyId).toMatch(/^jornada-[0-9a-z]+-[0-9a-z]+$/);
    expect(Object.keys(p[0].meta)).toEqual([
      "journeyId",
      "capturedAt",
      "stepCaptured",
      "source",
      "categoria",
    ]);
    expect(result.current.anamnesePhotoUrl).toBe("blob:u1");
    expect(result.current.anamnesePhotoBlob).toBe(blob);
    expect(result.current.anamnesePhotoMeta).toEqual(p[0].meta);
    expect(result.current.photoPreviewUrl).toBeNull();
    expect(result.current.photoPreviewBlob).toBeNull();
    expect(result.current.photoModalOpen).toBe(false);
    expect(result.current.evaluationCapturedPhotos).toEqual([]);
    expect(result.current.preferredFacing).toBe("environment");
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([1, 1]);
  });

  it("confirmPhoto (procedimento) no teto: avisa e não guarda; categoria desconhecida vira 'antes'", () => {
    const { result } = renderHook(() =>
      useProcedureCamera(props({ isProcedimentoMode: true, journeyId: "jj" })),
    );
    act(() => result.current.setProcedureFotoCategoria("lixo"));
    act(() => result.current.setPhotoPreviewUrl?.("x"));
    act(() => result.current.confirmPhoto());
    expect(result.current.procedureCapturedPhotos[0].meta).toMatchObject({
      journeyId: "jj",
      categoria: "antes",
    });
    act(() =>
      result.current.setProcedureCapturedPhotos(
        Array.from({ length: 100 }, (_, i) => ({ url: `p${i}` })),
      ),
    );
    act(() => result.current.confirmPhoto());
    expect(result.current.cameraError).toBe("Limite de 100 fotos atingido.");
    expect(result.current.procedureCapturedPhotos).toHaveLength(100);
  });

  it("uploadPhotoFiles: só imagens, meta 'upload' com nome (sem passo nem categoria), usa journeyId; vazio e nulo são ignorados", () => {
    vi.useFakeTimers({
      now: new Date("2026-05-01T10:00:00.000Z"),
      toFake: ["Date"],
    });
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => result.current.uploadPhotoFiles(null));
    act(() => result.current.uploadPhotoFiles([]));
    act(() =>
      result.current.uploadPhotoFiles([
        new File(["t"], "t.txt", { type: "text/plain" }),
      ]),
    );
    expect(result.current.evaluationCapturedPhotos).toEqual([]);
    act(() => result.current.uploadPhotoFiles([png("a.png"), png("b.png")]));
    const f = result.current.evaluationCapturedPhotos;
    expect(f).toHaveLength(2);
    expect(Object.keys(f[0])).toEqual(["url", "blob", "meta"]);
    expect(f[0].url).toBe("blob:u1");
    expect(f[1].url).toBe("blob:u2");
    expect(f[0].blob).toBeInstanceOf(File);
    expect(f[0].meta).toEqual({
      journeyId: "j-1",
      capturedAt: "2026-05-01T10:00:00.000Z",
      source: "upload",
      fileName: "a.png",
    });
    expect(result.current.cameraError).toBe("");
  });

  it("uploadPhotoFiles além do teto: corta em 100 e avisa quantas entraram; cheio avisa limite", () => {
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() =>
      result.current.uploadPhotoFiles(
        Array.from({ length: 110 }, (_, i) => png(`f${i}.png`)),
      ),
    );
    expect(result.current.evaluationCapturedPhotos).toHaveLength(100);
    expect(result.current.cameraError).toBe(
      "Foram adicionadas 100 fotos. Limite de 100 atingido.",
    );
    act(() => result.current.uploadPhotoFiles([png("z.png")]));
    expect(result.current.evaluationCapturedPhotos).toHaveLength(100);
    expect(result.current.cameraError).toBe("Limite de 100 fotos atingido.");
    act(() =>
      result.current.setEvaluationCapturedPhotos(
        Array.from({ length: 95 }, (_, i) => ({ url: `u${i}` })),
      ),
    );
    act(() =>
      result.current.uploadPhotoFiles(
        Array.from({ length: 8 }, (_, i) => png(`g${i}.png`)),
      ),
    );
    expect(result.current.evaluationCapturedPhotos).toHaveLength(100);
    expect(result.current.cameraError).toBe(
      "Foram adicionadas 5 fotos. Limite de 100 atingido.",
    );
  });

  it("uploadProcedureFiles: categoria normalizada (padrão 'antes'), passo 4, nome, journeyId gerado quando falta; teto e aviso", () => {
    const { result } = renderHook(() =>
      useProcedureCamera(props({ isProcedimentoMode: true, journeyId: "" })),
    );
    act(() => result.current.uploadProcedureFiles(null));
    act(() =>
      result.current.uploadProcedureFiles([
        new File(["t"], "t.txt", { type: "text/plain" }),
      ]),
    );
    expect(result.current.procedureCapturedPhotos).toEqual([]);
    act(() => result.current.uploadProcedureFiles([png("a.png")], "DEPOIS"));
    act(() => result.current.uploadProcedureFiles([png("b.png")]));
    act(() => result.current.uploadProcedureFiles([png("c.png")], "xyz"));
    const p = result.current.procedureCapturedPhotos;
    expect(p.map((x) => x.meta.categoria)).toEqual([
      "depois",
      "antes",
      "antes",
    ]);
    expect(p.map((x) => x.meta.fileName)).toEqual(["a.png", "b.png", "c.png"]);
    expect(p[0].meta).toMatchObject({ stepCaptured: 4, source: "upload" });
    expect(p[0].meta.journeyId).toMatch(/^jornada-/);
    expect(p[0].url).toBe("blob:u1");
    expect(p[0].blob).toBeInstanceOf(File);
    act(() =>
      result.current.setProcedureCapturedPhotos(
        Array.from({ length: 99 }, (_, i) => ({ url: `p${i}` })),
      ),
    );
    act(() =>
      result.current.uploadProcedureFiles([png("d.png"), png("e.png")], "mapa"),
    );
    expect(result.current.procedureCapturedPhotos).toHaveLength(100);
    expect(result.current.cameraError).toBe(
      "Foram adicionadas 1 fotos. Limite de 100 atingido.",
    );
    act(() => result.current.uploadProcedureFiles([png("f.png")]));
    expect(result.current.cameraError).toBe("Limite de 100 fotos atingido.");
  });

  it("resets: agendam a revogação das URLs para 1 s depois e zeram a lista (e o índice da avaliação para null)", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() => {
      result.current.setEvaluationCapturedPhotos([
        { url: "blob:e1" },
        { url: "" },
      ]);
      result.current.setProcedureCapturedPhotos([{ url: "blob:p1" }]);
      result.current.setEvaluationSelectedPhotoIndex(2);
    });
    act(() => result.current.resetEvaluationPhotos());
    act(() => result.current.resetProcedureCapturedPhotos());
    expect(result.current.evaluationCapturedPhotos).toEqual([]);
    expect(result.current.procedureCapturedPhotos).toEqual([]);
    expect(result.current.evaluationSelectedPhotoIndex).toBeNull();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(999));
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(URL.revokeObjectURL.mock.calls).toEqual([["blob:e1"], ["blob:p1"]]);
  });

  it("removeProcedurePhoto: revoga a URL e tira o item; índice fora é ignorado", () => {
    const { result } = renderHook(() =>
      useProcedureCamera(props({ isProcedimentoMode: true })),
    );
    act(() =>
      result.current.setProcedureCapturedPhotos([
        { url: "a" },
        { url: "b" },
        { url: "c" },
      ]),
    );
    act(() => result.current.removeProcedurePhoto(1));
    expect(result.current.procedureCapturedPhotos.map((x) => x.url)).toEqual([
      "a",
      "c",
    ]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("b");
    act(() => {
      result.current.removeProcedurePhoto(-1);
      result.current.removeProcedurePhoto(9);
    });
    expect(result.current.procedureCapturedPhotos).toHaveLength(2);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it("removeEvaluationPhoto: revoga e tira o item; índice fora é ignorado", () => {
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() =>
      result.current.setEvaluationCapturedPhotos([
        { url: "a", meta: { m: 1 } },
        { url: "b", meta: {} },
      ]),
    );
    act(() => result.current.removeEvaluationPhoto(5));
    expect(result.current.evaluationCapturedPhotos).toHaveLength(2);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    act(() => result.current.removeEvaluationPhoto(0));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("a");
    expect(result.current.evaluationCapturedPhotos.map((x) => x.url)).toEqual([
      "b",
    ]);
  });

  it("removeEvaluationPhoto: espelho nos pacientes (setPatients) só acontece quando o atualizador roda na hora; observado dos dois jeitos", () => {
    // jeito 1: logo depois de definir a lista, o atualizador roda adiado e setPatients não é chamado
    const sp1 = vi.fn();
    const a = renderHook(() => useProcedureCamera(props({ setPatients: sp1 })));
    act(() =>
      a.result.current.setEvaluationCapturedPhotos([
        { url: "a" },
        { url: "b" },
      ]),
    );
    act(() => a.result.current.removeEvaluationPhoto(0));
    expect(a.result.current.evaluationCapturedPhotos).toHaveLength(1);
    expect(sp1).not.toHaveBeenCalled();
    // jeito 2: depois de uma remoção sem efeito, o atualizador roda na hora
    const sp2 = vi.fn();
    const b = renderHook(() =>
      useProcedureCamera(
        props({ setPatients: sp2, selectedPatientCpf: " 123 " }),
      ),
    );
    act(() =>
      b.result.current.setEvaluationCapturedPhotos([
        { url: "a", meta: { m: 1 }, blob: 1 },
        { url: "b", meta: {} },
      ]),
    );
    act(() => b.result.current.removeEvaluationPhoto(5));
    act(() => b.result.current.removeEvaluationPhoto(0));
    expect(sp2).toHaveBeenCalledTimes(1);
    expect(sp2.mock.calls[0]).toHaveLength(1);
    const sai = sp2.mock.calls[0][0]([
      { cpf: "123", nome: "x" },
      { cpf: "999" },
    ]);
    expect(sai).toEqual([
      {
        cpf: "123",
        nome: "x",
        evaluationCapturedPhotos: [{ url: "b", meta: {} }],
      },
      { cpf: "999" },
    ]);
  });

  it("replaceProcedureCapturedPhotoAt: mescla meta com annotated:true, mantém blob antigo, revoga URL trocada; sem URL ou índice fora, ignora", () => {
    const { result } = renderHook(() =>
      useProcedureCamera(props({ isProcedimentoMode: true })),
    );
    const blob = new Blob(["o"]);
    act(() =>
      result.current.setProcedureCapturedPhotos([
        { url: "o", blob, meta: { a: 1 } },
      ]),
    );
    act(() =>
      result.current.replaceProcedureCapturedPhotoAt(0, { meta: { b: 2 } }),
    );
    act(() => result.current.replaceProcedureCapturedPhotoAt(7, { url: "x" }));
    expect(result.current.procedureCapturedPhotos[0].url).toBe("o");
    act(() =>
      result.current.replaceProcedureCapturedPhotoAt(0, {
        url: "n",
        meta: { b: 2 },
      }),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("o");
    expect(result.current.procedureCapturedPhotos[0]).toEqual({
      url: "n",
      blob,
      meta: { a: 1, b: 2, annotated: true },
    });
    act(() =>
      result.current.replaceProcedureCapturedPhotoAt(0, {
        url: "n",
        blob: null,
      }),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(result.current.procedureCapturedPhotos[0].blob).toBe(blob);
  });

  it("replaceEvaluationCapturedPhotoAt: preenche as chaves de apoio com os padrões; sem entrada ou índice fora, ignora", () => {
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() =>
      result.current.setEvaluationCapturedPhotos([
        { url: "o", meta: { v: "f" } },
      ]),
    );
    act(() => result.current.replaceEvaluationCapturedPhotoAt(0, null));
    act(() => result.current.replaceEvaluationCapturedPhotoAt(4, { url: "x" }));
    expect(result.current.evaluationCapturedPhotos).toEqual([
      { url: "o", meta: { v: "f" } },
    ]);
    act(() =>
      result.current.replaceEvaluationCapturedPhotoAt(0, {
        url: "nova",
        isAnnotated: true,
        meta: { k: 1 },
      }),
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("o");
    expect(result.current.evaluationCapturedPhotos[0]).toEqual({
      url: "nova",
      meta: { v: "f", k: 1, annotated: true },
      isAnnotated: true,
      blob: null,
      cleanBlob: null,
      cleanUrl: "nova",
      pontos: [],
      mapaOverlay: null,
      procedimentosMapeados: [],
      uploaded: false,
      id: null,
      fotoId: null,
    });
  });

  it("replaceEvaluationCapturedPhotoAt: atualização parcial mantém URL e não revoga; id/fotoId se espelham; isAnnotated deduz dos pontos", () => {
    const { result } = renderHook(() => useProcedureCamera(props()));
    act(() =>
      result.current.setEvaluationCapturedPhotos([
        { url: "o", pontos: [{ id: 1 }] },
      ]),
    );
    act(() =>
      result.current.replaceEvaluationCapturedPhotoAt(0, {
        uploaded: true,
        fotoId: "F",
      }),
    );
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    const f = result.current.evaluationCapturedPhotos[0];
    expect(f).toMatchObject({
      url: "o",
      uploaded: true,
      id: "F",
      fotoId: "F",
      isAnnotated: true,
      pontos: [{ id: 1 }],
      cleanUrl: "o",
    });
    expect(f.meta).toEqual({});
  });

  it("efeito: fechar o modal para a câmera (limpeza) e a câmera só liga com o modal aberto", async () => {
    const a = fluxo();
    const gum = vi.fn().mockResolvedValue(a.stream);
    comMidia(gum);
    const { result } = renderHook(() => useProcedureCamera(props()));
    await act(async () => {});
    expect(gum).not.toHaveBeenCalled();
    act(() => result.current.openPhotoModal());
    await waitFor(() => expect(result.current.videoReady).toBe(true));
    act(() => result.current.closePhotoModal());
    expect(a.faixas.map((f) => f.stop.mock.calls.length)).toEqual([1, 1]);
    expect(result.current.videoReady).toBe(false);
  });
});
