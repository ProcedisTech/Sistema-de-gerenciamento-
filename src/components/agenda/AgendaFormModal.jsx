import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X, ChevronDown, Calendar, Lock, Plus, AlertTriangle, FileText, CheckCircle2 } from 'lucide-react';
import { useUsuarioLogado } from '../../hooks/useUsuarioLogado.js';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { PacienteSearchInput } from './PacienteSearchInput.jsx';
import { CalendarioMensal } from './CalendarioMensal.jsx';
import { PainelA_SlotsHorario } from './PainelA_SlotsHorario.jsx';
import { ProcedimentoSearchInput } from './ProcedimentoSearchInput.jsx';
import { ProcedimentosMultiSeletor } from './ProcedimentosMultiSeletor.jsx';
import { RetornoOrigemSelect } from './RetornoOrigemSelect.jsx';
import { ProfissionalSearchInput } from './ProfissionalSearchInput.jsx';
import { AgendaFormDataHoraSheet } from './AgendaFormDataHoraSheet.jsx';
import { formatAgendaDateTimeCta } from './agendaFormModalUtils.js';
import { UnsavedChangesModal } from '../shared/UnsavedChangesModal.jsx';
import {
  deriveDuracaoFromRange,
  deriveHoraFimReal,
  deriveRangePhase,
} from '../../utils/agendaRangeSelection.js';
import { formatDataPt } from '../../utils/planejamentoDraftUtils.js';
import {
  nomeProcedimentoRaiz,
} from './retornoOrigemUtils.js';
import {
  TIPO_ATENDIMENTO_CONSULTA,
  TIPO_ATENDIMENTO_PROCEDIMENTO,
  TIPO_ATENDIMENTO_RETORNO,
} from '../../utils/agendaTipoProcedimento.js';

const TIPO_ATENDIMENTO_OPTIONS = [
  { value: TIPO_ATENDIMENTO_PROCEDIMENTO, label: 'Procedimento' },
  { value: TIPO_ATENDIMENTO_RETORNO, label: 'Retorno' },
  { value: TIPO_ATENDIMENTO_CONSULTA, label: 'Consulta' },
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] focus-visible:ring-offset-1';

const SELECT_TIPO_CLASS =
  `h-[38px] w-full rounded-xl border border-ink-200 bg-white py-2 pl-16 pr-3 text-sm text-ink-800 outline-none focus:border-[#14B8A6] focus:ring-2 focus:ring-[#e6f7f5] disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500 ${FOCUS_RING}`;

const FIELD_TAG =
  'pointer-events-none absolute left-2.5 top-1/2 z-[1] -translate-y-1/2 text-[10px] font-bold uppercase tracking-wide text-ink-400';

function formatDataResumida(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  if (!y || !m || !d) return '';
  return `${d}/${m}`;
}

function phaseSubtitle(rangePhase, horaInicio) {
  if (rangePhase === 'awaitingEnd' && horaInicio) {
    return `Horários · término após ${String(horaInicio).slice(0, 5)}`;
  }
  if (rangePhase === 'complete') {
    return 'Horários · intervalo definido';
  }
  return 'Horários · selecione o início';
}

function resolveProfissionalNome(agenda) {
  const id = String(agenda.roleUserIdAgenda || '').trim();
  if (!id) return '';
  const fromEquipe = (agenda.equipeList || []).find((p) => String(p.roleUserId) === id);
  if (fromEquipe?.nome) return fromEquipe.nome;
  return agenda.editingAppointment?.profissionalNome || '';
}

function buildResumo({ form, agenda, rangePhase, duracaoTotalMin, horaFimReal, procedimentosSelecionados }) {
  const partes = [];
  if (form.pacienteNome) partes.push(form.pacienteNome);
  const tipo = form.tipoAtendimento || TIPO_ATENDIMENTO_PROCEDIMENTO;
  if (tipo === TIPO_ATENDIMENTO_RETORNO || form.agendamentoTipoRetorno) {
    if (form.retornoOrigemNome) {
      partes.push(`Retorno: ${form.retornoOrigemNome}`);
    } else {
      const pai = (form.procedimentosFeitosRaiz || []).find(
        (r) => String(r.id) === String(form.procedimentoFeitoOrigemId),
      );
      partes.push(pai ? `Retorno: ${pai.catalogoProcedimentoNome || pai.nome}` : 'Retorno');
    }
  } else if (tipo === TIPO_ATENDIMENTO_CONSULTA) {
    partes.push('Consulta');
  } else if (procedimentosSelecionados.length > 0) {
    const nomes = procedimentosSelecionados.map((p) => p.nome).join(', ');
    partes.push(nomes);
  }
  if (form.data) {
    const [y, m, d] = form.data.split('-');
    partes.push(`${d}/${m}/${y}`);
  }
  if (rangePhase === 'complete') {
    partes.push(`${form.horaInicio}–${horaFimReal} (${duracaoTotalMin} min)`);
  } else if (form.horaInicio) {
    partes.push(`${form.horaInicio} (selecione o término)`);
  }
  const profNome = resolveProfissionalNome(agenda);
  if (profNome) partes.push(profNome);
  return partes.join(' · ');
}

const OBS_TEXTAREA_CLASS =
  'mt-2 w-full resize-none rounded-xl border border-ink-200 px-3 py-2 text-sm text-ink-800 outline-none transition-[height] placeholder:text-ink-300 focus:border-vivid-teal-400 focus:ring-2 focus:ring-vivid-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] focus-visible:ring-offset-1';

