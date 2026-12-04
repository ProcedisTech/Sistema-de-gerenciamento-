// Câmera ligada à toa: o getUserMedia que só responde depois de o modal fechar, a tela sair ou a câmera ser trocada.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useProcedureCamera } from "./useProcedureCamera.js";

let pedidos;
let getUserMedia;

function fluxo() {
  const trilhas = [{ stop: vi.fn() }, { stop: vi.fn() }];
  return { trilhas, stream: { getTracks: () => trilhas } };
}
const paradas = (f) => f.trilhas.map((t) => t.stop.mock.calls.length);
const assentar = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
async function aceitar(i, f) {
  pedidos[i].aceitar(f.stream);
  await assentar();
}
async function recusar(i, name = "OverconstrainedError") {
  pedidos[i].recusar(Object.assign(new Error("x"), { name }));
  await assentar();
}
const lado = (i) => getUserMedia.mock.calls[i][0].video.facingMode.ideal;
const novoVideo = () => ({ play: vi.fn(() => Promise.resolve()) });

function abrirModal(video = novoVideo()) {
  const h = renderHook(() =>
    useProcedureCamera({ currentStep: 3, journeyId: "j", setPatients: vi.fn(), isProcedimentoMode: false }),
  );
  h.result.current.videoRef.current = video;
  act(() => h.result.current.openPhotoModal());
  // sinal positivo: o pedido saiu e ainda está sem resposta
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(h.result.current.isCameraStarting).toBe(true);
  return { ...h, video };
}
const fechar = (h) => act(() => h.result.current.closePhotoModal());
const parado = (h) => {
  const { videoReady, isCameraStarting, cameraError } = h.result.current;
  return { videoReady, isCameraStarting, cameraError };
};
const PARADO = { videoReady: false, isCameraStarting: false, cameraError: "" };

// streamRef é interno: se o stream tivesse sido guardado, um stopCamera a mais pararia as trilhas de novo.
function esperarDescartado(h, f) {
  expect(paradas(f)).toEqual([1, 1]);
  expect(h.video.srcObject).toBeUndefined();
  expect(h.video.play).not.toHaveBeenCalled();
  act(() => h.result.current.stopCamera());
  expect(paradas(f)).toEqual([1, 1]);
}

describe("useProcedureCamera · stream que chega tarde", () => {
  beforeEach(() => {
    pedidos = [];
    getUserMedia = vi.fn(() => new Promise((aceita, recusa) => pedidos.push({ aceitar: aceita, recusar: recusa })));
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  });
  afterEach(() => {
    delete navigator.mediaDevices;
  });

  it("caso normal: guarda o stream, toca o vídeo e só o fechar para as trilhas", async () => {
    const h = abrirModal();
    const a = fluxo();
    await aceitar(0, a);

    expect(h.video.srcObject).toBe(a.stream);
    expect(h.video.play).toHaveBeenCalledTimes(1);
    expect(parado(h)).toEqual({ videoReady: true, isCameraStarting: false, cameraError: "" });
    expect(paradas(a)).toEqual([0, 0]);

    fechar(h);
    expect(paradas(a)).toEqual([1, 1]);
  });

  it("fechar o modal com o pedido pendente: o stream que chega é parado e não é guardado", async () => {
    const h = abrirModal();
    fechar(h);
    const a = fluxo();
    await aceitar(0, a);

    expect(parado(h)).toEqual(PARADO);
    esperarDescartado(h, a);
  });

  it("desmontar com o pedido pendente: o stream que chega é parado e não é guardado", async () => {
    const h = abrirModal();
    h.unmount();
    const a = fluxo();
    await aceitar(0, a);

    esperarDescartado(h, a);
  });

  it("fechar enquanto o video.play não respondeu: videoReady não volta a ligar", async () => {
    let tocar;
    const h = abrirModal({ play: vi.fn(() => new Promise((r) => (tocar = r))) });
    const a = fluxo();
    await aceitar(0, a);
    expect(h.video.play).toHaveBeenCalledTimes(1);

    fechar(h);
    tocar();
    await assentar();

    expect(paradas(a)).toEqual([1, 1]);
    expect(parado(h)).toEqual(PARADO);
  });

  it.each([
    ["o antigo responde primeiro", [0, 1]],
    ["o antigo responde por último", [1, 0]],
  ])("trocar de câmera durante o pedido, %s: só o stream novo fica", async (_nome, ordem) => {
    const h = abrirModal();
    act(() => h.result.current.toggleCameraFacing());
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect([lado(0), lado(1)]).toEqual(["environment", "user"]);
    const fluxos = [fluxo(), fluxo()];
    const [velho, novo] = fluxos;

    await aceitar(ordem[0], fluxos[ordem[0]]);
    // com o antigo primeiro, o pedido novo continua em andamento
    expect(h.result.current.isCameraStarting).toBe(ordem[0] === 0);
    await aceitar(ordem[1], fluxos[ordem[1]]);

    expect(paradas(velho)).toEqual([1, 1]);
    expect(paradas(novo)).toEqual([0, 0]);
    expect(h.video.srcObject).toBe(novo.stream);
    expect(parado(h)).toEqual({ videoReady: true, isCameraStarting: false, cameraError: "" });
    fechar(h);
    expect(paradas(novo)).toEqual([1, 1]);
    expect(paradas(velho)).toEqual([1, 1]);
  });

  it("fallback com o modal aberto: grava o stream do outro lado", async () => {
    const h = abrirModal();
    await recusar(0);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(lado(1)).toBe("user");
    const a = fluxo();
    await aceitar(1, a);

    expect(h.video.srcObject).toBe(a.stream);
    expect(h.result.current.videoReady).toBe(true);
    expect(paradas(a)).toEqual([0, 0]);
    fechar(h);
    expect(paradas(a)).toEqual([1, 1]);
  });

  it("fechar antes de a primeira tentativa falhar: não pede o outro lado nem mostra erro", async () => {
    const h = abrirModal();
    fechar(h);
    await recusar(0);

    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(parado(h)).toEqual(PARADO);
  });

  it("fechar com o fallback pendente: o stream dele é parado e não é guardado", async () => {
    const h = abrirModal();
    await recusar(0);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    fechar(h);
    const a = fluxo();
    await aceitar(1, a);

    expect(parado(h)).toEqual(PARADO);
    esperarDescartado(h, a);
  });

  it("fechar com o fallback pendente e ele falhar: não deixa erro", async () => {
    const h = abrirModal();
    await recusar(0, "NotAllowedError");
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    fechar(h);
    await recusar(1, "NotAllowedError");

    expect(parado(h)).toEqual(PARADO);
  });

  it("modal aberto e as duas tentativas negadas: mostra o erro de permissão", async () => {
    const h = abrirModal();
    await recusar(0, "NotAllowedError");
    await recusar(1, "NotAllowedError");

    expect(h.result.current.cameraError).toMatch(/Permissao da camera negada/);
    expect(h.result.current.isCameraStarting).toBe(false);
  });
});
