import { describe, it, expect } from 'vitest';
import { EMPTY_RESUMO, normalizeResumo } from './useAlertasClinicos.js';

const ID = '3f1c2a9e-5b7d-4c1a-9e0f-1a2b3c4d5e6f';

describe('normalizeResumo: pendenteAssinaturaId', () => {
  it('leva o id que o servidor mandou', () => {
    expect(normalizeResumo({ temVigente: true, pendenteAssinaturaId: ID }).pendenteAssinaturaId).toBe(ID);
  });

  it('ausente ou null vira null', () => {
    expect(normalizeResumo({ temVigente: true }).pendenteAssinaturaId).toBeNull();
    expect(normalizeResumo({ pendenteAssinaturaId: null }).pendenteAssinaturaId).toBeNull();
  });

  it('o resumo vazio tem o campo como null (e entrada inválida cai nele)', () => {
    expect(EMPTY_RESUMO).toHaveProperty('pendenteAssinaturaId', null);
    expect(normalizeResumo(null).pendenteAssinaturaId).toBeNull();
    expect(normalizeResumo(undefined).pendenteAssinaturaId).toBeNull();
  });
});