function ObservacoesField({ value, onChange, className = 'shrink-0', compact = false }) {
  const [expanded, setExpanded] = useState(false);
  const textareaRef = useRef(null);
  const hasText = Boolean(String(value || '').trim());
  const showTextarea = expanded || hasText;

  useEffect(() => {
    if (!expanded || hasText) return undefined;
    const id = requestAnimationFrame(() => textareaRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [expanded, hasText]);

  if (!showTextarea) {
    return (
      <div className={className}>
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setExpanded(true)}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-2 text-sm font-medium text-[#0f766e] hover:bg-vivid-teal-50 ${FOCUS_RING}`}
        >
          <Plus className="h-4 w-4" aria-hidden />
          {compact ? '+ observação' : 'Adicionar observação'}
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      {!compact ? (
        <p className="py-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
          Observações <span className="font-normal normal-case text-[#6b7280]">(opcional)</span>
        </p>
      ) : null}
      <textarea
        ref={textareaRef}
        value={value || ''}
        onChange={onChange}
        maxLength={500}
        rows={compact ? 2 : 3}
        aria-label="Observações"
        aria-expanded={true}
        placeholder="Observação (opcional)…"
        className={OBS_TEXTAREA_CLASS}
      />
    </div>
  );
}

export function AgendaFormModal({ agenda }) {
  const { ehProfissionalClinico, roleUserId: roleLogadoId } = useUsuarioLogado();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [dispSheetOpen, setDispSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultadosSalvar, setResultadosSalvar] = useState(null);

  // ── Estado local de procedimentos selecionados ──────────────────────────────
  // Array de { id, nome, tipoCodigo, duracaoMin, duracaoSelecionada }
  // fonte autoritativa de IDs: form.catalogoProcedimentoSaudeIds (sincronizados via handlers)
  const [procedimentosSelecionados, setProcedimentosSelecionados] = useState([]);
  const procedimentosSelecionadosRef = useRef([]);
  const prevIdsRef = useRef([]);
  const [procSearchExpanded, setProcSearchExpanded] = useState(false);
  const [retornoOrigemExpanded, setRetornoOrigemExpanded] = useState(false);
  const procSearchWrapRef = useRef(null);
  const modalPanelRef = useRef(null);

  const aplicarProcedimentosSelecionados = useCallback((proximos) => {
    procedimentosSelecionadosRef.current = proximos;
    setProcedimentosSelecionados(proximos);
  }, []);

  // Hidratação: sincroniza chips com form.catalogoProcedimentoSaudeIds
  // Roda quando: (A) ids mudaram OU (B) há chips fallback resolvíveis pelo catálogo
  useEffect(() => {
    const ids = agenda.form.catalogoProcedimentoSaudeIds ?? [];
    const opts = agenda.procedimentoOptions ?? [];
    const prevIds = prevIdsRef.current;
    const current = procedimentosSelecionadosRef.current;

    const idsIguais =
      ids.length === prevIds.length && ids.every((id, i) => id === prevIds[i]);

    // Condição B: chip fallback + catálogo já chegou
    const temFallbackResolvivel =
      idsIguais &&
      current.some(
        (p) => p.nome === '(Procedimento)' && opts.find((o) => String(o.id) === String(p.id))
      );

    if (idsIguais && !temFallbackResolvivel) return;

    prevIdsRef.current = ids;

    if (ids.length === 0) {
      aplicarProcedimentosSelecionados([]);
      return;
    }

    const proximos = ids.map((id) => {
      const existente = current.find((p) => p.id === id);
      const opt = opts.find((o) => String(o.id) === String(id));
      const planoIdMap = agenda.planoItemEscolhidoPorCatalogo?.[id] ?? null;
      if (opt) {
        // Se já existe com nome real, preserva (inclusive duracaoSelecionada e metadados do plano)
        if (existente && existente.nome !== '(Procedimento)') return existente;
        return {
          id: opt.id,
          nome: opt.nome,
          tipoCodigo: opt.tipoCodigo,
          duracaoMin: opt.duracaoMin,
          duracaoSelecionada: existente?.duracaoSelecionada ?? (agenda.grupoReagendarDuracoes?.[id] ?? opt.duracaoMin),
          planejamentoItemId: existente?.planejamentoItemId ?? planoIdMap,
          isPlano: existente?.isPlano ?? (planoIdMap ? true : undefined),
          planoTitulo: existente?.planoTitulo,
          sessaoNumero: existente?.sessaoNumero,
        };
      }
      // Catálogo ainda não chegou — fallback temporário
      return (
        existente ?? {
          id,
          nome: '(Procedimento)',
          tipoCodigo: '',
          duracaoMin: 45,
          duracaoSelecionada: 45,
          planejamentoItemId: planoIdMap,
          isPlano: planoIdMap ? true : undefined,
        }
      );
    });
    aplicarProcedimentosSelecionados(proximos);
  }, [
    agenda.form.catalogoProcedimentoSaudeIds,
    agenda.procedimentoOptions,
    agenda.planoItemEscolhidoPorCatalogo,
    agenda.grupoReagendarDuracoes,
    aplicarProcedimentosSelecionados,
  ]);

  // ── Derivados ───────────────────────────────────────────────────────────────
  const isReagendar = agenda.modalMode === 'reagendar';
  const lockPlanejamento = Boolean(agenda.isModoPlanejamento);
  const lockPatient = Boolean(agenda.patientSelectLocked);
  void ehProfissionalClinico;
  void roleLogadoId;
  const papelPresente = Boolean(String(agenda.roleUserIdAgenda || '').trim());
  const roleUserIdFiltro = String(agenda.roleUserIdAgenda || '').trim();
  const profissionalFixado = isReagendar || lockPlanejamento || (agenda.canSeeAgendaMulti === false && papelPresente);
  const horarioComProfissionalDoTopo = profissionalFixado || Boolean(roleUserIdFiltro);
  const rangePhase = deriveRangePhase(agenda.form.horaInicio, agenda.form.horaFimSlot);
  const duracaoTotalMin =
    rangePhase === 'complete'
      ? deriveDuracaoFromRange(agenda.form.horaInicio, agenda.form.horaFimSlot)
      : 0;
  const horaFimReal =
    rangePhase === 'complete' ? deriveHoraFimReal(agenda.form.horaFimSlot) : '';

  const dayModelForSlots = agenda.form.data && agenda.dispDaySlots ? agenda.dispDaySlots : null;

  const tipoAtendimento = agenda.form.tipoAtendimento || TIPO_ATENDIMENTO_PROCEDIMENTO;
  const tipoAtendimentoLocked = Boolean(agenda.form.tipoAtendimentoLocked);
  const isModoRetorno = tipoAtendimento === TIPO_ATENDIMENTO_RETORNO;
  const isModoProcedimento = tipoAtendimento === TIPO_ATENDIMENTO_PROCEDIMENTO;
  const origemId = `${agenda.form.procedimentoFeitoOrigemId || ''}`.trim();
  const planejamentoItemId = String(agenda.form.planejamentoItemId || '').trim();
  const isRetornoSemSeletorPai =
    isModoRetorno && (
      Boolean(agenda.form.retornoOrigemNome && !retornoOrigemExpanded) ||
      (Boolean(origemId || planejamentoItemId) && (agenda.retornoTemVinculoPlano || agenda.retornoPaiPreselecionado))
    );

  const temPaciente = Boolean(String(agenda.form.pacienteId || '').trim());
  const raizesHistorico = agenda.form.procedimentosFeitosRaiz || [];
  const raizesPlano = agenda.form.planejamentoItensRaiz || [];
  const raizesLoading = Boolean(agenda.form.procedimentosRaizLoading);
  const raizesVazias =
    isModoRetorno &&
    temPaciente &&
    !isRetornoSemSeletorPai &&
    !raizesLoading &&
    !agenda.form.procedimentosRaizError &&
    raizesHistorico.length === 0 &&
    raizesPlano.length === 0;
  const retornoSemPaciente = isModoRetorno && !temPaciente && !isRetornoSemSeletorPai;
  const temOrigemSelecionada = Boolean(origemId || planejamentoItemId || agenda.form.retornoOrigemNome);

  const confirmDisabled =
    !temPaciente ||
    (isModoProcedimento && !(agenda.form.catalogoProcedimentoSaudeIds?.length > 0)) ||
    (isModoRetorno &&
      !isRetornoSemSeletorPai &&
      (!temOrigemSelecionada || retornoSemPaciente || raizesVazias || raizesLoading)) ||
    !agenda.form.data ||
    !agenda.form.horaInicio ||
    !agenda.form.horaFimSlot ||
    !agenda.roleUserIdAgenda;

  // Reset de procedimentos selecionados na troca de paciente quando não em modo travado e sem pré-carregamento
  const prevModalPacienteIdRef = useRef(agenda.form.pacienteId);
  useEffect(() => {
    if (prevModalPacienteIdRef.current !== agenda.form.pacienteId) {
      prevModalPacienteIdRef.current = agenda.form.pacienteId;
      const idsAtuais = agenda.form.catalogoProcedimentoSaudeIds ?? [];
      if (!lockPlanejamento && idsAtuais.length === 0) {
        prevIdsRef.current = [];
        aplicarProcedimentosSelecionados([]);
      }
    }
  }, [agenda.form.pacienteId, agenda.form.catalogoProcedimentoSaudeIds, lockPlanejamento, aplicarProcedimentosSelecionados]);

  // Reset expanders when tipo changes
  useEffect(() => {
    setProcSearchExpanded(false);
    setRetornoOrigemExpanded(false);
  }, [tipoAtendimento]);

  // Auto-collapse procedimento search after selection
  useEffect(() => {
    if (procedimentosSelecionados.length > 0) {
      setProcSearchExpanded(false);
    }
  }, [procedimentosSelecionados.length]);

  // Auto-collapse retorno origem after selection
  useEffect(() => {
    if (origemId) {
      setRetornoOrigemExpanded(false);
    }
  }, [origemId]);

  // Foto do formulário ao abrir: o que já veio preenchido (horário clicado, paciente do perfil) não conta.
  const formAoAbrirRef = useRef(null);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);
  useEffect(() => {
    formAoAbrirRef.current = agenda.modalMode ? agenda.form : null;
    setConfirmarDescarte(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir/fechar
  }, [agenda.modalMode]);

  // Se a duração muda e o dia selecionado deixa de comportar, limpa data + range.
  useEffect(() => {
    const iso = agenda.form.data;
    if (!iso) return;
    const cells = agenda.dispCalendarioHeatmap?.cells;
    if (!Array.isArray(cells) || cells.length === 0) return;
    const cell = cells.find((c) => c?.iso === iso);
    if (!cell || !cell.inCurrentMonth) return;
    if (cell.clickable) return;
    agenda.updateForm('data', '');
    agenda.clearRangeSelection?.();
    // Mantém a foto em sincronia: limpeza automática não é edição do usuário.
    if (formAoAbrirRef.current?.data === iso) formAoAbrirRef.current = { ...formAoAbrirRef.current, data: '', horaInicio: '' };
  }, [agenda.form.data, agenda.dispCalendarioHeatmap, agenda]);

  const resumoTexto = buildResumo({
    form: agenda.form,
    agenda,
    rangePhase,
    duracaoTotalMin,
    horaFimReal,
    procedimentosSelecionados,
  });

  // CTA mobile (botão que abre o sheet de data/horário)
  const ctaLabelRaw = formatAgendaDateTimeCta(
    agenda.form.data,
    agenda.form.horaInicio,
    horaFimReal || undefined
  );
  const ctaPreenchido = Boolean(ctaLabelRaw);
  const ctaLabel = ctaLabelRaw || 'Escolher data e horário';

  // ── Handlers de procedimentos ───────────────────────────────────────────────

  const handleToggleProc = useCallback(
    (proc) => {
      const procId = String(proc?.id || proc?.catalogoProcedimentoSaudeId || '').trim();
      const pItemId = proc?.planejamentoItemId ? String(proc.planejamentoItemId).trim() : null;
      const current = procedimentosSelecionadosRef.current;
      const existeIndex = current.findIndex((p) => p.id === procId);
      const existe = existeIndex >= 0;
      const itemRemovido = existe ? current[existeIndex] : null;
      const proximos = existe
        ? current.filter((p) => p.id !== procId)
        : [
          ...current,
          {
            id: procId,
            nome: proc.nome,
            tipoCodigo: proc.tipoCodigo,
            duracaoMin: proc.duracaoMin,
            duracaoSelecionada: proc.duracaoMin,
            planejamentoItemId: pItemId,
            isPlano: Boolean(pItemId),
            planoTitulo: proc.planoTitulo,
            sessaoNumero: proc.sessaoNumero,
          },
        ];

      aplicarProcedimentosSelecionados(proximos);
      agenda.updateForm('catalogoProcedimentoSaudeIds', proximos.map((p) => p.id));
      if (existe && itemRemovido?.isPlano !== false) {
        agenda.removePlanejamentoItemLoteAtIndex?.({
          planejamentoItemId:
            itemRemovido?.planejamentoItemId || agenda.planoItemEscolhidoPorCatalogo?.[procId] || null,
          catalogoProcedimentoSaudeId: procId,
          index: existeIndex,
        });
      }

      agenda.setPlanoItemEscolhidoPorCatalogo?.((prev) => {
        const next = { ...(prev || {}) };
        if (!existe && pItemId) {
          next[procId] = pItemId;
        } else {
          delete next[procId];
        }
        return next;
      });
    },
    [agenda, aplicarProcedimentosSelecionados]
  );

  const handleRemoverProc = useCallback(
    (id, index) => {
      const procId = String(id).trim();
      const current = procedimentosSelecionadosRef.current;
      const temIndiceValido = typeof index === 'number' && index >= 0 && index < current.length;
      const idxRemovido = temIndiceValido ? index : current.findIndex((p) => p.id === procId);
      const itemRemovido = idxRemovido >= 0 ? current[idxRemovido] : current.find((p) => p.id === procId);
      const proximos = temIndiceValido
        ? current.filter((_, idx) => idx !== index)
        : current.filter((p) => p.id !== procId);

      aplicarProcedimentosSelecionados(proximos);
      agenda.updateForm('catalogoProcedimentoSaudeIds', proximos.map((p) => p.id));
      if (itemRemovido?.isPlano !== false) {
        agenda.removePlanejamentoItemLoteAtIndex?.({
          planejamentoItemId:
            itemRemovido?.planejamentoItemId || agenda.planoItemEscolhidoPorCatalogo?.[procId] || null,
          catalogoProcedimentoSaudeId: procId,
          index: idxRemovido >= 0 ? idxRemovido : index,
        });
      }

      agenda.setPlanoItemEscolhidoPorCatalogo?.((prev) => {
        if (!prev || !prev[procId]) return prev;
        const next = { ...prev };
        delete next[procId];
        return next;
      });
    },
    [agenda, aplicarProcedimentosSelecionados]
  );

  // ── Handlers de calendário/slots/profissional ───────────────────────────────

  const handleSelecionarDia = useCallback(
    (iso) => {
      agenda.selectDispCalendarioDia(iso);
      agenda.updateForm('data', iso);
      agenda.clearRangeSelection();
      setResultadosSalvar(null);
    },
    [agenda]
  );

  const handleSelecionarSlotDireto = useCallback(
    (payload) => {
      const result = agenda.handleRangeSlotClick(payload);
      setResultadosSalvar(null);
      return result;
    },
    [agenda]
  );

  // Fecha o sheet mobile somente quando o range fica completo (2º clique válido).
  const handleSheetSelectSlot = useCallback(
    (payload) => {
      const result = handleSelecionarSlotDireto(payload);
      if (result?.rangeComplete) {
        setDispSheetOpen(false);
      }
    },
    [handleSelecionarSlotDireto]
  );

  // ── Foco inicial ao abrir ───────────────────────────────────────────────────
  const focoInicialRef = useRef(null);
  const modalMode = agenda.modalMode; // primitivo — estável por valor, evita dep instável no efeito abaixo
  useEffect(() => {
    if (!modalMode) return;
    const id = requestAnimationFrame(() => {
      if (!focoInicialRef.current) return;
      // Se travado (reagendar), foca o primeiro botão interativo dentro do ref
      // Se livre (criar), foca o input de busca do paciente
      const alvo = focoInicialRef.current.querySelector('input, button');
      alvo?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [modalMode]);

  // Foco no input de busca ao expandir procedimentos
  useEffect(() => {
    if (!procSearchExpanded) return undefined;
    const id = requestAnimationFrame(() => {
      procSearchWrapRef.current?.querySelector('input')?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [procSearchExpanded]);

  // Focus trap enquanto o modal está aberto (desktop/mobile shell; sheet é portal filho)
  useEffect(() => {
    if (!modalMode) return undefined;
    const root = modalPanelRef.current;
    if (!root) return undefined;

    const getFocusable = () =>
      [...root.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )].filter((el) => el.offsetParent !== null || el === document.activeElement);

    const onKeyDown = (e) => {
      if (e.key !== 'Tab') return;
      const list = getFocusable();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !root.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !root.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    root.addEventListener('keydown', onKeyDown);
    return () => root.removeEventListener('keydown', onKeyDown);
  }, [modalMode]);

  // ── Handler de submit ───────────────────────────────────────────────────────

  const handleConfirmar = useCallback(async () => {
    setSubmitting(true);
    setResultadosSalvar(null);
    try {
      await agenda.saveAppointment({
        onConflictResult: (resultados) => setResultadosSalvar(resultados),
      });
    } finally {
      setSubmitting(false);
    }
  }, [agenda, procedimentosSelecionados]);

  const pedirFechar = useCallback(() => {
    const base = formAoAbrirRef.current;
    const f = agenda.form;
    const chave = (x) =>
      JSON.stringify([
        x?.pacienteId ?? '',
        x?.catalogoProcedimentoSaudeIds ?? [],
        x?.data ?? '',
        x?.horaInicio ?? '',
        x?.observacao ?? '',
        x?.tipoAtendimento ?? '',
        x?.procedimentoFeitoOrigemId ?? '',
      ]);
    if (base && chave(base) !== chave(f)) setConfirmarDescarte(true);
    else agenda.closeModal();
  }, [agenda]);

  // Fechar com Escape (ignorado com a confirmação aberta)
  useEffect(() => {
    if (!agenda.modalMode) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!confirmarDescarte) pedirFechar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [agenda.modalMode, confirmarDescarte, pedirFechar]);

  if (!agenda.modalMode) return null;

  const nProcs = procedimentosSelecionados.length;
  const modalTitulo = isReagendar
    ? `Reagendar — ${nProcs} procedimento${nProcs !== 1 ? 's' : ''}`
    : 'Novo agendamento';

  const dataResumida = formatDataResumida(agenda.form.data);
  const rangeCompleteDesktop = isDesktop && rangePhase === 'complete';
  const selectedTimeLabel =
    rangePhase === 'complete' && agenda.form.horaInicio
      ? `${String(agenda.form.horaInicio).slice(0, 5)}–${String(horaFimReal || agenda.form.horaFimSlot).slice(0, 5)}`
      : rangePhase !== 'idle' && agenda.form.horaInicio
        ? String(agenda.form.horaInicio).slice(0, 5)
        : null;

  const faixaIntervaloLabel =
    rangePhase === 'complete'
      ? [
        `${String(agenda.form.horaInicio).slice(0, 5)}–${String(horaFimReal || agenda.form.horaFimSlot).slice(0, 5)}`,
        `${duracaoTotalMin} min`,
        procedimentosSelecionados.length > 0
          ? procedimentosSelecionados.map((p) => p.nome).join(', ')
          : isModoRetorno
            ? 'Retorno'
            : null,
      ]
        .filter(Boolean)
        .join(' · ')
      : '';

  const confirmLabel =
    rangePhase === 'complete' && agenda.form.horaInicio
      ? `Confirmar ${String(agenda.form.horaInicio).slice(0, 5)}`
      : 'Confirmar';

  function renderProcOuRetornoCard({ compact = false } = {}) {
    if (isModoProcedimento) {
      const chipsOnly =
        procedimentosSelecionados.length > 0 && !procSearchExpanded && !isReagendar && !lockPlanejamento;
      const searching = !isReagendar && !lockPlanejamento && (procSearchExpanded || procedimentosSelecionados.length === 0);

      return (
        <div className={`rounded-xl border border-teal-200/90 bg-teal-50/60 shadow-sm transition-all ${compact ? 'p-2.5' : 'p-3.5'}`}>
          {!compact ? (
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-teal-800">
              Procedimentos do Atendimento <span className="text-red-500">*</span>
            </p>
          ) : null}
          {isReagendar || lockPlanejamento ? (
            <ProcedimentoSearchInput
              procedimentoOptions={agenda.procedimentoOptions}
              procedimentosSelecionados={procedimentosSelecionados}
              onToggle={handleToggleProc}
              onRemover={handleRemoverProc}
              itensPlano={agenda.itensPlanoDisponiveis}
              readOnly
            />
          ) : chipsOnly ? (
            <div className={compact ? 'max-h-[82px] overflow-y-auto' : undefined}>
              <ProcedimentosMultiSeletor
                procedimentos={procedimentosSelecionados}
                onRemover={handleRemoverProc}
                showAdicionar
                onAbrirPainelB={() => setProcSearchExpanded(true)}
              />
            </div>
          ) : searching ? (
            <div ref={procSearchWrapRef} className="space-y-2">
              {procedimentosSelecionados.length > 0 ? (
                <div className={compact ? 'max-h-[82px] overflow-y-auto' : undefined}>
                  <ProcedimentosMultiSeletor
                    procedimentos={procedimentosSelecionados}
                    onRemover={handleRemoverProc}
                    showAdicionar={false}
                  />
                </div>
              ) : null}
              <ProcedimentoSearchInput
                procedimentoOptions={agenda.procedimentoOptions}
                procedimentosSelecionados={procedimentosSelecionados}
                onToggle={handleToggleProc}
                onRemover={handleRemoverProc}
                itensPlano={agenda.itensPlanoDisponiveis}
              />
              {procedimentosSelecionados.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setProcSearchExpanded(false)}
                  className={`text-[12px] font-medium text-[#0f766e] hover:underline ${FOCUS_RING}`}
                >
                  Recolher busca
                </button>
              ) : null}
            </div>
          ) : null}
          {agenda.formErrors?.catalogoProcedimentoSaudeIds ? (
            <p className="mt-1 text-[11px] font-bold text-red-600">
              {agenda.formErrors.catalogoProcedimentoSaudeIds}
            </p>
          ) : null}
        </div>
      );
    }

    if (!isModoRetorno) return null;

    const retornoSelectExpanded =
      !retornoSemPaciente &&
      !isRetornoSemSeletorPai &&
      !raizesVazias &&
      (!temOrigemSelecionada || retornoOrigemExpanded);

    return (
      <div className={`rounded-xl border border-teal-200/90 bg-teal-50/60 shadow-sm transition-all ${compact ? 'p-2.5' : 'p-3.5'}`}>
        {!compact ? (
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-teal-800">
            Procedimento de origem do retorno <span className="text-red-500">*</span>
          </p>
        ) : null}

        {retornoSemPaciente ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-medium text-amber-900">
            Escolha o paciente primeiro. A origem do retorno vem do histórico dele ou do plano.
          </div>
        ) : isRetornoSemSeletorPai ? (
          agenda.form.retornoOrigemNome ? (
            <div
              role="status"
              aria-label="Procedimento de origem do retorno"
              className="rounded-xl border-2 border-[#14B8A6] bg-[#e6f7f5] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#0f766e] shadow-2xs">
                    <Lock className="h-3.5 w-3.5" aria-hidden />
                  </div>
                  <p className="truncate text-[13px] font-bold text-[#0f766e]">
                    Retorno de: {agenda.form.retornoOrigemNome}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
                  {agenda.form.retornoStatusPai === 'realizado'
                    ? (agenda.form.retornoVisitaLabel ? `Concluído · ${agenda.form.retornoVisitaLabel}` : 'Concluído')
                    : (agenda.form.retornoVisitaLabel ? `No Plano · ${agenda.form.retornoVisitaLabel}` : 'No Plano')}
                </span>
              </div>

              {agenda.form.retornoPlanoTitulo && (
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-teal-900/80 pl-9">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden />
                  <span>Plano: <span className="font-semibold text-teal-950">{agenda.form.retornoPlanoTitulo}</span></span>
                </p>
              )}

              <p className="flex items-center gap-1.5 text-[11px] text-ink-600 pl-9">
                {agenda.form.retornoStatusPai === 'realizado' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden />
                )}
                <span>
                  {agenda.form.retornoStatusPai === 'realizado' && agenda.form.retornoDataPlanejada
                    ? `Procedimento realizado em: ${formatDataPt(agenda.form.retornoDataPlanejada)}`
                    : agenda.form.retornoDataPlanejada
                      ? `Procedimento marcado para: ${formatDataPt(agenda.form.retornoDataPlanejada)}${agenda.form.retornoHoraPai ? ` às ${String(agenda.form.retornoHoraPai).slice(0, 5)}` : ''
                      }`
                      : 'Procedimento aguardando agendamento na agenda'}
                </span>
              </p>
            </div>
          ) : (
            (() => {
              const pai = raizesHistorico.find((r) => String(r.id) === origemId);
              const nome = pai ? nomeProcedimentoRaiz(pai) : 'Procedimento de origem';
              return (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border-2 border-[#14B8A6] bg-[#e6f7f5] px-2.5 py-2"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0f766e]">
                    <Lock className="h-3.5 w-3.5" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-[#0f766e]">
                      Retorno de: {nome}
                    </p>
                  </div>
                </div>
              );
            })()
          )
        ) : raizesVazias ? (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] font-medium text-amber-900">
            <div>
              Este paciente ainda não possui procedimentos no histórico nem no plano para vincular o retorno.
            </div>
            <button
              type="button"
              onClick={() => agenda.setTipoAtendimento?.('consulta')}
              className="inline-flex items-center gap-1.5 self-start rounded-lg bg-amber-200/90 px-3 py-1.5 text-[11px] font-bold text-amber-950 transition-colors hover:bg-amber-300"
            >
              Alterar Tipo para Consulta com 1 clique
            </button>
          </div>
        ) : temOrigemSelecionada && !retornoOrigemExpanded ? (
          (() => {
            const paiHistorico = raizesHistorico.find((r) => String(r.id) === origemId);
            const paiPlano = raizesPlano.find(
              (r) => String(r.id) === String(planejamentoItemId || origemId)
            );
            const pai = paiPlano || paiHistorico;
            const isPlano = Boolean(
              paiPlano || agenda.form.retornoOrigemTipo === 'plano' || agenda.retornoTemVinculoPlano
            );
            const nome = pai ? pai.nome : agenda.form.retornoOrigemNome || 'Procedimento de origem';
            const planoTitulo = agenda.form.retornoPlanoTitulo || paiPlano?.planoTitulo || null;
            const visitaLabel = agenda.form.retornoVisitaLabel || paiPlano?.visitaLabel || null;
            const dataOrigem = agenda.form.retornoDataPlanejada || pai?.data || null;
            const horaOrigem = agenda.form.retornoHoraPai || pai?.horaInicio || null;
            const statusPai =
              agenda.form.retornoStatusPai ||
              (pai?.jaRealizado ? 'realizado' : (pai?.jaAgendado ? 'agendado' : (isPlano ? 'planejado' : 'realizado')));

            return (
              <div className="rounded-xl border-2 border-[#14B8A6] bg-[#e6f7f5] p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#0f766e] shadow-2xs">
                      <Lock className="h-3.5 w-3.5" aria-hidden />
                    </div>
                    <p className="truncate text-[13px] font-bold text-[#0f766e]">
                      Retorno de: {nome}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
                      {isPlano
                        ? (statusPai === 'realizado'
                          ? (visitaLabel ? `Concluído · ${visitaLabel}` : 'Concluído')
                          : (visitaLabel ? `No Plano · ${visitaLabel}` : 'No Plano'))
                        : 'Histórico / Prontuário'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        agenda.limparVinculoRetornoPlano?.();
                        agenda.updateForm('procedimentoFeitoOrigemId', '');
                        setRetornoOrigemExpanded(true);
                      }}
                      className={`inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#0f766e] hover:bg-white/70 transition-all ${FOCUS_RING}`}
                      aria-label="Trocar procedimento de origem"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Trocar
                    </button>
                  </div>
                </div>

                {planoTitulo && (
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-teal-900/80 pl-9">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden />
                    <span>Plano: <span className="font-semibold text-teal-950">{planoTitulo}</span></span>
                  </p>
                )}

                <p className="flex items-center gap-1.5 text-[11px] text-ink-600 pl-9">
                  {statusPai === 'realizado' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden />
                  ) : (
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden />
                  )}
                  <span>
                    {statusPai === 'realizado' && dataOrigem
                      ? `Procedimento realizado em: ${formatDataPt(dataOrigem)}`
                      : dataOrigem
                        ? `Procedimento marcado para: ${formatDataPt(dataOrigem)}${horaOrigem ? ` às ${String(horaOrigem).slice(0, 5)}` : ''
                        }`
                        : 'Procedimento aguardando agendamento na agenda'}
                  </span>
                </p>
              </div>
            );
          })()
        ) : retornoSelectExpanded ? (
          <RetornoOrigemSelect
            value={origemId || planejamentoItemId}
            onSelectOrigem={(item) => {
              if (item.tipoOrigem === 'plano') {
                agenda.selecionarRetornoOrigemPlano?.(item);
              } else {
                agenda.selecionarRetornoOrigemHistorico?.(item);
              }
              setRetornoOrigemExpanded(false);
            }}
            onChange={(val, tipoOrigem, item) => {
              if (tipoOrigem === 'plano' || item?.tipoOrigem === 'plano') {
                agenda.selecionarRetornoOrigemPlano?.(item || { id: val });
              } else {
                agenda.selecionarRetornoOrigemHistorico?.(item || { id: val });
              }
              setRetornoOrigemExpanded(false);
            }}
            optionsPlano={raizesPlano}
            optionsHistorico={raizesHistorico}
            loading={raizesLoading}
            error={agenda.form.procedimentosRaizError}
            fieldError={agenda.formErrors?.procedimentoFeitoOrigemId}
            flutuante
          />
        ) : null}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-agenda-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        className="fixed inset-0 bg-ink-900/40 backdrop-blur-xs transition-opacity"
        onClick={pedirFechar}
        aria-hidden
      />

      <div
        ref={modalPanelRef}
        className="relative flex max-h-[95vh] w-full max-w-[1320px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl lg:h-[95vh]"
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ink-100 px-6 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 id="modal-agenda-form-title" className="font-display text-[15.5px] font-black text-ink-900">{modalTitulo}</h2>
            {isReagendar ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Reagendamento
              </span>
            ) : null}
            {lockPlanejamento && !isReagendar ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Do plano
              </span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {dataResumida ? (
              <span className="px-1 text-[12px] font-semibold tabular-nums text-ink-500">
                {dataResumida}
              </span>
            ) : null}
            <button
              type="button"
              onClick={agenda.closeModal}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-ink-500 hover:bg-ink-100 ${FOCUS_RING}`}
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {agenda.formErrors?._global && (
          <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-sm font-semibold text-amber-900">
            {agenda.formErrors._global}
          </div>
        )}

        {/* ── Seletores do topo ───────────────────────────────────────────── */}
        <div className="shrink-0 border-b border-ink-100 px-6 py-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div ref={lockPatient ? null : focoInicialRef}>
              <div className="[&_input]:!h-[38px] [&_input]:!py-2 [&_>div]:min-h-[38px]">
                <PacienteSearchInput
                  value={agenda.form.pacienteId}
                  onChange={agenda.selectPaciente}
                  onClear={lockPatient ? undefined : agenda.clearPacienteSelection}
                  locked={lockPatient}
                  displayNome={agenda.form.pacienteNome}
                />
              </div>
              {agenda.formErrors?.pacienteId && (
                <p className="mt-1 text-[11px] font-bold text-red-600">
                  {agenda.formErrors.pacienteId}
                </p>
              )}
            </div>

            <div ref={lockPatient ? focoInicialRef : null} className="relative">
              <span className={FIELD_TAG} aria-hidden>
                Tipo
              </span>
              <select
                value={tipoAtendimento}
                disabled={tipoAtendimentoLocked || isReagendar}
                onChange={(e) => agenda.setTipoAtendimento?.(e.target.value)}
                className={SELECT_TIPO_CLASS}
                aria-label="Tipo de atendimento"
              >
                {TIPO_ATENDIMENTO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="[&_input]:!h-[38px] [&_input]:!py-2 [&_>div]:min-h-[38px]">
                <ProfissionalSearchInput
                  roleUserIdAgenda={agenda.roleUserIdAgenda}
                  equipeList={(agenda.equipeList || []).filter((pessoa) => pessoa?.apareceNaAgenda !== false)}
                  equipeLoading={agenda.equipeLoading}
                  equipeError={agenda.equipeError}
                  onSelecionar={(id) => agenda.setRoleUserIdAgenda(id)}
                  onClear={() => agenda.setRoleUserIdAgenda('')}
                  locked={profissionalFixado}
                />
              </div>
            </div>
          </div>

          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {TIPO_ATENDIMENTO_OPTIONS.find((o) => o.value === tipoAtendimento)?.label || ''}
          </div>

          {/* Destaque no topo: proc/retorno aparece em toda a largura diretamente abaixo dos seletores */}
          {(isModoProcedimento || isModoRetorno) ? (
            <div className="mt-3">{renderProcOuRetornoCard({ compact: false })}</div>
          ) : null}

          {/* Alerta de Retorno Vinculado no Reagendamento do Procedimento Pai */}
          {isReagendar && agenda.retornosVinculadosReagendar?.length > 0 ? (
            <div
              className={`mt-3 rounded-xl border p-3 text-xs space-y-1.5 ${agenda.form.data && agenda.retornosVinculadosReagendar.some((r) => agenda.form.data >= (r.dataAgendamento || r.data))
                  ? 'border-red-300 bg-red-50 text-red-950'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
                }`}
            >
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>Retorno vinculado detectado no plano</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Este procedimento possui retorno agendado para{' '}
                <strong>
                  {formatDataPt(agenda.retornosVinculadosReagendar[0].dataAgendamento || agenda.retornosVinculadosReagendar[0].data)}
                </strong>
                {agenda.retornosVinculadosReagendar[0].horaInicio ? ` às ${String(agenda.retornosVinculadosReagendar[0].horaInicio).slice(0, 5)}` : ''}.
              </p>
              {agenda.form.data && agenda.retornosVinculadosReagendar.some((r) => agenda.form.data >= (r.dataAgendamento || r.data)) ? (
                <p className="text-[11px] font-bold text-red-700">
                  ⚠️ A nova data ({formatDataPt(agenda.form.data)}) não pode ser igual ou posterior ao retorno ({formatDataPt(agenda.retornosVinculadosReagendar[0].dataAgendamento || agenda.retornosVinculadosReagendar[0].data)}).
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* ── Corpo desktop ───────────────────────────────────────────────── */}
        {isDesktop && (
          <div className="min-h-0 flex-1 overflow-hidden">
            <div
              className={`grid h-full min-h-0 grid-rows-1 ${rangeCompleteDesktop ? 'grid-cols-1' : 'grid-cols-[1.9fr_1fr]'
                }`}
            >
              <div
                className={`flex h-full min-h-0 flex-col overflow-hidden px-6 py-3 ${rangeCompleteDesktop ? '' : 'border-r border-ink-100'
                  }`}
              >
                {rangeCompleteDesktop ? (
                  <div className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-xl border border-vivid-teal-200 bg-vivid-teal-50/80 px-3 py-2">
                    <p className="min-w-0 truncate text-[13px] font-semibold text-[#0f766e]">
                      {faixaIntervaloLabel}
                    </p>
                    <button
                      type="button"
                      onClick={agenda.clearRangeSelection}
                      className={`inline-flex min-h-[44px] shrink-0 items-center rounded-lg px-3 text-xs font-semibold text-[#0f766e] hover:bg-white/70 ${FOCUS_RING}`}
                    >
                      alterar
                    </button>
                  </div>
                ) : null}

                <div className="mx-auto flex min-h-0 w-full flex-1 flex-col">
                  <CalendarioMensal
                    heatmap={agenda.dispCalendarioHeatmap}
                    loading={Boolean(roleUserIdFiltro) && agenda.dispMonthLoading}
                    error={roleUserIdFiltro ? agenda.dispMonthError : ''}
                    onPrevMonth={agenda.goDispPrevMonth}
                    onNextMonth={agenda.goDispNextMonth}
                    onRetry={agenda.retryDispMonth}
                    diaSelecionado={agenda.form.data}
                    onSelecionarDia={handleSelecionarDia}
                    showDensityLegend={Boolean(roleUserIdFiltro)}
                    showFechadoLegend={Boolean(roleUserIdFiltro)}
                    linhasAutomaticas
                    compactChrome
                    showVagasCount={Boolean(roleUserIdFiltro)}
                    selectedTimeLabel={selectedTimeLabel}
                  />
                </div>
              </div>

              {!rangeCompleteDesktop ? (
                <div className="mx-auto flex h-full min-h-0 w-full flex-col overflow-hidden px-4 py-3">
                  <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
                    <p
                      className="min-w-0 truncate text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]"
                      aria-live="polite"
                    >
                      {phaseSubtitle(rangePhase, agenda.form.horaInicio)}
                    </p>
                    {rangePhase !== 'idle' && typeof agenda.clearRangeSelection === 'function' ? (
                      <button
                        type="button"
                        onClick={agenda.clearRangeSelection}
                        className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-ink-500 hover:bg-ink-100 ${FOCUS_RING}`}
                        aria-label="Limpar seleção de horário"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>

                  <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
                    <PainelA_SlotsHorario
                      diaSelecionado={agenda.form.data}
                      dayModel={dayModelForSlots}
                      roleUserIdFiltro={roleUserIdFiltro}
                      horaInicio={agenda.form.horaInicio}
                      horaFimSlot={agenda.form.horaFimSlot}
                      rangePhase={rangePhase}
                      profissionalFixado={horarioComProfissionalDoTopo}
                      onRangeSlotClick={handleSelecionarSlotDireto}
                      onClearRange={agenda.clearRangeSelection}
                      colunas={2}
                      hidePhaseBanner
                    />
                    {agenda.formErrors?.horaInicio ? (
                      <p className="mt-2 text-xs font-medium text-red-600" role="alert">
                        {agenda.formErrors.horaInicio}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* ── Corpo mobile ────────────────────────────────────────────────── */}
        {!isDesktop && (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
            <button
              type="button"
              onClick={() => setDispSheetOpen(true)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-3.5 text-left transition-colors ${FOCUS_RING} ${ctaPreenchido
                  ? 'border-vivid-teal-300 bg-vivid-teal-50'
                  : 'border-ink-200 bg-white hover:border-vivid-teal-200 hover:bg-vivid-teal-50'
                }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Calendar
                  className={`h-4 w-4 shrink-0 ${ctaPreenchido ? 'text-vivid-teal-600' : 'text-ink-400'}`}
                />
                <span
                  className={`truncate text-sm font-semibold ${ctaPreenchido ? 'text-[#0f766e]' : 'text-ink-500'
                    }`}
                >
                  {ctaLabel}
                </span>
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 -rotate-90 text-ink-400" />
            </button>
          </div>
        )}

        {/* ── Footer ─────────────────────────────────────────────────────── */}
        <div className="shrink-0 border-t border-ink-100 px-6 py-3">
          {resultadosSalvar?.some((r) => r.status !== 'ok') && (
            <div className="mb-3 space-y-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs">
              {resultadosSalvar
                .filter((r) => r.status !== 'ok')
                .map((r) => {
                  const proc = procedimentosSelecionados.find((p) => p.id === r.id);
                  return (
                    <div key={r.id} className="flex items-center gap-1.5 text-red-700">
                      <X className="h-3 w-3 shrink-0" />
                      <span>
                        <strong>{proc?.nome ?? '—'}</strong>:{' '}
                        {r.status === 'conflito'
                          ? 'horário ocupado — escolha outro slot'
                          : 'cancelado'}
                      </span>
                    </div>
                  );
                })}
              <p className="mt-1 text-red-500">Selecione outro horário e confirme novamente.</p>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              {resumoTexto ? (
                <p className="min-w-0 truncate text-sm text-ink-600">{resumoTexto}</p>
              ) : (
                <p className="text-sm text-[#6b7280]">Preencha os campos para confirmar</p>
              )}
              <ObservacoesField
                value={agenda.form.observacao}
                onChange={(e) => agenda.updateForm('observacao', e.target.value)}
                className="shrink-0"
                compact
              />
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={agenda.closeModal}
                className={`rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-bold text-ink-600 hover:bg-ink-50 ${FOCUS_RING}`}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmar}
                disabled={confirmDisabled || submitting}
                className={`rounded-xl bg-vivid-teal-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-vivid-teal-700 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Salvando…
                  </span>
                ) : (
                  confirmLabel
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {!isDesktop && dispSheetOpen && (
        <AgendaFormDataHoraSheet
          open
          diaSelecionado={agenda.form.data}
          dayModel={dayModelForSlots}
          roleUserIdFiltro={roleUserIdFiltro}
          horaInicio={agenda.form.horaInicio}
          horaFimSlot={agenda.form.horaFimSlot}
          rangePhase={rangePhase}
          profissionalFixado={horarioComProfissionalDoTopo}
          heatmap={agenda.dispCalendarioHeatmap}
          loading={Boolean(roleUserIdFiltro) && agenda.dispMonthLoading}
          error={roleUserIdFiltro ? agenda.dispMonthError : ''}
          onPrevMonth={agenda.goDispPrevMonth}
          onNextMonth={agenda.goDispNextMonth}
          onRetry={agenda.retryDispMonth}
          showDensityLegend={Boolean(roleUserIdFiltro)}
          showFechadoLegend={Boolean(roleUserIdFiltro)}
          showVagasCount={Boolean(roleUserIdFiltro)}
          onSelecionarDia={handleSelecionarDia}
          onRangeSlotClick={handleSheetSelectSlot}
          onClearRange={agenda.clearRangeSelection}
          onCancel={() => setDispSheetOpen(false)}
          horaInicioError={agenda.formErrors?.horaInicio}
        />
      )}

      {agenda.foraDispModal}

      {confirmarDescarte ? (
        <UnsavedChangesModal
          isOpen={confirmarDescarte}
          title="Descartar o agendamento?"
          discardLabel="Descartar"
          message="O que você preencheu será perdido."
          onContinue={() => setConfirmarDescarte(false)}
          onDiscard={() => {
            setConfirmarDescarte(false);
            agenda.closeModal();
          }}
        />
      ) : null}
    </div>
  );
}
