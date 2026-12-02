import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  convertToWebP,
  criarLimitadorConcorrencia,
  mapSettledComConcorrencia,
} from './imageUtils.js';
import {
  CONSULTA_PHOTO_MAX,
  formatarContadorFotosConsulta,
  isImageFile,
} from '../constants/fotosConsulta.js';

describe('imageUtils + fotosConsulta', () => {
  const originalCreateImageBitmap = globalThis.createImageBitmap;
  const originalCreateElement = document.createElement.bind(document);

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalCreateImageBitmap) {
      globalThis.createImageBitmap = originalCreateImageBitmap;
    } else {
      delete globalThis.createImageBitmap;
    }
    document.createElement = originalCreateElement;
  });

  function mockCanvasAndBitmap({ width, height, webpMime = 'image/webp', jpegMime = 'image/jpeg' }) {
    const drawImage = vi.fn();
    const canvasDims = [];
    const close = vi.fn();

    globalThis.createImageBitmap = vi.fn(async () => ({ width, height, close }));
    document.createElement = vi.fn((tag) => {
      if (tag !== 'canvas') return originalCreateElement(tag);
      let w = 0;
      let h = 0;
      const canvas = {
        get width() { return w; },
        set width(val) {
          w = val;
          if (val > 0) canvasDims.push({ width: val, height: h });
        },
        get height() { return h; },
        set height(val) {
          h = val;
          if (w > 0 && val > 0) {
            const ultimo = canvasDims[canvasDims.length - 1];
            if (ultimo && ultimo.width === w) ultimo.height = val;
          }
        },
        getContext: () => ({ drawImage }),
        toBlob: (cb, mime) => {
          if (mime === 'image/webp') {
            cb(new Blob(['webp-data'], { type: webpMime }));
            return;
          }
          cb(new Blob(['jpeg-data'], { type: jpegMime }));
        },
      };
      return canvas;
    });

    return { canvasDims, drawImage, close };
  }

  it('redimensiona foto retrato pelo maior lado (1500x4000 -> 720x1920)', async () => {
    const { canvasDims, close } = mockCanvasAndBitmap({ width: 1500, height: 4000 });
    const file = new File(['abc'], 'rosto-vertical.png', { type: 'image/png' });

    const out = await convertToWebP(file, 0.85, 1920);

    expect(canvasDims[0]).toEqual({ width: 720, height: 1920 });
    expect(out.type).toBe('image/webp');
    expect(out.name).toBe('rosto-vertical.webp');
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('redimensiona foto paisagem pelo maior lado (4000x2000 -> 1920x960)', async () => {
    const { canvasDims } = mockCanvasAndBitmap({ width: 4000, height: 2000 });
    const file = new File(['abc'], 'corporal.jpg', { type: 'image/jpeg' });

    const out = await convertToWebP(file, 0.85, 1920);

    expect(canvasDims[0]).toEqual({ width: 1920, height: 960 });
    expect(out.type).toBe('image/webp');
    expect(out.name).toBe('corporal.webp');
  });

  it('faz fallback para JPEG quando Safari retorna image/png no toBlob(webp)', async () => {
    mockCanvasAndBitmap({ width: 1000, height: 1000, webpMime: 'image/png', jpegMime: 'image/jpeg' });
    const file = new File(['abc'], 'safari.jpg', { type: 'image/jpeg' });

    const out = await convertToWebP(file, 0.85, 1920);

    expect(out.type).toBe('image/jpeg');
    expect(out.name).toBe('safari.jpg');
  });

  it('evita dupla compressão para WebP já <= 1920px e <= 600KB', async () => {
    const { drawImage } = mockCanvasAndBitmap({ width: 1200, height: 1600 });
    const file = new File([new Uint8Array(1024)], 'ja-otimizada.webp', { type: 'image/webp' });

    const out = await convertToWebP(file, 0.85, 1920);

    expect(out).toBe(file);
    expect(drawImage).not.toHaveBeenCalled();
  });

  it('retorna fallback seguro sem lançar exceção quando createImageBitmap não existe ou rejeita', async () => {
    delete globalThis.createImageBitmap;
    const blob = new Blob(['raw'], { type: 'image/heic' });
    const outSemApi = await convertToWebP(blob);
    expect(outSemApi).toBeInstanceOf(File);
    expect(outSemApi.type).toBe('image/heic');

    globalThis.createImageBitmap = vi.fn(async () => {
      throw new DOMException('Invalid image', 'EncodingError');
    });
    const file = new File(['x'], 'corrompida.png', { type: 'image/png' });
    const outErro = await convertToWebP(file);
    expect(outErro).toBe(file);
  });

  it('limita conversões simultâneas em convertToWebP para no máximo 2', async () => {
    let ativos = 0;
    let pico = 0;
    const liberadores = [];

    globalThis.createImageBitmap = vi.fn(
      () =>
        new Promise((resolve) => {
          ativos += 1;
          pico = Math.max(pico, ativos);
          liberadores.push(() => {
            ativos -= 1;
            resolve({ width: 800, height: 600, close: vi.fn() });
          });
        }),
    );

    document.createElement = vi.fn((tag) => {
      if (tag !== 'canvas') return originalCreateElement(tag);
      return {
        width: 0,
        height: 0,
        getContext: () => ({ drawImage: vi.fn() }),
        toBlob: (cb) => cb(new Blob(['ok'], { type: 'image/webp' })),
      };
    });

    const promessas = Array.from({ length: 6 }, (_, i) =>
      convertToWebP(new File(['a'], `f-${i}.jpg`, { type: 'image/jpeg' })),
    );

    await vi.waitFor(() => expect(liberadores).toHaveLength(2));
    expect(pico).toBe(2);

    for (let i = 0; i < 6; i += 1) {
      await vi.waitFor(() => expect(liberadores.length).toBeGreaterThan(0));
      liberadores.shift()();
    }

    await Promise.all(promessas);
    expect(pico).toBe(2);
  });

  it('mapSettledComConcorrencia preserva ordem, limita pico e captura rejeições sem fail-fast', async () => {
    expect(await mapSettledComConcorrencia([], 3, async () => {})).toEqual([]);

    let ativos = 0;
    let pico = 0;
    const itens = [40, 10, 30, 5, 20];
    const res = await mapSettledComConcorrencia(itens, 2, async (ms, idx) => {
      ativos += 1;
      pico = Math.max(pico, ativos);
      await new Promise((r) => setTimeout(r, ms));
      ativos -= 1;
      if (idx === 2) throw new Error('falha-item-2');
      return idx * 10;
    });

    expect(pico).toBeLessThanOrEqual(2);
    expect(res).toEqual([
      { status: 'fulfilled', value: 0 },
      { status: 'fulfilled', value: 10 },
      expect.objectContaining({ status: 'rejected' }),
      { status: 'fulfilled', value: 30 },
      { status: 'fulfilled', value: 40 },
    ]);
  });

  it('criarLimitadorConcorrencia libera vaga após exceção', async () => {
    const limitar = criarLimitadorConcorrencia(1);
    await expect(limitar(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    const ok = await limitar(async () => 42);
    expect(ok).toBe(42);
  });

  it('formatarContadorFotosConsulta e isImageFile seguem regras de UX e fallback de extensão', () => {
    expect(CONSULTA_PHOTO_MAX).toBe(100);
    expect(formatarContadorFotosConsulta(0)).toEqual({ texto: '0 fotos', pertoDoLimite: false, noLimite: false });
    expect(formatarContadorFotosConsulta(1)).toEqual({ texto: '1 foto', pertoDoLimite: false, noLimite: false });
    expect(formatarContadorFotosConsulta(79)).toEqual({ texto: '79 fotos', pertoDoLimite: false, noLimite: false });
    expect(formatarContadorFotosConsulta(80)).toEqual({ texto: '80/100', pertoDoLimite: true, noLimite: false });
    expect(formatarContadorFotosConsulta(100)).toEqual({ texto: '100/100', pertoDoLimite: true, noLimite: true });
    expect(formatarContadorFotosConsulta(7, 8)).toEqual({ texto: '7/8', pertoDoLimite: true, noLimite: false });

    expect(isImageFile(new File([''], 'foto.jpg', { type: 'image/jpeg' }))).toBe(true);
    expect(isImageFile({ name: 'IMG_1234.HEIC', type: '' })).toBe(true);
    expect(isImageFile({ name: 'doc.pdf', type: 'application/pdf' })).toBe(false);
    expect(isImageFile({ name: 'doc.pdf', type: '' })).toBe(false);
  });
});
