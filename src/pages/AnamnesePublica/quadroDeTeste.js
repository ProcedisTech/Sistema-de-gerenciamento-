// Apoio dos testes da anamnese pública: o jsdom não tem canvas, então simulamos o contexto e desenhamos um traço no quadro.
import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

export const PNG_DO_QUADRO = 'data:image/png;base64,iVBORw0KGgo=';

export function prepararQuadro() {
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
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(PNG_DO_QUADRO);
}

export function desenharTraco() {
  const canvas = screen.getByLabelText('Quadro de assinatura');
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 300, height: 150 });
  fireEvent.mouseDown(canvas, { clientX: 10, clientY: 10, which: 1, buttons: 1 });
  fireEvent.mouseMove(canvas, { clientX: 40, clientY: 45, which: 1, buttons: 1 });
  fireEvent.mouseUp(canvas, { clientX: 40, clientY: 45, which: 1, buttons: 0 });
}
