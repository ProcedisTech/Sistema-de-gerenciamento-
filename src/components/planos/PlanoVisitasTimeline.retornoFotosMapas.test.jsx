import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { PlanoVisitasTimeline } from './PlanoVisitasTimeline.jsx';
import { parseGaleriaLegenda, formatGaleriaLegendaForUpload, GALERIA_CATEGORIA } from '../../utils/pacienteGaleria.js';
import { resolverFotosEPlanos } from '../../utils/planoGaleriaResolver.js';

vi.mock('../../contexts/OrgContext.jsx', () => ({
  useAgoraDaClinica: () => ({ hojeIso: '2026-11-02', fuso: 'America/Sao_Paulo' }),
  useOrg: () => ({ currentOrg: { id: 'org-1' } }),
}));

vi.mock('../patients/galeria/GaleriaMapaThumb.jsx', () => ({
  GaleriaMapaThumb: () => <div data-testid="galeria-mapa-thumb" />,
}));

describe('Correção de Fotos e Mapas em Retornos de Planos', () => {
  it('legenda parse e format aceitam pos_imediato sem rebaixar para antes', () => {
    const formatted = formatGaleriaLegendaForUpload('pos-imediato', 'Foto pós');
    expect(formatted).toContain('[pos_imediato]');
    expect(formatted).not.toContain('[antes]');

    const parsed = parseGaleriaLegenda(formatted);
    expect(parsed.categoria).toBe(GALERIA_CATEGORIA.POS_IMEDIATO);
  });

  it('resolverFotosEPlanos não descarta foto de retorno como avulsa se tiver vínculo com procedimento do plano', () => {
    const planos = [
      {
        id: 'plano-1',
        itens: [
          {
            id: 'item-1',
            catalogoNome: 'Infiltração',
            sessaoRealizada: { procedimentoFeitoId: 'pf-pai-1' },
            sessaoRetornoRealizada: { procedimentoFeitoId: 'pf-ret-1' },
          },
        ],
      },
    ];

    const fotos = [
      {
        id: 'foto-ret-resultado',
        procedimentoFeitoId: 'pf-ret-1',
        legenda: '[depois] [avulso] Resultado do retorno', // tag acidental [avulso]
        categoria: 'depois',
      },
    ];

    const { fotosPorPlanoId, fotosAvulsas } = resolverFotosEPlanos(planos, fotos, []);
    expect(fotosAvulsas).toHaveLength(0);
    expect(fotosPorPlanoId['plano-1']).toHaveLength(1);
    expect(fotosPorPlanoId['plano-1'][0].isRetorno).toBe(true);
  });

  it('isola mapas de retornos de dias e atendimentos diferentes na timeline', () => {
    const plano = {
      id: 'plano-1',
      criadoEm: '2026-10-20T10:00:00Z',
      itens: [
        {
          id: 'item-1',
          catalogoNome: 'Infiltração',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'sessao-pai',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-10-25',
              horaInicio: '10:00',
              statusCodigo: 'realizado',
              procedimentoFeitoId: 'pf-pai',
            },
            {
              id: 'sessao-ret-1',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-10-30',
              horaInicio: '09:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-ret-1',
              procedimentoFeitoId: 'pf-ret-1',
            },
            {
              id: 'sessao-ret-2',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-01',
              horaInicio: '15:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-ret-2',
              procedimentoFeitoId: 'pf-ret-2',
            },
          ],
        },
      ],
    };

    const fotosDoPlano = [
      {
        id: 'mapa-ret-1',
        categoria: 'mapa',
        agendaId: 'agenda-ret-1',
        procedimentoFeitoId: 'pf-ret-1',
        dataISO: '2026-10-30',
        isRetorno: true,
        matchedItemId: 'item-1_retorno',
        mapaOverlay: { tipoMapaCodigo: 'retorno' },
        url: 'https://exemplo.com/map1.jpg',
      },
      {
        id: 'mapa-ret-2',
        categoria: 'mapa',
        agendaId: 'agenda-ret-2',
        procedimentoFeitoId: 'pf-ret-2',
        dataISO: '2026-11-01',
        isRetorno: true,
        matchedItemId: 'item-1_retorno',
        mapaOverlay: { tipoMapaCodigo: 'retorno' },
        url: 'https://exemplo.com/map2.jpg',
      },
      {
        id: 'foto-antes-ret-2',
        categoria: 'antes',
        tipoFotoCodigo: 'ANTES',
        agendaId: 'agenda-ret-2',
        procedimentoFeitoId: 'pf-ret-2',
        dataISO: '2026-11-01',
        isRetorno: true,
        matchedItemId: 'item-1_retorno',
        url: 'https://exemplo.com/antes2.jpg',
      },
      {
        id: 'foto-pos-ret-2',
        categoria: 'pos_imediato',
        tipoFotoCodigo: 'POS_IMEDIATO',
        agendaId: 'agenda-ret-2',
        procedimentoFeitoId: 'pf-ret-2',
        dataISO: '2026-11-01',
        isRetorno: true,
        matchedItemId: 'item-1_retorno',
        url: 'https://exemplo.com/pos2.jpg',
      },
    ];

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={fotosDoPlano} />);

    // Deve exibir as visitas separadas
    expect(screen.getByText(/30 de out/i)).toBeInTheDocument();
    expect(screen.getByText(/01 de nov|1 de nov|Ontem/i)).toBeInTheDocument();

    // Rótulos clínicos de retoque devem estar presentes (renderizados com rótulo, sem contagem)
    expect(screen.getByText(/Antes \(Retoque\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Pós-Imediato \(Retoque\)/i)).toBeInTheDocument();
  });

  it('agrupa múltiplos procedimentos de retorno da mesma sessão em 1 única visita', () => {
    const plano = {
      id: 'plano-1',
      criadoEm: '2026-10-20T10:00:00Z',
      itens: [
        {
          id: 'item-1',
          catalogoNome: 'Biópsia de Pele',
          statusItem: 'finalizado',
          dataRealizacao: '2026-10-20',
          sessoes: [
            {
              id: 'sessao-ret-1',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-02',
              horaInicio: '15:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-sessao-compartilhada',
              procedimentoFeitoId: 'pf-ret-1',
            },
          ],
        },
        {
          id: 'item-2',
          catalogoNome: 'Sutura de Ferida',
          statusItem: 'finalizado',
          dataRealizacao: '2026-10-20',
          sessoes: [
            {
              id: 'sessao-ret-2',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-02',
              horaInicio: '15:02',
              statusCodigo: 'realizado',
              agendaId: 'agenda-sessao-compartilhada',
              procedimentoFeitoId: 'pf-ret-2',
            },
          ],
        },
        {
          id: 'item-3',
          catalogoNome: 'Drenagem de Abscesso',
          statusItem: 'finalizado',
          dataRealizacao: '2026-10-20',
          sessoes: [
            {
              id: 'sessao-ret-3',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-02',
              horaInicio: '15:05',
              statusCodigo: 'realizado',
              agendaId: 'agenda-sessao-compartilhada',
              procedimentoFeitoId: 'pf-ret-3',
            },
          ],
        },
      ],
    };

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={[]} />);

    // Deve exibir APENAS 1 card de visita de retorno contendo os 3 procedimentos agrupados
    const retornoHeaders = screen.getAllByText(/Visita \d+ · Retorno Clínico/i);
    expect(retornoHeaders).toHaveLength(1);

    // Todos os 3 procedimentos de retorno devem estar presentes no documento
    expect(screen.getByText(/Retorno Clínico · Biópsia de Pele/i)).toBeInTheDocument();
    expect(screen.getByText(/Retorno Clínico · Sutura de Ferida/i)).toBeInTheDocument();
    expect(screen.getByText(/Retorno Clínico · Drenagem de Abscesso/i)).toBeInTheDocument();
  });

  it('isola mapa de retorno desenhado sobre foto facial de avaliacao na visita de retorno e nao na visita de avaliacao', () => {
    const plano = {
      id: 'plano-1',
      criadoEm: '2026-11-02T10:00:00Z',
      itens: [
        {
          id: 'item-1',
          catalogoNome: 'Biópsia de Pele',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'sessao-pai',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-02',
              horaInicio: '10:00',
              statusCodigo: 'realizado',
              procedimentoFeitoId: 'pf-pai',
            },
            {
              id: 'sessao-ret-1',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-02',
              horaInicio: '16:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-ret-1',
              procedimentoFeitoId: 'pf-ret-1',
            },
          ],
        },
      ],
    };

    const fotosDoPlano = [
      {
        id: 'foto-facial-avaliacao',
        categoria: 'avaliacao',
        tipoFotoCodigo: 'AVALIACAO',
        dataISO: '2026-11-02',
        url: 'https://exemplo.com/facial.jpg',
      },
      {
        id: 'mapa-retorno',
        categoria: 'mapa',
        dataISO: '2026-11-02',
        isRetorno: true,
        matchedItemId: 'item-1_retorno',
        mapaOverlay: {
          tipoMapaCodigo: 'retorno',
          procedimentos: [{ procedimentoFeitoId: 'pf-ret-1' }],
        },
        url: 'https://exemplo.com/mapa-ret.jpg',
      },
    ];

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={fotosDoPlano} />);

    // Deve exibir o cabeçalho de Mapa de Retorno na visita de Retorno
    expect(screen.getByText(/Mapa de Retorno/i)).toBeInTheDocument();
    // E deve haver a seção de Avaliação Clínica
    expect(screen.getByText(/Avaliação Clínica & Mapeamento/i)).toBeInTheDocument();
  });

  it('posiciona visitas antecipadas na data real de execucao e exibe Realizado em data real no card', () => {
    const plano = {
      id: 'plano-1',
      criadoEm: '2026-11-01T10:00:00Z',
      itens: [
        {
          id: 'item-1',
          catalogoNome: 'Drenagem de Abscesso',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'sessao-futura',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-15',
              horaInicio: '08:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-futura',
              procedimentoFeitoId: 'pf-exec-1',
            },
          ],
        },
      ],
    };

    const procedimentosFeitos = [
      {
        id: 'pf-exec-1',
        agendaId: 'agenda-futura',
        criadoEm: '2026-11-02T14:30:00Z',
        horaInicio: '11:30',
      },
    ];

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={[]} procedimentosFeitos={procedimentosFeitos} />);

    // Deve exibir agrupado na data real de execucao (02/11/2026) e NÃO no dia 15 de nov
    expect(screen.getByText(/Visita 1 ·/i)).toBeInTheDocument();
    expect(screen.getByText(/2 de nov/i)).toBeInTheDocument();
    expect(screen.queryByText(/15 de nov/i)).not.toBeInTheDocument();
    // P1: hora curta no selo; "Realizado em …" saiu do cartão (a data real fica no cabeçalho da visita).
    expect(screen.getByText('Realizado · 11:30')).toBeInTheDocument();
    expect(screen.queryByText(/Realizado em/i)).toBeNull();
  });

  it('não exibe sessões de retorno canceladas ou reagendadas no Cronograma de Visitas', () => {
    const plano = {
      id: 'plano-1',
      criadoEm: '2026-10-20T10:00:00Z',
      itens: [
        {
          id: 'item-1',
          catalogoNome: 'Biópsia de Pele',
          statusItem: 'finalizado',
          dataRealizacao: '2026-10-25',
          sessoes: [
            {
              id: 'sessao-pai',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-10-25',
              horaInicio: '10:00',
              statusCodigo: 'realizado',
              procedimentoFeitoId: 'pf-pai',
            },
            {
              id: 'sessao-ret-cancelado',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-10',
              horaInicio: '08:00',
              statusCodigo: 'cancelado',
              agendaId: 'agenda-ret-cancelado',
            },
            {
              id: 'sessao-ret-reagendado',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-11',
              horaInicio: '09:00',
              statusCodigo: 'reagendado',
              agendaId: 'agenda-ret-reagendado',
            },
          ],
        },
      ],
    };

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={[]} />);

    expect(screen.queryByText(/Retorno Clínico/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Agendado/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/10 de nov/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/11 de nov/i)).not.toBeInTheDocument();
  });

  it('preserva sessões de retorno pendente e realizado no Cronograma de Visitas', () => {
    const plano = {
      id: 'plano-1',
      criadoEm: '2026-10-20T10:00:00Z',
      itens: [
        {
          id: 'item-1',
          catalogoNome: 'Biópsia de Pele',
          statusItem: 'finalizado',
          dataRealizacao: '2026-10-25',
          sessoes: [
            {
              id: 'sessao-pai-1',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-10-25',
              horaInicio: '10:00',
              statusCodigo: 'realizado',
              procedimentoFeitoId: 'pf-pai-1',
            },
            {
              id: 'sessao-ret-pendente',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-12',
              horaInicio: '14:00',
              statusCodigo: 'pendente',
              agendaId: 'agenda-ret-pendente',
            },
          ],
        },
        {
          id: 'item-2',
          catalogoNome: 'Drenagem de Abscesso',
          statusItem: 'finalizado',
          dataRealizacao: '2026-10-26',
          sessoes: [
            {
              id: 'sessao-pai-2',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-10-26',
              horaInicio: '11:00',
              statusCodigo: 'realizado',
              procedimentoFeitoId: 'pf-pai-2',
            },
            {
              id: 'sessao-ret-realizado',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-01',
              horaInicio: '15:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-ret-realizado',
              procedimentoFeitoId: 'pf-ret-realizado',
            },
          ],
        },
      ],
    };

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={[]} />);

    expect(screen.getByText(/12 de nov/i)).toBeInTheDocument();
    expect(screen.getByText(/1 de nov|01 de nov|Ontem/i)).toBeInTheDocument();
    expect(screen.getByText(/Retorno Clínico · Biópsia de Pele/i)).toBeInTheDocument();
    expect(screen.getByText(/Retorno Clínico · Drenagem de Abscesso/i)).toBeInTheDocument();
    // P1: o estado fica só no selo, com a hora curta; a data está no cabeçalho da visita.
    expect(screen.getByText('Agendado · 14:00')).toBeInTheDocument();
    expect(screen.queryByText(/Agendado em/i)).toBeNull();
  });

  it('separa PRODUTO_ETIQUETA em prateleira própria, resgata legado POS_IMEDIATO+[outro] e preserva POS_IMEDIATO sem tag', () => {
    const formatted = formatGaleriaLegendaForUpload('produto-etiqueta', 'Dysport lote #1');
    expect(formatted).toBe('[produto_etiqueta] Dysport lote #1');
    expect(parseGaleriaLegenda(formatted)).toMatchObject({
      categoria: GALERIA_CATEGORIA.PRODUTO_ETIQUETA,
      descricao: 'Dysport lote #1',
      hasExplicitTag: true,
    });
    expect(parseGaleriaLegenda('Toxina botulínica')).toMatchObject({
      categoria: GALERIA_CATEGORIA.OUTRO,
      hasExplicitTag: false,
    });

    const plano = {
      id: 'plano-prod-1',
      criadoEm: '2026-11-01T10:00:00Z',
      itens: [
        {
          id: 'item-p1',
          catalogoNome: 'Toxina Botulínica',
          statusItem: 'finalizado',
          dataRealizacao: '2026-11-02',
          sessoes: [
            {
              id: 'sessao-p1',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-02',
              horaInicio: '10:00',
              statusCodigo: 'realizado',
              agendaId: 'agenda-p1',
              procedimentoFeitoId: 'pf-p1',
            },
          ],
        },
      ],
    };

    const resolved = resolverFotosEPlanos(plano ? [plano] : [], [
      {
        id: 'foto-produto',
        procedimentoFeitoId: 'pf-p1',
        agendaId: 'agenda-p1',
        tipoFotoCodigo: 'PRODUTO_ETIQUETA',
        legenda: '[produto_etiqueta] Toxina Botulínica',
        dataReferencia: '2026-11-02',
        url: 'https://exemplo.com/produto.webp',
      },
      {
        id: 'foto-outro-legado',
        procedimentoFeitoId: 'pf-p1',
        agendaId: 'agenda-p1',
        tipoFotoCodigo: 'POS_IMEDIATO',
        legenda: '[outro] Frasco antigo',
        dataReferencia: '2026-11-02',
        url: 'https://exemplo.com/outro-legado.webp',
      },
      {
        id: 'foto-pos-sem-tag',
        procedimentoFeitoId: 'pf-p1',
        agendaId: 'agenda-p1',
        tipoFotoCodigo: 'POS_IMEDIATO',
        legenda: 'Toxina botulínica',
        dataReferencia: '2026-11-02',
        url: 'https://exemplo.com/pos-sem-tag.webp',
      },
    ]);

    const fotosDoPlano = resolved.fotosPorPlanoId['plano-prod-1'];
    expect(fotosDoPlano.find((f) => f.id === 'foto-produto')?.categoria).toBe('produto_etiqueta');
    expect(fotosDoPlano.find((f) => f.id === 'foto-outro-legado')?.categoria).toBe('outro');
    expect(fotosDoPlano.find((f) => f.id === 'foto-pos-sem-tag')?.categoria).toBe('pos_imediato');

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={fotosDoPlano} />);

    expect(screen.getByText('Produto / Etiqueta')).toBeInTheDocument();
    expect(screen.getByText('Pós-Imediato')).toBeInTheDocument();
    expect(screen.getByText('Outros Registros')).toBeInTheDocument();
  });

  it('não vaza PRODUTO_ETIQUETA para visita pura de Avaliação Clínica', () => {
    const plano = {
      id: 'plano-av-1',
      criadoEm: '2026-11-01T10:00:00Z',
      itens: [
        {
          id: 'item-av',
          catalogoNome: 'Toxina',
          statusItem: 'pendente',
          sessoes: [],
        },
      ],
    };
    const fotosDoPlano = [
      {
        id: 'f-av',
        categoria: 'avaliacao',
        tipoFotoCodigo: 'AVALIACAO',
        dataISO: '2026-11-01',
        url: 'https://exemplo.com/av.webp',
      },
      {
        id: 'f-prod-mesmo-dia',
        categoria: 'produto_etiqueta',
        tipoFotoCodigo: 'PRODUTO_ETIQUETA',
        dataISO: '2026-11-01',
        url: 'https://exemplo.com/prod.webp',
      },
    ];

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={fotosDoPlano} />);

    expect(screen.getByText('Avaliação')).toBeInTheDocument();
    expect(screen.queryByText(/Produto \/ Etiqueta/i)).not.toBeInTheDocument();
  });

  it('unifica foto de Avaliação e fotos do Procedimento na mesma Visita quando compartilham atendimento/agenda/pf', () => {
    const plano = {
      id: 'plano-no-dup-av',
      criadoEm: '2026-11-27T22:01:00Z',
      itens: [
        {
          id: 'item-bio',
          catalogoNome: 'Biópsia de Pele',
          statusItem: 'finalizado',
          dataRealizacao: '2026-11-27',
          sessoes: [
            {
              id: 'sessao-bio',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-27',
              horaInicio: '22:01',
              statusCodigo: 'realizado',
              agendaId: 'ag-bio-1',
              procedimentoFeitoId: 'pf-bio-1',
            },
          ],
        },
      ],
    };

    const resolved = resolverFotosEPlanos([plano], [
      {
        id: 'f-av-1',
        procedimentoFeitoId: 'pf-bio-1',
        agendaId: 'ag-bio-1',
        tipoFotoCodigo: 'AVALIACAO',
        legenda: '[avaliacao] Biópsia de Pele',
        dataReferencia: '2026-11-27',
        url: 'https://exemplo.com/av.webp',
      },
      {
        id: 'f-antes-1',
        procedimentoFeitoId: 'pf-bio-1',
        agendaId: 'ag-bio-1',
        tipoFotoCodigo: 'ANTES',
        legenda: '[antes] Biópsia de Pele',
        dataReferencia: '2026-11-27',
        url: 'https://exemplo.com/antes.webp',
      },
      {
        id: 'f-mapa-1',
        procedimentoFeitoId: 'pf-bio-1',
        agendaId: 'ag-bio-1',
        tipoFotoCodigo: 'MAPA',
        legenda: '[mapa] Frontal',
        dataReferencia: '2026-11-27',
        url: 'https://exemplo.com/mapa.webp',
      },
      {
        id: 'f-pos-1',
        procedimentoFeitoId: 'pf-bio-1',
        agendaId: 'ag-bio-1',
        tipoFotoCodigo: 'POS_IMEDIATO',
        legenda: '[pos_imediato] Biópsia de Pele',
        dataReferencia: '2026-11-27',
        url: 'https://exemplo.com/pos.webp',
      },
      {
        id: 'f-prod-1',
        procedimentoFeitoId: 'pf-bio-1',
        agendaId: 'ag-bio-1',
        tipoFotoCodigo: 'PRODUTO_ETIQUETA',
        legenda: '[produto_etiqueta] Biópsia de Pele',
        dataReferencia: '2026-11-27',
        url: 'https://exemplo.com/prod.webp',
      },
    ]);

    render(
      <PlanoVisitasTimeline
        plano={plano}
        fotosDoPlano={resolved.fotosPorPlanoId['plano-no-dup-av']}
        fotosPorPlanejamentoItemId={resolved.fotosPorPlanejamentoItemId}
      />,
    );

    // Visita unificada (1 consulta = 1 visita): badge Avaliação + Procedimento e 5 fotos no total
    expect(screen.getAllByText(/^Visita\s+\d+/i)).toHaveLength(1);
    expect(screen.getByText('Avaliação + Procedimento')).toBeInTheDocument();
    expect(screen.getAllByText('Avaliação')).toHaveLength(1);
    expect(screen.getByText('Antes')).toBeInTheDocument();
    expect(screen.getByText('Mapa de Aplicação')).toBeInTheDocument();
    expect(screen.getByText('Pós-Imediato')).toBeInTheDocument();
    expect(screen.getByText('Produto / Etiqueta')).toBeInTheDocument();
    expect(screen.getByText(/^5 fotos$/i)).toBeInTheDocument();
  });

  it('preserva múltiplas fotos de Avaliação sem mapaId e classifica corretamente overlays de avaliação e procedimento', () => {
    const plano = {
      id: 'plano-multi-av',
      criadoEm: '2026-11-27T10:00:00Z',
      itens: [
        {
          id: 'item-m1',
          catalogoNome: 'Toxina',
          statusItem: 'finalizado',
          dataRealizacao: '2026-11-27',
          sessoes: [
            {
              id: 'sessao-m1',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-27',
              horaInicio: '11:00',
              statusCodigo: 'realizado',
              agendaId: 'ag-m1',
              procedimentoFeitoId: 'pf-m1',
            },
          ],
        },
      ],
    };

    const fotosDoPlano = [
      {
        id: 'av-solta-1',
        categoria: 'avaliacao',
        tipoFotoCodigo: 'AVALIACAO',
        dataISO: '2026-11-27',
        url: 'https://exemplo.com/av1.webp',
      },
      {
        id: 'av-solta-2',
        categoria: 'avaliacao',
        tipoFotoCodigo: 'AVALIACAO',
        dataISO: '2026-11-27',
        url: 'https://exemplo.com/av2.webp',
      },
      {
        id: 'av-legada-outro-com-mapa-av',
        categoria: 'outro',
        dataISO: '2026-11-27',
        mapaOverlay: { id: 'mapa-av-1', tipoMapaCodigo: 'avaliacao', anguloCodigo: 'perfil' },
        url: 'https://exemplo.com/av-mapa.webp',
      },
      {
        id: 'av-com-mapa-proc',
        categoria: 'avaliacao',
        tipoFotoCodigo: 'AVALIACAO',
        procedimentoFeitoId: 'pf-m1',
        agendaId: 'ag-m1',
        dataISO: '2026-11-27',
        mapaOverlay: { id: 'mapa-proc-1', tipoMapaCodigo: 'procedimento', anguloCodigo: 'frontal' },
        url: 'https://exemplo.com/mapa-proc.webp',
      },
    ];

    render(<PlanoVisitasTimeline plano={plano} fotosDoPlano={fotosDoPlano} />);

    // 3 fotos de avaliação na Visita 1 (2 soltas + 1 com mapaOverlay de avaliação)
    expect(screen.getByText('Avaliação')).toBeInTheDocument();
    expect(screen.getByText(/^3 fotos$/i)).toBeInTheDocument();
    // Foto com mapaOverlay de procedimento aparece na Visita 2 sob Mapa de Aplicação (não em Avaliação)
    expect(screen.getByText('Mapa de Aplicação')).toBeInTheDocument();
    expect(screen.queryByText(/Outros Registros/i)).not.toBeInTheDocument();
  });

  it('separa duas consultas no mesmo dia por atendimentoId sem misturar fotos nem descrições', () => {
    const plano = {
      id: 'plano-mesmo-dia',
      itens: [
        {
          id: 'item-manha',
          catalogoNome: 'Toxina Manhã',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'ses-1',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-27',
              horaInicio: '09:00',
              statusCodigo: 'realizado',
              atendimentoId: 'at-manha',
              agendaId: 'ag-manha',
              procedimentoFeitoId: 'pf-manha',
            },
          ],
        },
        {
          id: 'item-tarde',
          catalogoNome: 'Peeling Tarde',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'ses-2',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-27',
              horaInicio: '16:00',
              statusCodigo: 'realizado',
              atendimentoId: 'at-tarde',
              agendaId: 'ag-tarde',
              procedimentoFeitoId: 'pf-tarde',
            },
          ],
        },
      ],
    };

    const procedimentosFeitos = [
      {
        id: 'pf-manha',
        atendimentoId: 'at-manha',
        agendaId: 'ag-manha',
        planejamentoItemId: 'item-manha',
        criadoEm: '2026-11-27T09:00:00-03:00',
        observacao: 'Descrição da consulta da manhã',
      },
      {
        id: 'pf-tarde',
        atendimentoId: 'at-tarde',
        agendaId: 'ag-tarde',
        planejamentoItemId: 'item-tarde',
        criadoEm: '2026-11-27T16:00:00-03:00',
        observacao: 'Descrição da consulta da tarde',
      },
    ];

    render(
      <PlanoVisitasTimeline
        plano={plano}
        procedimentosFeitos={procedimentosFeitos}
        fotosDoPlano={[
          {
            id: 'f-manha-av',
            atendimentoId: 'at-manha',
            tipoFotoCodigo: 'AVALIACAO',
            dataISO: '2026-11-27',
            url: 'https://exemplo.com/manha-av.webp',
          },
          {
            id: 'f-tarde-antes',
            atendimentoId: 'at-tarde',
            tipoFotoCodigo: 'ANTES',
            dataISO: '2026-11-27',
            url: 'https://exemplo.com/tarde-antes.webp',
          },
        ]}
      />,
    );

    expect(screen.getByText(/Visita 1/)).toBeInTheDocument();
    expect(screen.getByText(/Visita 2/)).toBeInTheDocument();
    expect(screen.getByText('Avaliação + Procedimento')).toBeInTheDocument();
    expect(screen.getByText('Descrição da consulta da manhã')).toBeInTheDocument();
    expect(screen.getByText('Descrição da consulta da tarde')).toBeInTheDocument();
    expect(screen.getByText('Avaliação')).toBeInTheDocument();
    expect(screen.getByText('Antes')).toBeInTheDocument();
  });

  it('unifica visita mista (Retorno + novo Procedimento no mesmo atendimentoId), ignora PF cancelado V170 e não vaza descrição do pai para retorno separado', () => {
    const textoLongo = `${'Observação detalhada contínua '.repeat(8)}fim.`;
    const plano = {
      id: 'plano-misto-v170',
      itens: [
        {
          id: 'item-tox',
          catalogoNome: 'Toxina Botulínica',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'ses-tox-pai',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-10',
              horaInicio: '10:00',
              statusCodigo: 'realizado',
              atendimentoId: 'at-dia1',
              agendaId: 'ag-tox-1',
              procedimentoFeitoId: 'pf-tox-1',
            },
            {
              id: 'ses-tox-ret',
              tipoProcedimentoCodigo: 'retorno',
              dataAgendamento: '2026-11-25',
              horaInicio: '14:00',
              statusCodigo: 'realizado',
              atendimentoId: 'at-misto',
              agendaId: 'ag-ret-1',
              procedimentoFeitoId: 'pf-ret-1',
            },
          ],
        },
        {
          id: 'item-preench',
          catalogoNome: 'Preenchimento Labial',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'ses-preench',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-25',
              horaInicio: '14:00',
              statusCodigo: 'realizado',
              atendimentoId: 'at-misto',
              agendaId: 'ag-preench',
              procedimentoFeitoId: 'pf-preench-ok',
            },
          ],
        },
      ],
    };

    const procedimentosFeitos = [
      {
        id: 'pf-tox-cancelado',
        statusCodigo: 'cancelado',
        planejamentoItemId: 'item-tox',
        observacao: 'NÃO DEVE APARECER (CANCELADO)',
        criadoEm: '2026-11-05T10:00:00-03:00',
      },
      {
        id: 'pf-tox-1',
        atendimentoId: 'at-dia1',
        agendaId: 'ag-tox-1',
        planejamentoItemId: 'item-tox',
        criadoEm: '2026-11-10T10:00:00-03:00',
        observacao: 'Descrição exclusiva do dia 1',
      },
      {
        id: 'pf-ret-1',
        atendimentoId: 'at-misto',
        agendaId: 'ag-ret-1',
        planejamentoItemId: 'item-tox',
        tipoProcedimentoCodigo: 'retorno',
        criadoEm: '2026-11-25T14:00:00-03:00',
        observacao: textoLongo,
      },
      {
        id: 'pf-preench-ok',
        atendimentoId: 'at-misto',
        agendaId: 'ag-preench',
        planejamentoItemId: 'item-preench',
        criadoEm: '2026-11-25T14:00:00-03:00',
        observacao: textoLongo,
      },
    ];

    render(
      <PlanoVisitasTimeline
        plano={plano}
        procedimentosFeitos={procedimentosFeitos}
        fotosDoPlano={[
          {
            id: 'f-mapa-proc',
            atendimentoId: 'at-misto',
            procedimentoFeitoId: 'pf-preench-ok',
            tipoFotoCodigo: 'MAPA',
            mapaOverlay: { id: 'm1', tipoMapaCodigo: 'procedimento' },
            url: 'https://exemplo.com/m1.webp',
          },
          {
            id: 'f-mapa-ret',
            atendimentoId: 'at-misto',
            procedimentoFeitoId: 'pf-ret-1',
            isRetorno: true,
            tipoFotoCodigo: 'MAPA',
            mapaOverlay: { id: 'm2', tipoMapaCodigo: 'retorno' },
            url: 'https://exemplo.com/m2.webp',
          },
        ]}
      />,
    );

    expect(screen.queryByText(/NÃO DEVE APARECER/i)).not.toBeInTheDocument();
    // Visita 1 (dia 1) tem apenas Descrição exclusiva do dia 1; Visita 2 (dia 25) deduplica textoLongo (1 bloco só)
    expect(screen.getAllByText('Descrição exclusiva do dia 1')).toHaveLength(1);
    expect(screen.getAllByText(textoLongo)).toHaveLength(1);
    // Ambas fotos na visita mista
    expect(screen.getByText('Mapa de Aplicação')).toBeInTheDocument();
    expect(screen.getByText('Mapa de Retorno')).toBeInTheDocument();
    expect(screen.getByText(/^2 fotos$/i)).toBeInTheDocument();
  });

  it('ordena categorias de foto com Avaliação em primeiro lugar antes de Antes', () => {
    const plano = {
      id: 'plano-ordem-fotos',
      itens: [
        {
          id: 'item-ord',
          catalogoNome: 'Laser',
          statusItem: 'finalizado',
          sessoes: [
            {
              id: 'ses-ord',
              tipoProcedimentoCodigo: 'procedimento',
              dataAgendamento: '2026-11-27',
              statusCodigo: 'realizado',
              atendimentoId: 'at-ord',
              procedimentoFeitoId: 'pf-ord',
            },
          ],
        },
      ],
    };

    const { container } = render(
      <PlanoVisitasTimeline
        plano={plano}
        fotosDoPlano={[
          {
            id: 'f-antes',
            atendimentoId: 'at-ord',
            tipoFotoCodigo: 'ANTES',
            dataISO: '2026-11-27',
            url: 'https://exemplo.com/antes.webp',
          },
          {
            id: 'f-av',
            atendimentoId: 'at-ord',
            tipoFotoCodigo: 'AVALIACAO',
            dataISO: '2026-11-27',
            url: 'https://exemplo.com/av.webp',
          },
        ]}
      />,
    );

    // A contagem fica só no cabeçalho "Fotos desta Visita"; os rótulos das categorias são só o nome.
    const rotulos = [...container.querySelectorAll('span.uppercase.font-extrabold')].map((s) => s.textContent);
    expect(rotulos.indexOf('Avaliação')).toBeGreaterThan(-1);
    expect(rotulos.indexOf('Avaliação')).toBeLessThan(rotulos.indexOf('Antes'));
  });
});
