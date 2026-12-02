// @vitest-environment jsdom
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  toast: vi.fn(),
  dismiss: vi.fn(),
}));
const pdf = vi.hoisted(() => ({ addImageCalls: [], texts: [], saved: [] }));

vi.mock('../../contexts/useToast.js', () => ({ useToast: () => toastMock }));
vi.mock('../../services/api.js', () => ({ perfilApi: { getOrientacoesTemplate: vi.fn(async () => []) } }));
vi.mock('../hooks/useAgoraDaClinica.js', () => ({
  useAgoraDaClinica: () => ({
    pronto: true,
    fuso: 'America/Sao_Paulo',
    hojeIso: '2026-10-06',
  }),
}));
vi.mock('jspdf', () => {
  class J {
    constructor() {
      this.internal = { getNumberOfPages: () => 1 };
    }
    splitTextToSize(t) {
      return [String(t)];
    }
    text(t) {
      pdf.texts.push(Array.isArray(t) ? t.join(' ') : String(t));
    }
    save(n) {
      pdf.saved.push(n);
    }
    addImage(...args) {
      pdf.addImageCalls.push(args);
    }
    addPage() {}
    setPage() {}
  }
  for (const m of [
    'setFontSize',
    'setFont',
    'setTextColor',
    'setFillColor',
    'setDrawColor',
    'setLineWidth',
    'line',
    'rect',
    'roundedRect',
  ]) {
    J.prototype[m] = function () {};
  }
  return { default: J };
});

import { Step5Finalization } from './Step5Finalization.jsx';

describe('Step5Finalization — V-57: PDF exporta fotosDoResumo (incluindo fotosSnapshot)', () => {
  const OriginalImage = globalThis.Image;
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  const origToDataURL = HTMLCanvasElement.prototype.toDataURL;

  beforeEach(() => {
    pdf.addImageCalls.length = 0;
    pdf.texts.length = 0;
    pdf.saved.length = 0;
    Object.values(toastMock).forEach((f) => f.mockClear());

    globalThis.Image = class FakeImage {
      constructor() {
        this.naturalWidth = 100;
        this.naturalHeight = 80;
        this.onload = null;
        this.onerror = null;
      }
      set src(val) {
        this._src = val;
        setTimeout(() => this.onload?.(), 0);
      }
      get src() {
        return this._src;
      }
    };
    HTMLCanvasElement.prototype.getContext = () => ({
      scale: () => {},
      drawImage: () => {},
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high',
    });
    HTMLCanvasElement.prototype.toDataURL = () => 'data:image/jpeg;base64,VALIDO';
  });

  afterEach(() => {
    globalThis.Image = OriginalImage;
    HTMLCanvasElement.prototype.getContext = origGetContext;
    HTMLCanvasElement.prototype.toDataURL = origToDataURL;
  });

  it('exporta fotos vindas apenas de fotosSnapshot no lote e não trava quando item não tem url', async () => {
    render(
      <Step5Finalization
        procedureDateIso="2026-10-06"
        pacienteNome="Maria Silva"
        fotosProcedimento={[]}
        procedimentosLote={[
          {
            itemId: 'i-1',
            procedimentoNome: 'Toxina Botulínica',
            fotosSnapshot: [
              { url: 'blob:foto-1', meta: { categoria: 'antes' } },
              { blob: new Blob(['x'], { type: 'image/webp' }), meta: { categoria: 'depois' } },
            ],
          },
        ]}
        setStep5Errors={() => {}}
        setOrientacoesDoItem={() => {}}
      />,
    );

    const btnExportar = screen.getByRole('button', { name: /Exportar PDF/i });
    fireEvent.click(btnExportar);

    await waitFor(() => {
      expect(pdf.saved).toHaveLength(1);
    });

    expect(pdf.texts).toContain('REGISTRO DO PROCEDIMENTO (2)');
    expect(pdf.addImageCalls).toHaveLength(1);
    expect(toastMock.error).not.toHaveBeenCalled();
  });
});
