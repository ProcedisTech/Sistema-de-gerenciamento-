import { it, expect, describe } from 'vitest';
import { formatarMensagemNotificacao as formatar } from './notificacaoFormat.js';
import { matchesChip, filterByChip, countByChip } from './notificacaoFormat.js';
import { TIPOS_AGENDA, TIPO_VERBO } from './notificacaoFormat.js';

const TIPO = 'agenda_profissional_transferido';
const msg = (payload) => formatar({ tipo: TIPO, payload });

describe('notificacaoFormat: transferência de profissional', () => {
  it('o tipo está registrado no verbo e na lista da agenda', () => {
    expect(TIPO_VERBO[TIPO]).toBeTruthy();
    expect(TIPOS_AGENDA).toContain(TIPO);
  });

  it('o chip agenda e o chip todas aceitam o tipo; sugestões e confirmações não', () => {
    const n = { tipo: TIPO };
    expect(matchesChip(n, 'agenda')).toBe(true);
    expect(matchesChip(n, 'todas')).toBe(true);
    expect(matchesChip(n, 'sugestoes')).toBe(false);
    expect(matchesChip(n, 'confirmacoes')).toBe(false);
  });

  it('contagem e filtro por chip incluem a transferência', () => {
    const lista = [{ tipo: TIPO }, { tipo: 'agenda_cancelada' }, { tipo: 'SUGESTAO_PROCEDIMENTO' }];
    const contagem = countByChip(lista);
    expect(contagem.agenda).toBe(2);
    expect(contagem.todas).toBe(3);
    expect(filterByChip(lista, 'agenda').map((n) => n.tipo)).toContain(TIPO);
  });

  it('mensagem completa traz paciente, dia/hora, procedimento e os dois profissionais', () => {
    expect(
      msg({
        pacienteNome: 'Ana Souza',
        dataAgendamento: '2026-03-15',
        horaInicio: '09:30',
        procedimentoNome: 'Limpeza',
        profissionalAnteriorNome: 'Dr. Bruno',
        profissionalNovoNome: 'Dra. Carla',
      }),
    ).toBe('Agendamento de Ana Souza em 15/03 às 09:30 (Limpeza) transferido de Dr. Bruno para Dra. Carla');
  });

  it('sem procedimento, a mensagem não leva parênteses', () => {
    const texto = msg({
      pacienteNome: 'Ana Souza',
      dataAgendamento: '2026-03-15',
      horaInicio: '09:30',
      profissionalAnteriorNome: 'Dr. Bruno',
      profissionalNovoNome: 'Dra. Carla',
    });
    expect(texto).toBe('Agendamento de Ana Souza em 15/03 às 09:30 transferido de Dr. Bruno para Dra. Carla');
    expect(texto).not.toContain('(');
  });

  it('sem profissional anterior, diz só o destino', () => {
    expect(
      msg({
        pacienteNome: 'Ana Souza',
        dataAgendamento: '2026-03-15',
        horaInicio: '09:30',
        profissionalNovoNome: 'Dra. Carla',
      }),
    ).toBe('Agendamento de Ana Souza em 15/03 às 09:30 transferido para Dra. Carla');
  });

  it('sem dados úteis no payload, cai na frase padrão', () => {
    const padrao = 'Transferência de profissional no agendamento';
    expect(msg(undefined)).toBe(padrao);
    expect(msg({})).toBe(padrao);
    expect(msg('{"pacienteNome":"Ana"}')).toBe(padrao);
  });
});
