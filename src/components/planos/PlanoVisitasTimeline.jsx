import React, { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { 
  Clock, 
  RotateCcw,
  Plus,
  CheckCircle2,
  CalendarClock,
  Sparkles,
  Zap,
  Camera,
  Eye,
  ChevronDown,
  FileText,
} from 'lucide-react';
import { GaleriaArquivoImage } from '../patients/GaleriaArquivoImage.jsx';
import { GaleriaMapaThumb } from '../patients/galeria/GaleriaMapaThumb.jsx';
import { GALERIA_CATEGORIA_LABELS } from '../../utils/pacienteGaleria.js';
import { GALERIA_CATEGORIA_BADGE_CLASS } from '../patients/galeria/galeriaUiConstants.js';
import { formatValorBrl } from '../../utils/planejamentoDraftUtils.js';
import { formatarDataCalendario, normalizarDataCalendario, somarDias, diaDoInstante, ehInstante, formatarInstante } from '../../utils/datasClinica.js';
import { useAgoraDaClinica } from '../hooks/useAgoraDaClinica.js';
import { PlanoFotoLightbox } from './PlanoFotoLightbox.jsx';
import { PlanoItemCard } from './PlanoItemCard.jsx';
import { calcularFaixaFotos } from './faixaFotosVisita.js';
import { isItemFinalizado } from '../../utils/planejamentoStatusUi.js';
import { isSessaoRetorno } from '../../utils/planejamentoSessoes.js';

const STATUS_SESSAO_IGNORADO_TIMELINE = new Set(['cancelado', 'reagendado', 'nao_compareceu', 'faltou']);
const STATUS_PF_CANCELADO = new Set(['cancelado', 'reagendado', 'nao_compareceu', 'faltou']);

function isSessaoIgnoradaNaTimeline(sessao) {
  const st = String(sessao?.statusCodigo ?? sessao?.status ?? '').trim().toLowerCase();
  return STATUS_SESSAO_IGNORADO_TIMELINE.has(st);
}

function ehPfCancelado(pf) {
  const st = String(pf?.statusCodigo ?? pf?.status ?? pf?.statusNome ?? '').trim().toLowerCase();
  return STATUS_PF_CANCELADO.has(st);
}

function pfEhRetorno(pf) {
  return Boolean(
    pf?.isRetoque ||
    pf?.procedimentoFeitoOrigemId ||
    String(pf?.tipoProcedimentoCodigo || '').toLowerCase() === 'retorno',
  );
}

function normalizarObsProcedimento(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed || null;
}

function TextoObservacaoExpansivel({ texto }) {
  const [state, setState] = useState({ key: texto, value: false });
  const expandido = state.key === texto ? state.value : false;
  const precisaExpandir = typeof texto === 'string' && (texto.length > 140 || texto.includes('\n'));

  return (
    <div className="min-w-0 flex-1 space-y-1">
      <p
        className={`text-[11px] leading-relaxed text-slate-600 whitespace-pre-line [overflow-wrap:anywhere] ${
          !expandido && precisaExpandir ? 'line-clamp-2' : ''
        }`}
      >
        {texto}
      </p>
      {precisaExpandir && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setState({ key: texto, value: !expandido });
          }}
          className="text-[11px] font-semibold text-[#00a88e] hover:underline"
        >
          {expandido ? 'Ver menos' : 'Ver mais'}
        </button>
      )}
    </div>
  );
}

function formatarTempoCadeira(minutos) {
  const m = Number(minutos) || 0;
  if (m <= 0) return '0 min';
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rest = m % 60;
    return `${h}h${rest ? String(rest).padStart(2, '0') : ''}`;
  }
  return `${m}min`;
}

/** @param {string} dataIso data de calendário  @param {string} hojeIso hoje no fuso da clínica */
function formatDataHumana(dataIso, hojeIso) {
  if (!dataIso) return '';
  const dataStr = normalizarDataCalendario(dataIso);

  if (hojeIso && dataStr === hojeIso) return 'Hoje';
  if (hojeIso && dataStr === somarDias(hojeIso, 1)) return 'Amanhã';

  return formatarDataCalendario(dataStr, { weekday: 'short', day: 'numeric', month: 'short' });
}

function ehFotoAvaliacaoPura(f) {
  const tipoMapa = String(f?.mapaOverlay?.tipoMapaCodigo || '').toLowerCase().trim();
  if (f?.isRetorno || tipoMapa === 'retorno' || tipoMapa === 'procedimento') return false;
  const cat = String(f?.categoria || '').toLowerCase().trim();
  const cod = String(f?.tipoFotoCodigo || f?.tipo_foto_codigo || '').toUpperCase().trim();
  return (
    cat === 'avaliacao' ||
    (cod === 'AVALIACAO' && cat !== 'mapa') ||
    Boolean(f?.isAvaliacao) ||
    tipoMapa === 'avaliacao'
  );
}

