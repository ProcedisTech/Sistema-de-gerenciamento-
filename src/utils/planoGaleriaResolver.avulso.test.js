// Regressão prevenida:
// Em atendimentos avulsos com avaliação, procedimento e fotos (ex: 4 fotos: mapa de avaliação,
// mapa de procedimento, foto antes e foto depois), todas as 4 fotos DEVEM ser agrupadas em um ÚNICO card
// de atendimento avulso via atendimentoId, sem gerar cards órfãos como 'Consulta / Avaliação Clínica (1 foto)'.

import { describe, it, expect } from 'vitest';
import { resolverFotosEPlanos } from './planoGaleriaResolver.js';

describe('Regressão Zero — Unificação Atômica de Fotos em Atendimento Avulso', () => {
  const atendimentoIdSessao = 'atend-avulso-4-fotos';

  const procedimentoFeitoSessao = {
    id: 'pf-100',
    atendimentoId: atendimentoIdSessao,
    procedimentoNome: 'Drenagem de Abscesso + Biópsia de Pele',
    planejamentoItemId: null,
    agendaId: null,
    criadoEm: '2026-10-18T14:00:00Z',
    profissionalNome: 'Dra. Beatriz',
  };

  const fotoMapaAvaliacao = {
    id: 'foto-1-mapa-avaliacao',
    atendimentoId: atendimentoIdSessao,
    procedimentoFeitoId: null,
    agendaId: null,
    tipoFotoCodigo: 'MAPA',
    legenda: '[avaliacao] Mapa de Avaliação Clínica',
    registradoEm: '2026-10-18T14:05:00Z',
  };

  const fotoAntes = {
    id: 'foto-2-antes',
    atendimentoId: atendimentoIdSessao,
    procedimentoFeitoId: 'pf-100',
    agendaId: null,
    tipoFotoCodigo: 'ANTES',
    legenda: '[antes] Drenagem de Abscesso',
    registradoEm: '2026-10-18T14:15:00Z',
  };

  const fotoMapaProcedimento = {
    id: 'foto-3-mapa-procedimento',
    atendimentoId: atendimentoIdSessao,
    procedimentoFeitoId: 'pf-100',
    agendaId: null,
    tipoFotoCodigo: 'MAPA',
    legenda: '[mapa] Vista Frontal',
    registradoEm: '2026-10-18T14:20:00Z',
  };

  const fotoDepois = {
    id: 'foto-4-depois',
    atendimentoId: atendimentoIdSessao,
    procedimentoFeitoId: 'pf-100',
    agendaId: null,
    tipoFotoCodigo: 'DEPOIS',
    legenda: '[depois] Pós-imediato',
    registradoEm: '2026-10-18T14:30:00Z',
  };

  it('agrupa todas as 4 fotos da consulta no mesmo card de atendimento avulso via atendimentoId', () => {
    const planos = [];
    const procedimentosFeitos = [procedimentoFeitoSessao];
    const galeriaFotos = [fotoMapaAvaliacao, fotoAntes, fotoMapaProcedimento, fotoDepois];

    const { atendimentosAvulsos, fotosAvulsas } = resolverFotosEPlanos(
      planos,
      galeriaFotos,
      procedimentosFeitos,
      'America/Sao_Paulo'
    );

    // Deve existir EXATAMENTE 1 card de atendimento avulso
    expect(atendimentosAvulsos).toHaveLength(1);

    const card = atendimentosAvulsos[0];
    expect(card.nomeProcedimento).toBe('Drenagem de Abscesso + Biópsia de Pele');
    expect(card.fotos).toHaveLength(4);

    const idsDasFotosNoCard = card.fotos.map((f) => f.id);
    expect(idsDasFotosNoCard).toContain('foto-1-mapa-avaliacao');
    expect(idsDasFotosNoCard).toContain('foto-2-antes');
    expect(idsDasFotosNoCard).toContain('foto-3-mapa-procedimento');
    expect(idsDasFotosNoCard).toContain('foto-4-depois');

    // A lista geral de fotos fora de plano tem as 4 fotos, e atendimentosAvulsos unifica todas em 1 único card
    expect(fotosAvulsas).toHaveLength(4);
  });

  it('quando a consulta cria slot na agenda (agendaId), o casamento por atendimentoId ainda unifica a foto de avaliação sem agendaId', () => {
    const procComAgenda = {
      ...procedimentoFeitoSessao,
      agendaId: 'agenda-avulsa-999',
    };

    // A foto de avaliação foi enviada durante a sessão antes do encerramento (agendaId ainda era null)
    const fotos = [fotoMapaAvaliacao, fotoAntes, fotoMapaProcedimento, fotoDepois];

    const { atendimentosAvulsos } = resolverFotosEPlanos(
      [],
      fotos,
      [procComAgenda],
      'America/Sao_Paulo'
    );

    expect(atendimentosAvulsos).toHaveLength(1);
    expect(atendimentosAvulsos[0].fotos).toHaveLength(4);
    expect(atendimentosAvulsos[0].fotos.map((f) => f.id)).toContain('foto-1-mapa-avaliacao');
  });

  it('consulta pura de avaliação (sem procedimentosFeitos) cria o card de Consulta / Avaliação Clínica com suas fotos', () => {
    const fotos = [fotoMapaAvaliacao];

    const { atendimentosAvulsos } = resolverFotosEPlanos(
      [],
      fotos,
      [],
      'America/Sao_Paulo'
    );

    expect(atendimentosAvulsos).toHaveLength(1);
    expect(atendimentosAvulsos[0].isAvaliacao).toBe(true);
    expect(atendimentosAvulsos[0].fotos).toHaveLength(1);
    expect(atendimentosAvulsos[0].fotos[0].id).toBe('foto-1-mapa-avaliacao');
  });

  it('avaliação avulsa (com destino avulso e procedimentos sem planejamentoItemId) NUNCA é sequestrada para dentro de plano ativo existente', () => {
    const planoAtivo = {
      id: 'plano-ativo-existente-1',
      statusCodigo: 'ATIVO',
      itens: [
        {
          id: 'item-plano-1',
          planejamentoItemId: 'item-plano-1',
          nome: 'Toxina Botulínica',
        },
      ],
    };

    const fotoAvaliacaoAvulsa = {
      id: 'foto-avulsa-sem-plano',
      atendimentoId: 'atend-avulso-123',
      tipoFotoCodigo: 'AVALIACAO',
      legenda: '[avulso][avaliacao] Avaliação facial',
      isAvulso: true,
      mapaOverlay: {
        tipoMapaCodigo: 'avaliacao',
        procedimentos: [
          {
            nome: 'Toxina Botulínica',
            catalogoProcedimentoSaudeId: 'cat-toxina-1',
            planejamentoItemId: null, // <- forçado nulo no modo avulso!
          },
        ],
        pontos: [{ posX: 50, posY: 50 }],
      },
    };

    const { fotosAvulsas, fotosPorPlanoId, atendimentosAvulsos } = resolverFotosEPlanos(
      [planoAtivo],
      [fotoAvaliacaoAvulsa],
      [],
      'America/Sao_Paulo'
    );

    // Deve estar nas fotos avulsas
    expect(fotosAvulsas.map((f) => f.id)).toContain('foto-avulsa-sem-plano');

    // NUNCA deve ser sequestrada para o plano ativo
    expect(fotosPorPlanoId['plano-ativo-existente-1'] || []).toHaveLength(0);

    // Deve gerar o card de avaliação nos atendimentos avulsos
    expect(atendimentosAvulsos).toHaveLength(1);
    expect(atendimentosAvulsos[0].fotos.map((f) => f.id)).toContain('foto-avulsa-sem-plano');
  });

  it('vincula foto de avaliação ao plano pelo atendimentoId (fallback 3.5) mantendo matchedItemId nulo e deduplica observação nos avulsos ignorando PF cancelado', () => {
    const plano = {
      id: 'plano-at-fallback',
      itens: [
        {
          id: 'item-p1',
          catalogoNome: 'Toxina',
          sessoes: [
            {
              id: 's1',
              agendaId: 'ag-s1',
              atendimentoId: 'at-plano-99',
              statusCodigo: 'realizado',
              tipoProcedimentoCodigo: 'procedimento',
            },
          ],
        },
      ],
    };

    const fotos = [
      {
        id: 'foto-av-at',
        atendimentoId: 'at-plano-99',
        tipoFotoCodigo: 'AVALIACAO',
        legenda: '[avaliacao] Rosto',
      },
    ];

    const pfsAvulsos = [
      {
        id: 'pf-av-1',
        atendimentoId: 'at-avulso-2',
        procedimentoNome: 'Peeling',
        criadoEm: '2026-11-28T10:00:00-03:00',
        observacao: '  Aplicação única   ',
      },
      {
        id: 'pf-av-2',
        atendimentoId: 'at-avulso-2',
        procedimentoNome: 'Ledterapia',
        criadoEm: '2026-11-28T10:00:00-03:00',
        observacao: 'Aplicação única',
      },
      {
        id: 'pf-av-canc',
        atendimentoId: 'at-avulso-2',
        procedimentoNome: 'Cancelado',
        statusCodigo: 'cancelado',
        criadoEm: '2026-11-28T10:00:00-03:00',
        observacao: 'Obs cancelada não entra',
      },
    ];

    const res = resolverFotosEPlanos([plano], fotos, pfsAvulsos, 'America/Sao_Paulo');
    expect(res.fotosPorPlanoId['plano-at-fallback']).toHaveLength(1);
    expect(res.fotosPorPlanoId['plano-at-fallback'][0].matchedItemId).toBeNull();
    expect(res.fotosAvulsas).toHaveLength(0);

    expect(res.atendimentosAvulsos).toHaveLength(1);
    expect(res.atendimentosAvulsos[0].observacao).toBe('Aplicação única');
  });

  it('preserva profissionalAgendadoNome e motivoTrocaProfissional quando outro procedimento da mesma visita vem sem troca', () => {
    const res1 = resolverFotosEPlanos(
      [],
      [],
      [
        {
          id: 'pf-troca-1',
          atendimentoId: 'at-troca-1',
          procedimentoNome: 'Toxina',
          profissionalNome: 'Dr. Lucas',
          profissionalAgendadoNome: 'Dra. Clara',
          motivoTrocaProfissional: 'Atestado',
          criadoEm: '2026-11-28T10:00:00-03:00',
        },
        {
          id: 'pf-troca-2',
          atendimentoId: 'at-troca-1',
          procedimentoNome: 'Peeling',
          profissionalNome: 'Dr. Lucas',
          profissionalAgendadoNome: null,
          motivoTrocaProfissional: null,
          criadoEm: '2026-11-28T10:00:00-03:00',
        },
      ],
      'America/Sao_Paulo'
    );
    expect(res1.atendimentosAvulsos).toHaveLength(1);
    expect(res1.atendimentosAvulsos[0].profissionalAgendadoNome).toBe('Dra. Clara');
    expect(res1.atendimentosAvulsos[0].motivoTrocaProfissional).toBe('Atestado');

    const res2 = resolverFotosEPlanos(
      [],
      [],
      [
        {
          id: 'pf-troca-3',
          atendimentoId: 'at-troca-2',
          procedimentoNome: 'Peeling',
          profissionalNome: 'Dr. Lucas',
          profissionalAgendadoNome: null,
          motivoTrocaProfissional: null,
          criadoEm: '2026-11-28T11:00:00-03:00',
        },
        {
          id: 'pf-troca-4',
          atendimentoId: 'at-troca-2',
          procedimentoNome: 'Toxina',
          profissionalNome: 'Dr. Lucas',
          profissionalAgendadoNome: 'Dra. Clara',
          motivoTrocaProfissional: 'Atestado',
          criadoEm: '2026-11-28T11:00:00-03:00',
        },
      ],
      'America/Sao_Paulo'
    );
    expect(res2.atendimentosAvulsos).toHaveLength(1);
    expect(res2.atendimentosAvulsos[0].profissionalAgendadoNome).toBe('Dra. Clara');
    expect(res2.atendimentosAvulsos[0].motivoTrocaProfissional).toBe('Atestado');
  });
});
