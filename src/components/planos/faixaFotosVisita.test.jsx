// Fotos da visita numa linha só; o que não cabe vira "+N", que abre a galeria do plano.
import React from 'react';
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { calcularFaixaFotos } from './faixaFotosVisita.js';
import { PlanoVisitasTimeline } from './PlanoVisitasTimeline.jsx';

vi.mock('../hooks/useAgoraDaClinica.js', () => ({
  useAgoraDaClinica: () => ({ hojeIso: '2026-11-16', fuso: 'America/Sao_Paulo' }),
}));
vi.mock('../hooks/useFusoClinica.js', () => ({
  useFusoClinica: () => ({ fuso: 'America/Sao_Paulo' }),
}));
vi.mock('../patients/galeria/GaleriaMapaThumb.jsx', () => ({
  GaleriaMapaThumb: () => <div data-testid="galeria-mapa-thumb" />,
}));
vi.mock('../patients/GaleriaArquivoImage.jsx', () => ({
  GaleriaArquivoImage: ({ fotoId }) => <div data-testid="thumb" data-foto={fotoId} />,
}));
vi.mock('./PlanoFotoLightbox.jsx', () => ({
  PlanoFotoLightbox: ({ foto, fotos }) =>
    foto ? <div data-testid="lightbox" data-foto={foto.id} data-total={fotos.length} /> : null,
}));

const fotos = (prefixo, n) => Array.from({ length: n }, (_, i) => ({ id: `${prefixo}${i + 1}` }));

describe('calcularFaixaFotos', () => {
  const cats = [
    { key: 'avaliacao', label: 'Avaliação', fotos: fotos('av', 1) },
    { key: 'antes', label: 'Antes', fotos: fotos('an', 10) },
    { key: 'mapa', label: 'Mapa', fotos: fotos('ma', 1) },
  ];

  it('sem largura medida mostra tudo', () => {
    const r = calcularFaixaFotos(cats, 0, 96);
    expect(r.restantes).toBe(0);
    expect(r.categorias).toBe(cats);
  });

  it('quando cabe tudo, não há "+N"', () => {
    const r = calcularFaixaFotos(cats, 5000, 96);
    expect(r.restantes).toBe(0);
  });

  it('o que não cabe vira "+N" na última vaga, sem passar da largura', () => {
    // 96 de miniatura, 8 entre fotos, 12 entre categorias. 600px: av(96) +12 + an×4 (4·96+3·8=408) = 516, +8+96 do "+N" = 620 > 600 → 3 do Antes
    const r = calcularFaixaFotos(cats, 600, 96);
    expect(r.categorias.map((c) => [c.key, c.fotos.length])).toEqual([
      ['avaliacao', 1],
      ['antes', 3],
    ]);
    expect(r.restantes).toBe(8);
    expect(r.primeiraOculta.id).toBe('an4');
  });

  it('largura minúscula: só o "+N"', () => {
    const r = calcularFaixaFotos(cats, 100, 96);
    expect(r.categorias).toEqual([]);
    expect(r.restantes).toBe(12);
    expect(r.primeiraOculta.id).toBe('av1');
  });
});

describe('PlanoVisitasTimeline — faixa de fotos com "+N"', () => {
  const ROOrig = globalThis.ResizeObserver;
  const cwOrig = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
  beforeAll(() => {
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    };
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  });
  afterAll(() => {
    globalThis.ResizeObserver = ROOrig;
    if (cwOrig) Object.defineProperty(HTMLElement.prototype, 'clientWidth', cwOrig);
    else delete HTMLElement.prototype.clientWidth;
  });

  it('mostra o que cabe e o "+N" abre a galeria do plano na primeira foto que ficou de fora', () => {
    const plano = {
      id: 'p1',
      statusCodigo: 'ativo',
      criadoEm: '2026-11-01T12:00:00Z',
      itens: [
        {
          id: 'it-1',
          catalogoNome: 'Toxina',
          statusItem: 'finalizado',
          sessaoRealizada: { dataAgendamento: '2026-11-10', horaInicio: '10:00', agendaId: 'ag-1' },
        },
      ],
    };
    const fotosDoPlano = Array.from({ length: 8 }, (_, i) => ({
      id: `f${i + 1}`,
      fotoId: `f${i + 1}`,
      url: `https://x/f${i + 1}.webp`,
      planejamentoItemId: 'it-1',
      agendaId: 'ag-1',
      tipoFotoCodigo: 'ANTES',
      dataISO: '2026-11-10',
    }));

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={fotosDoPlano} fotosPorPlanejamentoItemId={{ 'it-1': fotosDoPlano }} />);

    const mais = screen.queryByRole('button', { name: /Ver mais \d+ fotos? na galeria do plano/ });
    expect(mais).not.toBeNull();
    // 400px com miniatura de 80 (jsdom sem matchMedia): 3 fotos + "+5"
    expect(mais.textContent).toBe('+5');
    fireEvent.click(mais);
    const lb = screen.getByTestId('lightbox');
    expect(lb.getAttribute('data-foto')).toBe('f4');
    expect(Number(lb.getAttribute('data-total'))).toBeGreaterThanOrEqual(8);
  });
});
