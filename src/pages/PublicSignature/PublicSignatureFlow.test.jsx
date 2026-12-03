import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import { PublicSignatureFlow } from './PublicSignatureFlow.jsx';

vi.mock('../../config/apiEnv', () => ({
  resolveApiUrl: (path) => path,
}));

vi.mock('../../utils/replaceTermVariables', () => ({
  replaceTermVariables: (c) => c,
}));

vi.mock('../../utils/pdfGenerator', () => ({
  generateTermoPdf: vi.fn(),
}));

const UUID_OTP = '11111111-1111-4111-8111-111111111111';
const UUID_FUSO = '22222222-2222-4222-8222-222222222222';
const JPEG_VALIDO = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const PNG_VALIDO = 'data:image/png;base64,iVBORw0KGgo=';

function mockCameraECanvas() {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockResolvedValue({
        getTracks: () => [{ stop: vi.fn() }],
      }),
    },
  });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', {
    configurable: true,
    get: () => 640,
  });
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', {
    configurable: true,
    get: () => 480,
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', {
    configurable: true,
    get: () => 4,
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    closePath: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    scale: vi.fn(),
    setTransform: vi.fn(),
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation((tipo) =>
    tipo === 'image/jpeg' ? JPEG_VALIDO : PNG_VALIDO,
  );
}

function desenharTraco(canvas) {
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 300,
    height: 150,
  });
  fireEvent.mouseDown(canvas, { clientX: 10, clientY: 10, which: 1, buttons: 1 });
  fireEvent.mouseMove(canvas, { clientX: 40, clientY: 45, which: 1, buttons: 1 });
  fireEvent.mouseUp(canvas, { clientX: 40, clientY: 45, which: 1, buttons: 0 });
}

describe('PublicSignatureFlow — recusa', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    vi.stubGlobal('location', { pathname: `/assinar/${UUID_OTP}` });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('mostra Recusar no passo do documento após OTP e confirma POST /recusar', async () => {
    fetch.mockImplementation((url, opts) => {
      if (String(url).includes('/status')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              status: 'PENDENTE',
              precisaOtp: false,
              otpValidado: true,
              titulo: 'Termo de um',
              conteudoSnapshot: '<p>Conteúdo</p>',
            }),
        });
      }
      if (String(url).includes('/recusar') && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });

    render(<PublicSignatureFlow />);

    expect(await screen.findByRole('button', { name: 'Recusar' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar recusa' }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        `/api/v1/assinaturas/externa/${UUID_OTP}/recusar`,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'X-Requested-With': 'XMLHttpRequest' }),
        }),
      );
    });
    expect(await screen.findByText('Assinatura recusada')).toBeInTheDocument();
  });

  it('pede código de 6 dígitos e só habilita Confirmar com 6 caracteres', async () => {
    fetch.mockImplementation((url) => {
      if (String(url).includes('/status')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              status: 'PENDENTE',
              precisaOtp: true,
              otpValidado: false,
              titulo: 'Termo de um',
              conteudoSnapshot: '<p>Conteúdo</p>',
            }),
        });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });

    render(<PublicSignatureFlow />);

    expect(await screen.findByText(/código de 6 dígitos/i)).toBeInTheDocument();
    const input = screen.getByPlaceholderText('000000');
    const confirmar = screen.getByRole('button', { name: 'Confirmar' });
    expect(confirmar).toBeDisabled();
    await userEvent.type(input, '1234');
    expect(confirmar).toBeDisabled();
    await userEvent.type(input, '56');
    expect(confirmar).not.toBeDisabled();
  });
});

describe('PublicSignatureFlow — data/hora da assinatura no fuso da clínica', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-01T00:30:00Z'));
    vi.stubGlobal('fetch', vi.fn());
    vi.stubGlobal('location', { pathname: `/assinar/${UUID_FUSO}` });
    mockCameraECanvas();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function assinarComFuso(fusoHorario) {
    fetch.mockImplementation((url, opts) => {
      if (String(url).includes('/status')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              status: 'PENDENTE',
              precisaOtp: false,
              otpValidado: true,
              titulo: 'Termo',
              conteudoSnapshot: '<p>Conteúdo</p>',
              ...(fusoHorario ? { fusoHorario } : {}),
            }),
        });
      }
      if (String(url).includes('/assinar') && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
      }
      return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    });

    const { container } = render(<PublicSignatureFlow />);
    await userEvent.click(await screen.findByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Avançar para Identificação' }));
    const tirar = await screen.findByRole('button', { name: /Tirar Foto/ });
    await waitFor(() => expect(tirar).toBeEnabled());
    await userEvent.click(tirar);
    await userEvent.click(await screen.findByRole('button', { name: 'Avançar' }));
    const canvas = container.querySelector('canvas');
    desenharTraco(canvas);
    const confirmar = screen.getByRole('button', { name: 'Confirmar Assinatura' });
    await waitFor(() => expect(confirmar).toBeEnabled());
    await userEvent.click(confirmar);
    return screen.findByText(/Data\/Hora:/);
  }

  it('usa status.fusoHorario (Rio Branco)', async () => {
    const el = await assinarComFuso('America/Rio_Branco');
    expect(el.textContent).toContain('30/09/2026, 19:30:00');
  });

  it('sem fusoHorario cai no FUSO_PADRAO (Brasília)', async () => {
    const el = await assinarComFuso(null);
    expect(el.textContent).toContain('30/09/2026, 21:30:00');
  });
});
