import { describe, expect, it } from 'vitest';
import { formatAgendamentoApiError } from './agendaErrors.js';

const ERRO_REAL = {
  status: 409,
  message: 'FORA_DA_DISPONIBILIDADE: profissional não atende neste horário',
  body: { detail: 'FORA_DA_DISPONIBILIDADE: profissional não atende neste horário' },
};

describe('formatAgendamentoApiError · fora da disponibilidade', () => {
  it('sem permissão para encaixar: frase específica', () => {
    expect(formatAgendamentoApiError(ERRO_REAL, { podeEncaixar: false })).toBe(
      'Este horário está fora da disponibilidade do profissional e você não tem permissão para encaixar. Escolha um horário dentro da disponibilidade.',
    );
  });

  it('com permissão ou opção ausente: frase atual', () => {
    const atual =
      'Profissional não atende neste horário. Escolha um horário dentro da disponibilidade cadastrada.';
    expect(formatAgendamentoApiError(ERRO_REAL, { podeEncaixar: true })).toBe(atual);
    expect(formatAgendamentoApiError(ERRO_REAL)).toBe(atual);
  });
});