function PlanoVisitaGaleria({
  visita,
  pacienteId,
  fotosDoPlano = [],
  fotosPorPlanejamentoItemId = {},
  temVisitaAvaliacao = false,
  onSelectFoto,
  onVerGaleriaPlano,
}) {
  const [isExpandido, setIsExpandido] = useState(true);
  // Largura da faixa e lado da miniatura (w-20 / sm:w-24), medidos para caber tudo numa linha só.
  const faixaRef = useRef(null);
  const [medida, setMedida] = useState({ largura: 0, thumb: 0 });
  useLayoutEffect(() => {
    const el = faixaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const medir = () => {
      const largura = el.clientWidth || 0;
      const thumb = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 640px)')?.matches ? 96 : 80;
      setMedida((m) => (m.largura === largura && m.thumb === thumb ? m : { largura, thumb }));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isExpandido]);

  const fotos = useMemo(() => {
    const map = new Map();
    const isVisitaRetorno = Boolean(visita.isRetornoVisita);
    const isVisitaMista = Boolean(visita.temProcedimento && visita.temRetorno);

    const visitAtendimentoIds = new Set();
    if (visita.atendimentoIds instanceof Set) {
      visita.atendimentoIds.forEach((id) => visitAtendimentoIds.add(String(id).trim()));
    } else if (Array.isArray(visita.atendimentoIds)) {
      visita.atendimentoIds.forEach((id) => visitAtendimentoIds.add(String(id).trim()));
    }
    if (visita.atendimentoId) visitAtendimentoIds.add(String(visita.atendimentoId).trim());

    const visitAgendaIds = new Set();
    const visitPfIds = new Set();
    (visita.itens || []).forEach((it) => {
      if (it.atendimentoId) visitAtendimentoIds.add(String(it.atendimentoId).trim());
      if (it.sessao?.atendimentoId) visitAtendimentoIds.add(String(it.sessao.atendimentoId).trim());
      if (it.sessaoAtiva?.atendimentoId) visitAtendimentoIds.add(String(it.sessaoAtiva.atendimentoId).trim());
      if (it.sessaoRealizada?.atendimentoId) visitAtendimentoIds.add(String(it.sessaoRealizada.atendimentoId).trim());
      if (it.agendaId) visitAgendaIds.add(String(it.agendaId).trim());
      if (it.sessao?.agendaId) visitAgendaIds.add(String(it.sessao.agendaId).trim());
      if (it.sessaoAtiva?.agendaId) visitAgendaIds.add(String(it.sessaoAtiva.agendaId).trim());
      if (it.sessaoRealizada?.agendaId) visitAgendaIds.add(String(it.sessaoRealizada.agendaId).trim());
      if (it.procedimentoFeitoId) visitPfIds.add(String(it.procedimentoFeitoId).trim());
      if (it.sessao?.procedimentoFeitoId) visitPfIds.add(String(it.sessao.procedimentoFeitoId).trim());
      if (it.sessaoAtiva?.procedimentoFeitoId) visitPfIds.add(String(it.sessaoAtiva.procedimentoFeitoId).trim());
      if (it.sessaoRealizada?.procedimentoFeitoId) visitPfIds.add(String(it.sessaoRealizada.procedimentoFeitoId).trim());
    });
    if (visita.agendaId) visitAgendaIds.add(String(visita.agendaId).trim());

    const matchesVisit = (f) => {
      const fAtId = f.atendimentoId ? String(f.atendimentoId).trim() : null;
      const fAgId = f.agendaId ? String(f.agendaId).trim() : null;
      let fPfId = f.procedimentoFeitoId ? String(f.procedimentoFeitoId).trim() : null;
      if (!fPfId && f.mapaOverlay?.procedimentos && Array.isArray(f.mapaOverlay.procedimentos)) {
        const pWithPf = f.mapaOverlay.procedimentos.find((p) => p.procedimentoFeitoId);
        if (pWithPf) fPfId = String(pWithPf.procedimentoFeitoId).trim();
      }
      const fData = String(f.dataISO || f.dataReferencia || '').slice(0, 10);

      if (fAtId && visitAtendimentoIds.size > 0) {
        return visitAtendimentoIds.has(fAtId);
      }
      if (fAgId && visitAgendaIds.size > 0) {
        return visitAgendaIds.has(fAgId);
      }
      if (fPfId && visitPfIds.size > 0) {
        return visitPfIds.has(fPfId);
      }
      if (f.matchedItemId && visita.itens?.length > 0) {
        const itemMatch = visita.itens.some((it) => {
          const rawId = String(it.id || it.planejamentoItemId || it.tempId || '');
          const baseItemId = String(it.planejamentoItemId || it.id || '').replace(/_retorno$/, '');
          const isRet = Boolean(it.isRetorno || it.tipo === 'retorno' || rawId.endsWith('_retorno'));
          const key = isRet ? `${baseItemId}_retorno` : baseItemId;
          return f.matchedItemId === key;
        });
        if (itemMatch) return true;
      }
      if (fData && visita.data) {
        return fData === visita.data;
      }
      return false;
    };

    (visita.itens || []).forEach((it) => {
      const rawId = String(it.id || it.planejamentoItemId || it.tempId || '');
      const baseItemId = String(it.planejamentoItemId || it.id || '').replace(/_retorno$/, '');
      const isRetornoItem = Boolean(it.isRetorno || it.tipo === 'retorno' || rawId.endsWith('_retorno'));
      const lookupKey = isRetornoItem ? `${baseItemId}_retorno` : baseItemId;

      const fotosDoItem = fotosPorPlanejamentoItemId[lookupKey] || [];
      fotosDoItem.forEach((f) => {
        const key = String(f.id || f.fotoId || f.url);
        if (ehFotoAvaliacaoPura(f)) {
          if (visita.avaliacaoFotoKeys instanceof Set && !visita.avaliacaoFotoKeys.has(key)) return;
          if (!visita.isAvaliacaoVisita && temVisitaAvaliacao && !(visita.avaliacaoFotoKeys instanceof Set && visita.avaliacaoFotoKeys.has(key))) return;
        }
        if (!matchesVisit(f)) return;
        if (!map.has(key)) map.set(key, f);
      });
    });

    (fotosDoPlano || []).forEach((f) => {
      const tipoMapaOverlay = String(f.mapaOverlay?.tipoMapaCodigo || '').toLowerCase().trim();
      const fotoIsRetorno = Boolean(f.isRetorno || tipoMapaOverlay === 'retorno');
      const isFotoAvaliacao = ehFotoAvaliacaoPura(f);
      const key = String(f.id || f.fotoId || f.url);

      // Partição mutuamente exclusiva entre Visita de Avaliação e Visita Unificada (por avaliacaoFotoKeys)
      if (isFotoAvaliacao) {
        if (visita.avaliacaoFotoKeys instanceof Set) {
          if (!visita.avaliacaoFotoKeys.has(key)) return;
          if (!map.has(key)) map.set(key, f);
          return;
        }
        if (visita.isAvaliacaoVisita) {
          if (!map.has(key)) map.set(key, f);
          return;
        }
        if (temVisitaAvaliacao) return;
      } else if (visita.isAvaliacaoVisita) {
        return;
      }

      if (matchesVisit(f)) {
        if (isVisitaMista || fotoIsRetorno === isVisitaRetorno) {
          // Se a foto já tiver um matchedItemId específico, só descarta se NÃO for foto de avaliação
          if (f.matchedItemId && !isFotoAvaliacao && !visita.isAvaliacaoVisita) {
            const pertenceAEstaVisita = (visita.itens || []).some((it) => {
              const rawItId = String(it.id || it.planejamentoItemId || it.tempId || '');
              const baseItemId = String(it.planejamentoItemId || it.id || '').replace(/_retorno$/, '');
              const isRetIt = Boolean(it.isRetorno || it.tipo === 'retorno' || rawItId.endsWith('_retorno'));
              const expectedKey = isRetIt ? `${baseItemId}_retorno` : baseItemId;
              return f.matchedItemId === expectedKey;
            });
            if (!pertenceAEstaVisita) return;
          }
          if (!map.has(key)) map.set(key, f);
        }
      }
    });

    return Array.from(map.values());
  }, [
    visita.itens,
    visita.data,
    visita.isRetornoVisita,
    visita.isAvaliacaoVisita,
    visita.agendaId,
    visita.atendimentoId,
    visita.atendimentoIds,
    visita.avaliacaoFotoKeys,
    visita.temProcedimento,
    visita.temRetorno,
    fotosPorPlanejamentoItemId,
    fotosDoPlano,
    temVisitaAvaliacao,
  ]);

  // Agrupamento estrito por categoria clínica em prateleiras horizontais separadas
  const categoriasOrganizadas = useMemo(() => {
    const isVisitaRetorno = Boolean(visita.isRetornoVisita);
    const grupos = {
      antes: [],
      mapa: [],
      mapa_retorno: [],
      pos_imediato: [],
      depois: [],
      produto_etiqueta: [],
      avaliacao: [],
      outro: [],
    };

    fotos.forEach((f) => {
      const cat = String(f.categoria || '').toLowerCase().trim();
      const cod = String(f.tipoFotoCodigo || f.tipo_foto_codigo || '').toUpperCase().trim();
      const leg = String(f.legenda || '').toLowerCase();
      const tipoMapaOverlay = String(f.mapaOverlay?.tipoMapaCodigo || '').toLowerCase().trim();
      const isRetornoOverlay = tipoMapaOverlay === 'retorno';
      const isRetornoMapa = isRetornoOverlay || leg.includes('mapa de retorno');
      const isAv = cat === 'avaliacao' || cod === 'AVALIACAO' || Boolean(f.isAvaliacao) || tipoMapaOverlay === 'avaliacao';

      if (isRetornoMapa) grupos.mapa_retorno.push(f);
      else if (cod === 'PRODUTO_ETIQUETA' || cat === 'produto_etiqueta' || leg.includes('[produto_etiqueta]') || leg.includes('[produto-etiqueta]')) grupos.produto_etiqueta.push(f);
      else if (leg.includes('[outro]')) grupos.outro.push(f);
      else if (cod === 'POS_IMEDIATO' || cat === 'pos_imediato' || leg.includes('[pos_imediato]') || leg.includes('[pos-imediato]')) grupos.pos_imediato.push(f);
      else if (cat === 'mapa' || cod === 'MAPA' || tipoMapaOverlay === 'procedimento') grupos.mapa.push(f);
      else if (cat === 'depois' || cod === 'DEPOIS' || leg.includes('[depois]')) grupos.depois.push(f);
      else if (cat === 'antes' || cod === 'ANTES' || leg.includes('[antes]')) grupos.antes.push(f);
      else if (isAv) grupos.avaliacao.push(f);
      else grupos.outro.push(f);
    });

    // Deduplicação inteligente de fotos de avaliação:
    // Espelha o consolidado do plano: só deduplica por (mapaId + ângulo) fotos com mapaId;
    // fotos soltas sem mapaId permanecem todas preservadas (únicas por id).
    let fotosAvaliacao = grupos.avaliacao;
    if (fotosAvaliacao.length > 1) {
      const porMapaAngulo = new Map();
      const unicasSemMapa = new Map();
      fotosAvaliacao.forEach((f) => {
        const mapaId = f.mapaOverlay?.id || f.mapaOverlay?.mapaId || f.mapaId;
        if (mapaId) {
          const angulo = f.anguloFotoCodigo || f.angulo || f.mapaOverlay?.anguloCodigo || 'frontal';
          porMapaAngulo.set(`${mapaId}_${angulo}`, f);
        } else {
          const key = String(f.id || f.fotoId || f.url);
          if (!unicasSemMapa.has(key)) unicasSemMapa.set(key, f);
        }
      });
      fotosAvaliacao = [...porMapaAngulo.values(), ...unicasSemMapa.values()];
    }

    const ordem = [
      { key: 'avaliacao', label: 'Avaliação' },
      { key: 'antes', label: isVisitaRetorno ? 'Antes (Retoque)' : 'Antes' },
      { key: 'mapa', label: 'Mapa de Aplicação' },
      { key: 'mapa_retorno', label: 'Mapa de Retorno' },
      { key: 'pos_imediato', label: isVisitaRetorno ? 'Pós-Imediato (Retoque)' : 'Pós-Imediato' },
      { key: 'depois', label: isVisitaRetorno ? 'Resultado do Retorno' : 'Depois' },
      { key: 'produto_etiqueta', label: 'Produto / Etiqueta' },
      { key: 'outro', label: 'Outros Registros' },
    ];

    return ordem
      .map(({ key, label }) => ({
        key,
        label,
        fotos: key === 'avaliacao' ? fotosAvaliacao : (grupos[key] || []),
      }))
      .filter((c) => c.fotos.length > 0);
  }, [fotos, visita.isRetornoVisita]);

  const totalFotosVisiveis = categoriasOrganizadas.reduce((acc, c) => acc + c.fotos.length, 0);
  const faixa = useMemo(
    () => calcularFaixaFotos(categoriasOrganizadas, medida.largura, medida.thumb),
    [categoriasOrganizadas, medida],
  );
  // Última vaga da faixa: "+N" abre a galeria do plano.
  const botaoMais = faixa.restantes > 0 ? (
    <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onVerGaleriaPlano?.(faixa.primeiraOculta);
        }}
        title="Ver todas as fotos do plano"
        aria-label={`Ver mais ${faixa.restantes} ${faixa.restantes === 1 ? 'foto' : 'fotos'} na galeria do plano`}
        className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-lg font-bold flex items-center justify-center hover:border-[#00a88e] hover:bg-teal-50 hover:text-[#00a88e] transition-colors cursor-pointer select-none"
      >
        +{faixa.restantes}
      </button>
  ) : null;
  if (totalFotosVisiveis === 0) return null;

  return (
    <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2">
      {/* Cabeçalho da Seção com Botão de Ocultar/Recolher */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-[#00a88e]" />
          <span className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
            Fotos desta Visita
          </span>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            {totalFotosVisiveis} {totalFotosVisiveis === 1 ? 'foto' : 'fotos'}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsExpandido((prev) => !prev);
          }}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
        >
          <span>{isExpandido ? 'Recolher fotos' : 'Mostrar fotos'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              isExpandido ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Conteúdo Expansível: Linhas por Categoria com Estilo Padrão Neutro */}
      {isExpandido && (
        <div ref={faixaRef} className="flex flex-nowrap items-start gap-3 pt-1 overflow-hidden">
          {faixa.categorias.map(({ key, label, fotos: catFotos }, idxCat) => (
            <div key={key} className="inline-flex flex-col gap-1.5 shrink-0">
              {/* Cabeçalho da categoria: não alarga o grupo além das miniaturas */}
              <div className="flex w-0 min-w-full items-center">
                <span
                  className="max-w-full truncate px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200/90 shadow-2xs"
                  title={label}
                >
                  {label}
                </span>
              </div>

              {/* Miniaturas lado a lado (a contagem fica só no cabeçalho) */}
              <div className="flex items-center gap-2">
                {catFotos.map((f) => {
                  const hasMarkup = Boolean(f.mapaOverlay?.marcacoes?.length) || Boolean(f.mapaOverlay?.pontos?.length) || Boolean(f.pontos?.length);
                  return (
                    <div
                      key={f.id || f.fotoId || f.url}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectFoto(f, catFotos);
                      }}
                      className="group relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shadow-2xs hover:border-[#00a88e] hover:shadow-md hover:scale-[1.03] transition-all cursor-pointer select-none"
                      title={f.descricaoLegenda || f.nomeProcedimento || 'Clique para ampliar com zoom'}
                    >
                      {hasMarkup ? (
                        <GaleriaMapaThumb
                          url={f.url}
                          mapaOverlay={f.mapaOverlay || (f.pontos ? { pontos: f.pontos } : null)}
                          pacienteId={pacienteId}
                          fotoId={f.fotoId || f.id}
                          alt={f.descricaoLegenda || 'Mapa de aplicação'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <GaleriaArquivoImage
                          url={f.url}
                          pacienteId={pacienteId}
                          fotoId={f.fotoId || f.id}
                          alt={f.descricaoLegenda || 'Foto do procedimento'}
                          imgClassName="w-full h-full object-cover"
                        />
                      )}

                      {/* Hover overlay com ícone de zoom */}
                      <div className="absolute inset-0 bg-slate-950/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                        <span className="p-1 rounded-full bg-white/90 text-slate-800 shadow-xs">
                          <Eye className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })}
                {faixa.restantes > 0 && idxCat === faixa.categorias.length - 1 && botaoMais}
              </div>
            </div>
          ))}
          {faixa.categorias.length === 0 && botaoMais}
        </div>
      )}
    </div>
  );
}

export function PlanoVisitasTimeline({
  plano,
  pacienteId,
  fotosDoPlano = [],
  fotosPorPlanejamentoItemId = {},
  canCrud = true,
  canBaixa = true,
  canReagendar = true,
  canAgendar = true,
  mutating = false,
  onAgendarItem,
  onAgendarRetornoItem,
  onReagendarItem,
  onIniciarAtendimentoItem,
  onIniciarAtendimentoVisita,
  onDarBaixa,
  onEdit,
  onRemover,
  onAdicionarProcedimento,
  catalogoOptions = [],
  selecionados = new Set(),
  onToggleSelecao,
  termosFaltantes = [],
  procedimentosFeitos = [],
}) {
  const { hojeIso, fuso } = useAgoraDaClinica();
  const [lightboxData, setLightboxData] = useState(null); // { foto, fotos }

  const itens = useMemo(() => Array.isArray(plano?.itens) ? plano.itens : [], [plano]);

  const catalogoMap = useMemo(() => {
    const map = new Map();
    catalogoOptions.forEach((c) => {
      map.set(String(c.id), c);
      if (c.catalogoProcedimentoSaudeId) {
        map.set(String(c.catalogoProcedimentoSaudeId), c);
      }
    });
    return map;
  }, [catalogoOptions]);

  // Contagem de vezes que o paciente já fez determinado procedimento no histórico
  const contagemProcedimentosFeitos = useMemo(() => {
    const map = new Map();
    (procedimentosFeitos || []).forEach((proc) => {
      const id = String(proc.catalogoProcedimentoSaudeId || proc.id || '').trim();
      const nome = String(proc.nomeProcedimento || proc.nome || '').trim().toLowerCase();
      if (id) map.set(id, (map.get(id) || 0) + 1);
      if (nome) map.set(nome, (map.get(nome) || 0) + 1);
    });
    return map;
  }, [procedimentosFeitos]);

  const getVezesFeitas = (item) => {
    const id = String(item.catalogoProcedimentoSaudeId || item.catalogoId || '').trim();
    const nome = String(item.catalogoNome || '').trim().toLowerCase();
    return (id && contagemProcedimentosFeitos.get(id)) || (nome && contagemProcedimentosFeitos.get(nome)) || 0;
  };

  // Separação em dois grupos: Itens Sem Data (Pool não agendado) e Itens Agendados (Visitas)
  const { poolSemData, visitasAgrupadas } = useMemo(() => {
    const semData = [];
    const gruposPorData = new Map();
    const pfsValidos = (procedimentosFeitos || []).filter((pf) => !ehPfCancelado(pf));

    const garantirGrupo = (groupKey, baseDados = {}) => {
      if (!gruposPorData.has(groupKey)) {
        gruposPorData.set(groupKey, {
          key: groupKey,
          data: baseDados.data || null,
          dataHoraInicio: baseDados.dataHoraInicio || null,
          atendimentoId: baseDados.atendimentoId || null,
          atendimentoIds: new Set(baseDados.atendimentoId ? [String(baseDados.atendimentoId).trim()] : []),
          agendaIds: new Set(baseDados.agendaId ? [String(baseDados.agendaId).trim()] : []),
          procedimentoFeitoIds: new Set(),
          observacoesSet: new Set(),
          avaliacaoFotoKeys: new Set(),
          temProcedimento: false,
          temRetorno: false,
          temAvaliacao: false,
          isRetornoVisita: Boolean(baseDados.isRetornoVisita),
          isAvaliacaoVisita: Boolean(baseDados.isAvaliacaoVisita),
          tituloVisita: baseDados.tituloVisita || null,
          agendaId: baseDados.agendaId || null,
          itens: [],
        });
      }
      return gruposPorData.get(groupKey);
    };

    const registrarHoraGrupo = (grupo, hora) => {
      if (!hora) return;
      const h = String(hora).slice(0, 5);
      if (!grupo.dataHoraInicio || h < grupo.dataHoraInicio) {
        grupo.dataHoraInicio = h;
      }
    };

    const resolverExecucaoReal = ({
      agendaId,
      procedimentoFeitoId,
      basePlanejamentoItemId,
      catalogoProcedimentoSaudeId,
      dataRef,
      isRetorno,
    }) => {
      let pfEncontrado = null;
      const alvoRetorno = Boolean(isRetorno);

      // 1. Match exato por procedimentoFeitoId
      if (procedimentoFeitoId) {
        const pfTarget = String(procedimentoFeitoId).trim();
        pfEncontrado = pfsValidos.find((pf) => String(pf.id || pf.procedimentoFeitoId || '').trim() === pfTarget) || null;
      }

      // 2. Match específico por agendaId
      if (!pfEncontrado && agendaId) {
        const agTarget = String(agendaId).trim();
        pfEncontrado = pfsValidos.find((pf) => {
          const pfAgId = String(pf.agendaId || pf.agenda?.id || '').trim();
          return pfAgId && pfAgId === agTarget;
        }) || null;
      }

      // 3. Match por planejamentoItemId respeitando ret vs pai
      if (!pfEncontrado && basePlanejamentoItemId) {
        pfEncontrado = pfsValidos.find((pf) => {
          const pfPlanItemId = pf.planejamentoItemId ? String(pf.planejamentoItemId).replace(/_retorno$/, '').trim() : null;
          return pfPlanItemId === basePlanejamentoItemId && pfEhRetorno(pf) === alvoRetorno;
        }) || null;
      }

      // 4. Contingência por catálogo + dia + ret vs pai (legado sem link direto)
      if (!pfEncontrado && catalogoProcedimentoSaudeId && dataRef) {
        const catTarget = String(catalogoProcedimentoSaudeId).trim();
        const diaTarget = String(dataRef).slice(0, 10);
        pfEncontrado = pfsValidos.find((pf) => {
          const pfCatId = String(pf.catalogoProcedimentoSaudeId || pf.catalogoId || '').trim();
          const pfDia = pf.criadoEm ? diaDoInstante(pf.criadoEm, fuso) : null;
          return pfCatId === catTarget && pfDia === diaTarget && pfEhRetorno(pf) === alvoRetorno;
        }) || null;
      }

      if (!pfEncontrado) return null;

      const dataReal = pfEncontrado.criadoEm ? diaDoInstante(pfEncontrado.criadoEm, fuso) : null;
      let horaReal = null;
      if (pfEncontrado.horaInicio) {
        const h = pfEncontrado.horaInicio;
        horaReal = ehInstante(h) ? formatarInstante(h, fuso, 'hora') : String(h).slice(0, 5);
      } else if (pfEncontrado.criadoEm) {
        try {
          const dt = new Date(pfEncontrado.criadoEm);
          horaReal = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: fuso });
        } catch {
          horaReal = String(pfEncontrado.criadoEm).slice(11, 16);
        }
      }

      return {
        procedimentoFeitoId: String(pfEncontrado.id || pfEncontrado.procedimentoFeitoId || '').trim(),
        atendimentoId: pfEncontrado.atendimentoId || pfEncontrado.atendimento?.id || null,
        dataReal,
        horaReal,
        observacao: normalizarObsProcedimento(pfEncontrado.observacao),
      };
    };

    itens.forEach((item) => {
      const sessaoRealizadaItem = item.sessaoRealizada || (Array.isArray(item.sessoes) ? item.sessoes.find((s) => String(s.statusCodigo).toLowerCase() === 'realizado' && !isSessaoRetorno(s)) : null);
      const sessaoAtivaItem = item.sessaoAtiva || (Array.isArray(item.sessoes) ? item.sessoes.find((s) => !isSessaoRetorno(s) && String(s.statusCodigo).toLowerCase() !== 'realizado' && !isSessaoIgnoradaNaTimeline(s)) : null);

      const isRealizado = isItemFinalizado(item.statusItem ?? item.statusItemNome);
      const basePlanejamentoItemId = String(item.planejamentoItemId || item.id || '').replace(/_retorno$/, '').trim();
      const agIdItem = sessaoRealizadaItem?.agendaId || sessaoAtivaItem?.agendaId || item.agendaId;
      const dataRefItem = sessaoRealizadaItem?.dataAgendamento || sessaoAtivaItem?.dataAgendamento || item.dataRealizacao || item.dataPlanejada || null;
      const execReal = isRealizado ? resolverExecucaoReal({
        agendaId: agIdItem,
        procedimentoFeitoId: sessaoRealizadaItem?.procedimentoFeitoId || item.procedimentoFeitoId,
        basePlanejamentoItemId,
        catalogoProcedimentoSaudeId: item.catalogoProcedimentoSaudeId || item.catalogoId,
        dataRef: dataRefItem,
        isRetorno: false,
      }) : null;

      const atendimentoIdItem =
        execReal?.atendimentoId ||
        sessaoRealizadaItem?.atendimentoId ||
        sessaoAtivaItem?.atendimentoId ||
        item.atendimentoId ||
        null;

      const dataRealExecucao = execReal?.dataReal || item.dataRealizacao || item.realizadoEm || item.dataAtendimento;
      const horaRealExecucao = execReal?.horaReal || item.horaRealizacao;

      const dataIso =
        (isRealizado && dataRealExecucao)
          ? dataRealExecucao
          : (sessaoAtivaItem?.dataAgendamento ||
             sessaoRealizadaItem?.dataAgendamento ||
             item.dataPlanejada ||
             (isRealizado ? hojeIso : null));
      const dataKey = dataIso ? String(dataIso).slice(0, 10) : null;
      const pfIdItem = execReal?.procedimentoFeitoId || item.procedimentoFeitoId || sessaoRealizadaItem?.procedimentoFeitoId || null;

      const itemEnriquecido = {
        ...item,
        atendimentoId: atendimentoIdItem,
        dataRealizacao: dataRealExecucao || item.dataRealizacao,
        horaRealizacao: horaRealExecucao || item.horaRealizacao,
        procedimentoFeitoId: pfIdItem,
        sessaoRealizada: sessaoRealizadaItem ? {
          ...sessaoRealizadaItem,
          atendimentoId: execReal?.atendimentoId || sessaoRealizadaItem.atendimentoId || null,
          dataRealizacao: dataRealExecucao || sessaoRealizadaItem.dataRealizacao,
          horaRealizacao: horaRealExecucao || sessaoRealizadaItem.horaRealizacao,
          procedimentoFeitoId: pfIdItem,
        } : (item.sessaoRealizada || null),
        sessaoAtiva: sessaoAtivaItem || item.sessaoAtiva || null,
      };

      if (!dataKey) {
        semData.push(itemEnriquecido);
      } else {
        const groupKey = atendimentoIdItem ? `at_${String(atendimentoIdItem).trim()}` : dataKey;
        const horaItem =
          (isRealizado && horaRealExecucao) ||
          item.sessaoAtiva?.horaInicio ||
          item.sessaoRealizada?.horaInicio ||
          item.horaInicio ||
          item.horaRealizacao ||
          null;
        const visitGroup = garantirGrupo(groupKey, {
          data: dataKey,
          dataHoraInicio: horaItem ? String(horaItem).slice(0, 5) : null,
          atendimentoId: atendimentoIdItem,
          agendaId: agIdItem || null,
        });
        registrarHoraGrupo(visitGroup, horaItem);
        visitGroup.temProcedimento = true;
        if (atendimentoIdItem) {
          visitGroup.atendimentoIds.add(String(atendimentoIdItem).trim());
          if (!visitGroup.atendimentoId) visitGroup.atendimentoId = String(atendimentoIdItem).trim();
        }
        if (agIdItem) visitGroup.agendaIds.add(String(agIdItem).trim());
        if (pfIdItem) visitGroup.procedimentoFeitoIds.add(String(pfIdItem).trim());
        if (execReal?.observacao) visitGroup.observacoesSet.add(execReal.observacao);
        visitGroup.itens.push(itemEnriquecido);
      }

      // VÍNCULO DE RETORNO DO PLANO
      let sessoesRetorno = (Array.isArray(item.sessoes) && item.sessoes.length > 0)
        ? item.sessoes.filter((s) => isSessaoRetorno(s) && !isSessaoIgnoradaNaTimeline(s))
        : [];

      if (sessoesRetorno.length === 0) {
        const fallback = [item.sessaoRetornoAtiva, item.sessaoRetornoRealizada]
          .filter((s) => s && !isSessaoIgnoradaNaTimeline(s));
        if (fallback.length > 0) {
          sessoesRetorno = fallback;
        }
      }

      // Se ainda não tiver sessão de retorno, mas houver fotos de retorno em fotosPorPlanejamentoItemId, sintetiza
      if (sessoesRetorno.length === 0) {
        const fotosRetorno = fotosPorPlanejamentoItemId[`${basePlanejamentoItemId}_retorno`];
        if (Array.isArray(fotosRetorno) && fotosRetorno.length > 0) {
          const retornoDataIso = String(fotosRetorno[0].dataISO || fotosRetorno[0].dataReferencia || '').slice(0, 10);
          if (retornoDataIso) {
            sessoesRetorno = [{
              atendimentoId: fotosRetorno[0].atendimentoId || null,
              dataAgendamento: retornoDataIso,
              horaInicio: fotosRetorno[0].registradoEm ? formatarInstante(fotosRetorno[0].registradoEm, fuso, 'hora') : null,
              statusCodigo: 'realizado',
              isSynthetic: true,
            }];
          }
        }
      }

      sessoesRetorno.forEach((sessaoRetorno, sIdx) => {
        const isRetornoRealizado =
          String(sessaoRetorno?.statusCodigo).toLowerCase() === 'realizado' ||
          Boolean(sessaoRetorno?.dataRealizacao) ||
          Boolean(sessaoRetorno?.horaRealizacao) ||
          sessaoRetorno === item.sessaoRetornoRealizada;
        const isPaiRealizado = isItemFinalizado(item.statusItem ?? item.statusItemNome);

        const retExecReal = isRetornoRealizado ? resolverExecucaoReal({
          agendaId: sessaoRetorno?.agendaId || null,
          procedimentoFeitoId: sessaoRetorno?.procedimentoFeitoId || item.sessaoRetornoRealizada?.procedimentoFeitoId,
          basePlanejamentoItemId,
          catalogoProcedimentoSaudeId: item.catalogoProcedimentoSaudeId || item.catalogoId,
          dataRef: sessaoRetorno?.dataRealizacao || sessaoRetorno?.dataAgendamento || null,
          isRetorno: true,
        }) : null;

        const retAtendimentoId = retExecReal?.atendimentoId || sessaoRetorno?.atendimentoId || null;
        const dataRealRetorno = retExecReal?.dataReal || sessaoRetorno?.dataRealizacao;
        const horaRealRetorno = retExecReal?.horaReal || sessaoRetorno?.horaRealizacao;

        const retornoDataIso = (isRetornoRealizado && dataRealRetorno)
          ? dataRealRetorno
          : sessaoRetorno?.dataAgendamento;
        if (!retornoDataIso) return;
        const retornoKey = String(retornoDataIso).slice(0, 10);
        const pfIdRetorno =
          retExecReal?.procedimentoFeitoId ||
          sessaoRetorno?.procedimentoFeitoId ||
          (isRetornoRealizado ? item.sessaoRetornoRealizada?.procedimentoFeitoId : null) ||
          null;

        const sessaoRetornoEnriquecida = {
          ...sessaoRetorno,
          atendimentoId: retAtendimentoId,
          dataRealizacao: dataRealRetorno || sessaoRetorno?.dataRealizacao,
          horaRealizacao: horaRealRetorno || sessaoRetorno?.horaRealizacao,
          procedimentoFeitoId: pfIdRetorno,
        };

        const retornoItem = {
          ...item,
          observacao: null,
          id: `${basePlanejamentoItemId}_retorno${sIdx > 0 ? `_${sIdx}` : ''}`,
          planejamentoItemId: basePlanejamentoItemId,
          catalogoNome: `Retorno Clínico · ${item.catalogoNome || 'Procedimento'}`,
          isRetorno: true,
          tipo: 'retorno',
          tipoProcedimentoCodigo: 'retorno',
          statusItem: isRetornoRealizado ? 'finalizado' : 'agendado',
          statusItemNome: isRetornoRealizado ? 'Finalizado' : 'Agendado',
          atendimentoId: retAtendimentoId,
          dataPlanejada: retornoDataIso,
          dataRealizacao: dataRealRetorno || null,
          horaRealizacao: horaRealRetorno || null,
          horaInicio: (isRetornoRealizado && horaRealRetorno) ? horaRealRetorno : sessaoRetorno.horaInicio,
          sessaoAtiva: isRetornoRealizado ? null : sessaoRetorno,
          sessaoRealizada: isRetornoRealizado ? sessaoRetornoEnriquecida : null,
          sessaoRetornoAtiva: null,
          sessaoRetornoRealizada: null,
          agendaId: sessaoRetorno?.agendaId || null,
          procedimentoFeitoId: pfIdRetorno,
          procedimentoFeitoOrigemId:
            sessaoRetorno?.procedimentoFeitoOrigemId ||
            item.sessaoRetornoAtiva?.procedimentoFeitoOrigemId ||
            item.sessaoRetornoRealizada?.procedimentoFeitoOrigemId ||
            item.procedimentoFeitoId ||
            item.sessaoRealizada?.procedimentoFeitoId ||
            item.procedimentoFeitoOrigemId ||
            null,
          valorOrcado: 0,
          dataPaiReal:
            item.sessaoAtiva?.dataAgendamento ||
            item.sessaoRealizada?.dataAgendamento ||
            item.dataRealizacao ||
            item.dataPlanejada ||
            null,
          horaPaiReal: item.sessaoAtiva?.horaInicio || item.sessaoRealizada?.horaInicio || null,
          statusPai: isPaiRealizado ? 'realizado' : (item.sessaoAtiva ? 'agendado' : 'planejado'),
          planoTitulo: plano?.titulo || plano?.nome || 'Plano de Tratamento',
        };

        const retSessionKey = sessaoRetorno?.agendaId
          ? `ag_${sessaoRetorno.agendaId}`
          : (retExecReal?.procedimentoFeitoId ? `pf_${retExecReal.procedimentoFeitoId}` : `item_${basePlanejamentoItemId}`);
        const groupKey = retAtendimentoId
          ? `at_${String(retAtendimentoId).trim()}`
          : `${retornoKey}_ret_${retSessionKey}`;
        const horaRetorno = (isRetornoRealizado && horaRealRetorno) ? horaRealRetorno : (sessaoRetorno.horaInicio || null);

        const visitGroup = garantirGrupo(groupKey, {
          data: retornoKey,
          dataHoraInicio: horaRetorno ? String(horaRetorno).slice(0, 5) : null,
          atendimentoId: retAtendimentoId,
          agendaId: sessaoRetorno?.agendaId || null,
          isRetornoVisita: true,
        });
        registrarHoraGrupo(visitGroup, horaRetorno);
        visitGroup.temRetorno = true;
        if (retAtendimentoId) {
          visitGroup.atendimentoIds.add(String(retAtendimentoId).trim());
          if (!visitGroup.atendimentoId) visitGroup.atendimentoId = String(retAtendimentoId).trim();
        }
        if (sessaoRetorno?.agendaId) {
          visitGroup.agendaIds.add(String(sessaoRetorno.agendaId).trim());
          if (!visitGroup.agendaId) visitGroup.agendaId = sessaoRetorno.agendaId;
        }
        if (pfIdRetorno) visitGroup.procedimentoFeitoIds.add(String(pfIdRetorno).trim());
        if (retExecReal?.observacao) visitGroup.observacoesSet.add(retExecReal.observacao);
        visitGroup.itens.push(retornoItem);
      });
    });

    // Partição mutuamente exclusiva das fotos puras de avaliação: unifica por ID ou cria visita dedicada
    const fotosDeAvaliacao = (fotosDoPlano || []).filter((f) => ehFotoAvaliacaoPura(f));
    const gruposNaoAvaliacao = Array.from(gruposPorData.values()).filter((g) => !g.isAvaliacaoVisita);

    fotosDeAvaliacao.forEach((f) => {
      const fKey = String(f.id || f.fotoId || f.url);
      const fAtId = f.atendimentoId ? String(f.atendimentoId).trim() : null;
      const fAgId = f.agendaId ? String(f.agendaId).trim() : null;
      const fPfId = f.procedimentoFeitoId ? String(f.procedimentoFeitoId).trim() : null;

      let matchedVisit = null;
      if (fAtId) {
        matchedVisit = gruposNaoAvaliacao.find((g) => g.atendimentoIds.has(fAtId)) || null;
      }
      if (!matchedVisit && fAgId) {
        matchedVisit = gruposNaoAvaliacao.find((g) => g.agendaIds.has(fAgId)) || null;
      }
      if (!matchedVisit && fPfId) {
        matchedVisit = gruposNaoAvaliacao.find((g) => g.procedimentoFeitoIds.has(fPfId)) || null;
      }

      if (matchedVisit) {
        matchedVisit.temAvaliacao = true;
        matchedVisit.avaliacaoFotoKeys.add(fKey);
        return;
      }

      const rawData = String(f.dataISO || f.dataReferencia || '').slice(0, 10);
      let dataAvaliacao = rawData && rawData !== 'sem-data' ? rawData : null;
      let horaAvaliacao = dataAvaliacao && f.registradoEm ? formatarInstante(f.registradoEm, fuso, 'hora') : null;
      if (!dataAvaliacao && plano?.criadoEm) {
        dataAvaliacao = diaDoInstante(plano.criadoEm, fuso);
        horaAvaliacao = formatarInstante(plano.criadoEm, fuso, 'hora');
      }
      if (!dataAvaliacao) dataAvaliacao = hojeIso;
      if (!dataAvaliacao) return;

      const evalKey = fAtId ? `at_${fAtId}` : `${dataAvaliacao}_avaliacao`;
      const evalGroup = garantirGrupo(evalKey, {
        data: dataAvaliacao,
        dataHoraInicio: horaAvaliacao || '00:00',
        atendimentoId: fAtId,
        isAvaliacaoVisita: true,
        tituloVisita: 'Avaliação Clínica & Mapeamento',
      });
      if (horaAvaliacao) registrarHoraGrupo(evalGroup, horaAvaliacao);
      if (fAtId) evalGroup.atendimentoIds.add(fAtId);
      evalGroup.avaliacaoFotoKeys.add(fKey);
    });

    const visitas = Array.from(gruposPorData.values())
      .map((v) => ({
        ...v,
        observacoes: Array.from(v.observacoesSet),
        isRetornoVisita: !v.isAvaliacaoVisita && v.temRetorno && !v.temProcedimento,
      }))
      .sort((a, b) => {
        const cmp = a.data.localeCompare(b.data);
        if (cmp !== 0) return cmp;
        if (a.isAvaliacaoVisita && !b.isAvaliacaoVisita) return -1;
        if (!a.isAvaliacaoVisita && b.isAvaliacaoVisita) return 1;
        const cmpHora = String(a.dataHoraInicio || '').localeCompare(String(b.dataHoraInicio || ''));
        if (cmpHora !== 0) return cmpHora;
        return String(a.key || '').localeCompare(String(b.key || ''));
      });
    return { poolSemData: semData, visitasAgrupadas: visitas };
  }, [itens, fotosDoPlano, fotosPorPlanejamentoItemId, plano, fuso, hojeIso, procedimentosFeitos]);

  const temVisitaAvaliacao = useMemo(
    () => visitasAgrupadas.some((v) => v.isAvaliacaoVisita),
    [visitasAgrupadas],
  );

  // Tempo total e valor do pool sem data
  const duracaoSemData = useMemo(() => {
    return poolSemData.reduce((acc, i) => {
      const c = catalogoMap.get(String(i.catalogoProcedimentoSaudeId || i.catalogoId));
      return acc + (Number(c?.duracaoMin) || 30);
    }, 0);
  }, [poolSemData, catalogoMap]);

  const valorSemData = useMemo(() => {
    return poolSemData.reduce((acc, i) => acc + (Number(i.valorOrcado) || 0), 0);
  }, [poolSemData]);

  // Fotos e Mapas consolidados do Plano (com deduplicação inteligente por mapa e ângulo)
  const fotosAvaliacao = useMemo(() => {
    const mapaSeen = new Map();
    const semMapa = [];

    (fotosDoPlano || []).forEach((f) => {
      const mapaId = f.mapaOverlay?.id || f.mapaOverlay?.mapaId || f.mapaId;
      const angulo = f.anguloFotoCodigo || f.angulo || f.mapaOverlay?.anguloCodigo || 'frontal';
      if (mapaId) {
        mapaSeen.set(`${mapaId}_${angulo}`, f);
      } else {
        semMapa.push(f);
      }
    });

    const unicasSemMapa = new Map();
    semMapa.forEach((f) => {
      const key = String(f.id || f.fotoId || f.url);
      if (!unicasSemMapa.has(key)) unicasSemMapa.set(key, f);
    });

    return [...mapaSeen.values(), ...unicasSemMapa.values()];
  }, [fotosDoPlano]);

  return (
    <div className="space-y-4">
      {/* ── BLOCO 1: "ESCOLHIDOS, SEM DATA" (CONTAINER TRACEJADO - TOPO DO PLANO) ── */}
      {poolSemData.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            <span>Escolhidos, sem data</span>
            <span className="font-semibold normal-case text-slate-400">
              {poolSemData.length} procedimento{poolSemData.length !== 1 ? 's' : ''} ·{' '}
              {formatarTempoCadeira(duracaoSemData)} de cadeira · {formatValorBrl(valorSemData)}
            </span>
          </div>

          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-3 shadow-2xs space-y-2">
            {poolSemData.map((item) => {
              const key = String(item.id || item.planejamentoItemId || item.tempId);
              const isSel = selecionados.has(key);
              const cat = catalogoMap.get(String(item.catalogoProcedimentoSaudeId || item.catalogoId));
              const vezes = getVezesFeitas(item);
              const temTermo = termosFaltantes.some(
                (tf) => String(tf.catalogoId) === String(item.catalogoProcedimentoSaudeId || item.catalogoId)
              );

              return (
                <PlanoItemCard
                  key={key}
                  item={item}
                  plano={plano}
                  planoTitulo={plano?.titulo || plano?.nome || 'Plano de Tratamento'}
                  visitaLabel="No plano"
                  canCrud={canCrud}
                  canBaixa={canBaixa}
                  canReagendar={canReagendar}
                  canAgendar={canAgendar}
                  mutating={mutating}
                  onAgendarItem={onAgendarItem}
                  onAgendarRetornoItem={onAgendarRetornoItem}
                  onReagendarItem={onReagendarItem}
                  onIniciarAtendimento={onIniciarAtendimentoItem}
                  onDarBaixa={onDarBaixa}
                  onEdit={onEdit}
                  onRemover={onRemover}
                  selecionavel={true}
                  selecionado={isSel}
                  onToggleSelecao={() => onToggleSelecao?.(key)}
                  vezesFeitas={vezes}
                  temTermoPendente={temTermo}
                  duracaoMin={cat?.duracaoMin}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* ── BLOCO 2: CRONOGRAMA DE VISITAS ── */}
      {visitasAgrupadas.length > 0 && (
        <div className="space-y-3">
          <div className="px-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Cronograma de Visitas
          </div>

          <div className="relative pl-4 border-l-2 border-[#00a88e] space-y-4">
            {visitasAgrupadas.map((visita, idx) => {
              const duracaoVisita = visita.itens.reduce((acc, it) => {
                const c = catalogoMap.get(String(it.catalogoProcedimentoSaudeId || it.catalogoId));
                return acc + (Number(c?.duracaoMin) || 30);
              }, 0);

              const todosFinalizados =
                Boolean(visita.isAvaliacaoVisita) ||
                (visita.itens.length > 0 &&
                  visita.itens.every((it) => {
                    const s = String(it.statusItem || it.statusItemNome || '').toLowerCase();
                    return s === 'finalizado' || s === 'realizado';
                  }));

              return (
                <div key={visita.key || `${visita.data}_${idx}`} className="relative">
                  <span
                    className={`absolute -left-[21.5px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow-2xs ${
                      todosFinalizados ? 'bg-emerald-500' : 'bg-[#00a88e]'
                    }`}
                  />

                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                        <span className="font-bold text-slate-900 text-[13px]">
                          Visita {idx + 1} ·{' '}
                          {visita.isAvaliacaoVisita
                            ? 'Avaliação Clínica & Mapeamento · '
                            : visita.isRetornoVisita
                              ? 'Retorno Clínico · '
                              : ''}
                          {formatDataHumana(visita.data, hojeIso)}
                        </span>
                        {!visita.isAvaliacaoVisita && visita.temAvaliacao && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                            Avaliação + Procedimento
                          </span>
                        )}
                        {visita.dataHoraInicio && (
                          <span className="text-[11px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                            {String(visita.dataHoraInicio).slice(0, 5)}
                          </span>
                        )}
                        {duracaoVisita > 0 && !visita.isAvaliacaoVisita && (
                          <span className="text-[11px] text-slate-400">
                            ({formatarTempoCadeira(duracaoVisita)})
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {(() => {
                          const termosPendentesVisita = visita.itens.filter((it) => {
                            const cid = String(it.catalogoProcedimentoSaudeId || it.catalogoId || '');
                            return termosFaltantes.some(
                              (tf) =>
                                String(tf.catalogoProcedimentoSaudeId || tf.catalogoId || tf.id || '') === cid ||
                                (tf.catalogos && tf.catalogos.some((c) => String(c.id || c.catalogoProcedimentoSaudeId) === cid)),
                            );
                          }).length;
                          if (termosPendentesVisita > 0) {
                            return (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                {termosPendentesVisita} {termosPendentesVisita === 1 ? 'TERMO PENDENTE' : 'TERMOS PENDENTES'}
                              </span>
                            );
                          }
                          return null;
                        })()}

                        {visita.itens.length > 1 && (todosFinalizados || visita.isRetornoVisita) && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                            {visita.itens.length} procedimentos
                          </span>
                        )}

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            todosFinalizados
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : visita.isRetornoVisita
                                ? 'bg-cyan-50 text-cyan-800 border border-cyan-200'
                                : 'bg-teal-50 text-teal-800 border border-teal-200'
                          }`}
                        >
                          {todosFinalizados
                            ? 'Concluída'
                            : visita.isRetornoVisita
                              ? 'Retorno Clínico'
                              : `${visita.itens.length} procedimento${visita.itens.length !== 1 ? 's' : ''}`}
                        </span>

                        {!todosFinalizados && canBaixa && !visita.isRetornoVisita && !visita.isAvaliacaoVisita && visita.itens.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onIniciarAtendimentoVisita?.(visita, plano);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00a88e] hover:bg-[#008f79] text-white text-xs font-bold shadow-2xs transition-all select-none active:scale-95"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>Iniciar visita ({visita.itens.length})</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {visita.itens.length > 0 && (
                      <div className="space-y-1.5">
                        {visita.itens.map((item) => {
                          const key = String(item.id || item.planejamentoItemId || item.tempId);
                          const isSel = selecionados.has(key);
                          const cat = catalogoMap.get(String(item.catalogoProcedimentoSaudeId || item.catalogoId));
                          const vezes = getVezesFeitas(item);
                          const temTermo = termosFaltantes.some(
                            (tf) => String(tf.catalogoId) === String(item.catalogoProcedimentoSaudeId || item.catalogoId)
                          );

                          return (
                            <PlanoItemCard
                              key={key}
                              item={item}
                              plano={plano}
                              planoTitulo={plano?.titulo || plano?.nome || 'Plano de Tratamento'}
                              visitaLabel={`Visita ${idx + 1}${visita.isRetornoVisita ? ' (Retorno Clínico)' : ''}`}
                              visitaData={visita.data}
                              visitaHora={visita.dataHoraInicio}
                              canCrud={canCrud}
                              canBaixa={canBaixa}
                              canReagendar={canReagendar}
                              canAgendar={canAgendar}
                              mutating={mutating}
                              onAgendarItem={onAgendarItem}
                              onAgendarRetornoItem={onAgendarRetornoItem}
                              onReagendarItem={onReagendarItem}
                              onIniciarAtendimento={onIniciarAtendimentoItem}
                              onDarBaixa={onDarBaixa}
                              onEdit={onEdit}
                              onRemover={onRemover}
                              selecionavel={true}
                              selecionado={isSel}
                              onToggleSelecao={() => onToggleSelecao?.(key)}
                              vezesFeitas={vezes}
                              temTermoPendente={temTermo}
                              duracaoMin={cat?.duracaoMin}
                            />
                          );
                        })}
                      </div>
                    )}

                    {/* DESCRIÇÃO CLÍNICA DA VISITA (UNIFICADA POR ATENDIMENTO) */}
                    {visita.observacoes?.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-slate-50/70 border border-slate-200/80 flex items-start gap-2">
                        <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <TextoObservacaoExpansivel texto={visita.observacoes.join('\n\n')} />
                      </div>
                    )}

                    {/* GALERIA DE FOTOS DA VISITA */}
                    <PlanoVisitaGaleria
                      visita={visita}
                      pacienteId={pacienteId}
                      fotosDoPlano={fotosDoPlano}
                      fotosPorPlanejamentoItemId={fotosPorPlanejamentoItemId}
                      temVisitaAvaliacao={temVisitaAvaliacao}
                      onSelectFoto={(f, fotosVisita) => setLightboxData({ foto: f, fotos: fotosVisita })}
                      onVerGaleriaPlano={(fotoInicial) => {
                        // Mesma galeria do "Ver Todas as Fotos"; começa na primeira foto que ficou de fora.
                        const inicial = fotosAvaliacao.find(
                          (f) => fotoInicial && (f.id || f.fotoId || f.url) === (fotoInicial.id || fotoInicial.fotoId || fotoInicial.url),
                        );
                        setLightboxData({ foto: inicial || fotosAvaliacao[0] || fotoInicial, fotos: fotosAvaliacao.length ? fotosAvaliacao : [fotoInicial] });
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DICA DE SELEÇÃO V6 — plano concluído ou encerrado é estado final: sem seleção, sem dica */}
      {plano?.statusCodigo === 'ativo' && (
        <div className="py-1 text-center text-xs text-slate-400 font-medium">
          Toque em dois ou mais procedimentos e use <strong className="text-slate-600 font-semibold">Agendar juntos</strong> — vira um agendamento só.
        </div>
      )}

      {/* GALERIA CONSOLIDADA DE TODAS AS FOTOS E REGISTROS DESTE PLANO (MASTER GALLERY) */}
      {fotosAvaliacao.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-teal-100 bg-teal-50/40 p-2.5 shadow-2xs">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-100 text-[#00a88e]">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-800">
                {fotosAvaliacao.length} {fotosAvaliacao.length === 1 ? 'Foto / Mapa deste Plano' : 'Fotos / Mapas deste Plano'}
              </span>
              <span className="block text-[10px] text-slate-500 font-medium">
                Galeria consolidada de todas as visitas e registros deste plano
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {fotosAvaliacao.slice(0, 3).map((f) => (
              <div
                key={f.id || f.fotoId || f.url}
                onClick={() => setLightboxData({ foto: f, fotos: fotosAvaliacao })}
                className="h-7 w-7 rounded-md overflow-hidden border border-teal-200 cursor-pointer hover:border-[#00a88e] hover:scale-105 transition-transform"
                title={f.descricaoLegenda || 'Ver foto'}
              >
                {Boolean(f.mapaOverlay?.marcacoes?.length) || Boolean(f.mapaOverlay?.pontos?.length) || Boolean(f.pontos?.length) ? (
                  <GaleriaMapaThumb
                    url={f.url}
                    mapaOverlay={f.mapaOverlay || (f.pontos ? { pontos: f.pontos } : null)}
                    pacienteId={pacienteId}
                    fotoId={f.fotoId || f.id}
                    alt="Thumb"
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                ) : (
                  <GaleriaArquivoImage
                    url={f.url}
                    pacienteId={pacienteId}
                    fotoId={f.fotoId || f.id}
                    alt="Thumb"
                    imgClassName="w-full h-full object-cover"
                  />
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setLightboxData({ foto: fotosAvaliacao[0], fotos: fotosAvaliacao })}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#00a88e] hover:bg-teal-50 hover:border-[#00a88e] transition-colors cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Ver Todas as Fotos</span>
            </button>
          </div>
        </div>
      )}

      {/* BOTÃO PARA ADICIONAR PROCEDIMENTO DIRETO NO PLANO */}
      {canCrud && onAdicionarProcedimento && (
        <button
          type="button"
          onClick={() => onAdicionarProcedimento(plano.id)}
          className="w-full py-2 border-2 border-dashed border-slate-200 hover:border-[#00a88e] rounded-xl text-slate-600 hover:text-[#00a88e] bg-slate-50/50 hover:bg-teal-50/20 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Adicionar procedimento a este plano</span>
        </button>
      )}

      {/* LIGHTBOX MODAL */}
      {lightboxData && (
        <PlanoFotoLightbox
          foto={lightboxData.foto}
          fotos={lightboxData.fotos}
          pacienteId={pacienteId}
          onClose={() => setLightboxData(null)}
        />
      )}
    </div>
  );
}
