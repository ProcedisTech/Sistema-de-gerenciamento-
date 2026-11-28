import React from 'react';
import { BookOpen, ClipboardList, Eye, FileText, Lock, RotateCcw, Syringe } from 'lucide-react';
import { getPatientInitials as defaultGetPatientInitials } from '../utils';
import { useTermosPendentes } from '../../hooks/useTermosPendentes';
import { useAnamneseStatusPaciente } from '../../hooks/useAnamneseStatusPaciente';
import { temFaltantes, consentimentosAguardandoExecucao, faltantesDoItem } from '../../utils/termoResolucao';
import { usePlanosPaciente } from '../planos/usePlanosPaciente.js';
import { calcSessoesPlano } from '../../utils/planejamentoProfileMetrics.js';
import { usePapel } from '../../hooks/usePapel.js';
import { useChaveDeAviso } from '../../hooks/useChaveDeAviso.js';
import { PREFIXO_AVISO } from '../../services/avisos/tiposAviso.js';

const MODULE_CARDS = [
  { id: 'anamnese', label: 'Anamnese', description: 'Ficha e histórico clínico', icon: FileText },
  { id: 'avaliacao', label: 'Avaliação', description: 'Fotos e desenho sobre as imagens', icon: Eye },
  { id: 'planejamento', label: 'Plano de Tratamento', description: 'Planos de tratamento e procedimentos', icon: BookOpen },
  { id: 'termos', label: 'Termos', description: 'Consentimentos e assinaturas', icon: ClipboardList },
  { id: 'procedimento', label: 'Procedimento', description: 'Registro, fotos e finalização', icon: Syringe },
  {
    id: 'retorno-avulso',
    label: 'Retorno',
    description: 'Avaliar retorno de procedimento anterior',
    icon: RotateCcw,
  },
];

function getCardConsentDot(cardId, termosPendentes, hasCatalogo) {
  if (!hasCatalogo) return null;
  if (temFaltantes(termosPendentes?.resolucao)) return null;
  const credits = consentimentosAguardandoExecucao(termosPendentes?.resolucao);
  if (credits.length === 0) return null;
  if (cardId !== 'termos' && cardId !== 'procedimento') return null;
  return {
    badgeClass: 'bg-emerald-50 text-emerald-800',
    tooltipClass: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    tooltip: 'Consentimento válido aguardando execução',
    label: 'Válido',
  };
}

function getCardPendingDot(cardId, paciente, termosPendentes, progressoPlano, anamneseStatus) {
  if (!paciente) return null;
  if (cardId === 'termos' && (termosPendentes?.count ?? 0) > 0) {
    const n = termosPendentes.count;
    const palavra = n > 1 ? 'termos' : 'termo';
    const pendencia = n > 1 ? 'pendentes' : 'pendente';
    return {
      badgeClass: 'bg-status-warn-bg text-status-warn-ink',
      tooltipClass: 'border-status-warn-ink/30 bg-status-warn-bg text-status-warn-ink',
      tooltip: `${n} ${palavra} ${pendencia} de assinatura`,
    };
  }
  if (cardId === 'anamnese' && anamneseStatus?.pendente === true) {
    return {
      badgeClass: 'bg-status-danger-bg text-status-danger-ink',
      tooltipClass: 'border-status-danger-ink/30 bg-status-danger-bg text-status-danger-ink',
      tooltip: 'Paciente novo sem ficha de anamnese preenchida',
    };
  }
  if (cardId === 'anamnese' && anamneseStatus?.desatualizada === true) {
    return {
      badgeClass: 'bg-status-danger-bg text-status-danger-ink',
      tooltipClass: 'border-status-danger-ink/30 bg-status-danger-bg text-status-danger-ink',
      tooltip: 'Anamnese desatualizada — revisar antes de continuar',
    };
  }
  if (cardId === 'planejamento' && progressoPlano) {
    const { feitas, total } = progressoPlano;
    return {
      badgeClass: 'bg-status-warn-bg text-status-warn-ink',
      tooltipClass: 'border-status-warn-ink/30 bg-status-warn-bg text-status-warn-ink',
      tooltip: `Plano em andamento: ${feitas} de ${total} sessões`,
      label: `${feitas} de ${total}`,
    };
  }
  if (
    cardId === 'planejamento' &&
    paciente.statusPlanoCodigo != null &&
    paciente.statusPlanoCodigo !== 'sem_plano'
  ) {
    return {
      badgeClass: 'bg-status-warn-bg text-status-warn-ink',
      tooltipClass: 'border-status-warn-ink/30 bg-status-warn-bg text-status-warn-ink',
      tooltip: 'Há planejamento em andamento para este paciente',
    };
  }
  return null;
}

const RETORNO_MODULE_CARD = {
  id: 'retorno',
  label: 'Retorno / Retoque',
  description: 'Foto do resultado, avaliação pós, mapa de retoque e conclusão',
  icon: RotateCcw,
};

function buildModuleCards(isRetorno) {
  if (!isRetorno) return MODULE_CARDS;
  return MODULE_CARDS
    .filter((c) => c.id !== 'retorno-avulso' && c.id !== 'procedimento')
    .concat([RETORNO_MODULE_CARD]);
}

export function ConsultaHub({
  paciente,
  isRetorno = false,
  onSelectModule,
  onIniciarRetornoAvulso,
  onEncerrarConsulta,
  getPatientInitials,
  catalogoIds = [],
  exigirFilaVinculo = true,
  _nomeProcedimento,
  _atoJaIniciado = false,
  _onTermosBloqueio,
  /** `termos[]` da consulta (releitura do servidor); sem ele a resolução vale como veio. */
  termosDaConsulta = [],
  /** Id da consulta atual: a resolução só aceita assinatura feita nesta consulta. */
  atendimentoId = null,
}) {
  const initialsFn = getPatientInitials ?? defaultGetPatientInitials;
  const iniciais = paciente ? initialsFn(paciente.nome || '') || '—' : '—';
  const cards = buildModuleCards(isRetorno);
  const chaveTermos = useChaveDeAviso(PREFIXO_AVISO.TERMOS);
  const chavePlanosAtendimento = useChaveDeAviso(PREFIXO_AVISO.ATENDIMENTO);
  const chavePlanosPaciente = useChaveDeAviso(PREFIXO_AVISO.PACIENTE);
  const chavePlanos = chavePlanosAtendimento + chavePlanosPaciente;
  const chaveAnamnese = useChaveDeAviso(PREFIXO_AVISO.ANAMNESE);
  const termosPendentes = useTermosPendentes(paciente?.id, {
    catalogoIds,
    exigirFilaVinculo,
    chaveRebusca: chaveTermos,
    atendimentoId,
  });
  const { planos } = usePlanosPaciente({
    pacienteId: paciente?.id,
    enabled: Boolean(paciente?.id),
    chaveRebusca: chavePlanos,
  });
  const anamneseStatus = useAnamneseStatusPaciente(paciente, {
    enabled: Boolean(paciente?.id) && !isRetorno,
    chaveRebusca: chaveAnamnese,
  });
  const papel = usePapel();
  const getCardEstado = (cardId) => {
    if (!papel || (!papel.papel && (!papel.permissoes || papel.permissoes.length === 0))) {
      return 'disponivel';
    }
    if (papel?.getEstadoEtapaAtendimento) {
      return papel.getEstadoEtapaAtendimento(cardId);
    }
    switch (cardId) {
      case 'avaliacao':
        return papel.canSeeHubAvaliacao ? 'disponivel' : 'bloqueado';
      case 'anamnese':
        return papel.canSeeHubAnamnese ? 'disponivel' : 'bloqueado';
      case 'planejamento':
        return papel.canSeeOrcamentos ? 'disponivel' : 'bloqueado';
      case 'termos':
        return papel.canSeeHubTermos ? 'disponivel' : 'bloqueado';
      case 'procedimento':
        return papel.canExecuteHubProcedimento ? 'disponivel' : 'bloqueado';
      case 'retorno':
        return papel.canExecuteHubProcedimento ? 'disponivel' : 'bloqueado';
      case 'retorno-avulso':
        return papel.canSeeHubOrientacao ? 'disponivel' : 'bloqueado';
      default:
        return 'disponivel';
    }
  };
  const progressoPlano = (() => {
    const ativo = (planos || []).find((p) => p.statusCodigo === 'ativo');
    if (!ativo) return null;
    const { feitas, total } = calcSessoesPlano(ativo.itens);
    if (!total) return null;
    return { feitas, total };
  })();
  // F3: a resolução do servidor pode estar velha (assinatura em outra aba); o que a consulta já tem ASSINADO não bloqueia.
  const resolucaoEfetiva = React.useMemo(() => {
    const base = termosPendentes.resolucao;
    if (!base || !Array.isArray(base.faltantes)) return base;
    return { ...base, faltantes: faltantesDoItem(base, termosDaConsulta) };
  }, [termosPendentes.resolucao, termosDaConsulta]);
  const termosPendentesEfetivos = React.useMemo(
    () => ({ ...termosPendentes, resolucao: resolucaoEfetiva }),
    [termosPendentes, resolucaoEfetiva],
  );
  const semVinculo = resolucaoEfetiva?.procedimentosSemVinculo || [];

  const handleSelectModule = (id) => {
    const estado = getCardEstado(id);
    if (estado === 'bloqueado') {
      return;
    }
    if (estado === 'leitura') {
      onSelectModule?.(id, { modoLeitura: true });
    } else {
      onSelectModule?.(id);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-app-border pb-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#00a88e] text-[13px] font-bold text-white sm:h-12 sm:w-12">
            {iniciais}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[18px] font-bold text-[#0f172a] sm:text-[20px]">
              {paciente?.nome || 'Paciente'}
            </h2>
            {isRetorno ? (
              <p className="inline-flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-[#00a88e] sm:text-[14px]">
                <span className="rounded-full bg-[#e6f7f5] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0f766e]">
                  Retorno
                </span>
                Retorno em andamento
              </p>
            ) : (
              <p className="text-[13px] font-medium text-[#00a88e] sm:text-[14px]">Consulta em andamento</p>
            )}
          </div>
        </div>
        {typeof onEncerrarConsulta === 'function' ? (
          <button
            type="button"
            onClick={onEncerrarConsulta}
            className="rounded-xl border border-app-border bg-white px-4 py-2.5 text-[13px] font-semibold text-[#64748b] transition-colors hover:bg-app-nav-hover active:bg-app-nav-active"
          >
            Encerrar consulta
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const ModuleIcon = card.icon;
          const estado = getCardEstado(card.id);
          const allowed = estado !== 'bloqueado';
          const isModoLeitura = estado === 'leitura';
          const pendingDot = getCardPendingDot(card.id, paciente, termosPendentesEfetivos, progressoPlano, anamneseStatus);
          const consentDot =
            pendingDot == null
              ? getCardConsentDot(card.id, termosPendentesEfetivos, (catalogoIds || []).length > 0)
              : null;
          const statusDot = pendingDot || consentDot;
          return (
            <button
              key={card.id}
              type="button"
              disabled={!allowed}
              aria-label={card.id === 'planejamento' ? 'Planejamento — Plano de Tratamento' : undefined}
              onClick={() => {
                if (!allowed) return;
                if (card.id === 'retorno-avulso') {
                  onIniciarRetornoAvulso?.({ modoLeitura: isModoLeitura });
                  return;
                }
                handleSelectModule(card.id);
              }}
              className={`group relative flex flex-col gap-3 rounded-xl border p-4 text-left transition-colors sm:p-5 ${
                !allowed
                  ? 'border-slate-200 bg-slate-50/80 opacity-60 cursor-not-allowed'
                  : isModoLeitura
                  ? 'border-sky-200 bg-sky-50/40 hover:bg-sky-50/70 active:bg-sky-100/70 cursor-pointer'
                  : 'border-app-border bg-white hover:bg-app-nav-hover active:bg-app-nav-active cursor-pointer'
              }`}
            >
              {!allowed ? (
                <span className="absolute right-3 top-3 sm:right-3.5 sm:top-3.5 inline-flex items-center gap-1 rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-600">
                  <Lock className="h-3 w-3" /> Bloqueado
                </span>
              ) : isModoLeitura ? (
                <span className="absolute right-3 top-3 sm:right-3.5 sm:top-3.5 inline-flex items-center gap-1 rounded-md bg-sky-100 text-sky-800 border border-sky-300 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                  <Eye className="h-3 w-3" /> Modo Leitura
                </span>
              ) : statusDot ? (
                <span className="absolute right-3 top-3 sm:right-3.5 sm:top-3.5">
                  <span
                    tabIndex={0}
                    aria-label={statusDot.tooltip}
                    className={`block animate-pulse rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${statusDot.badgeClass}`}
                  >
                    {statusDot.label || 'Pendência'}
                  </span>
                  <span
                    role="tooltip"
                    className={`pointer-events-none absolute right-0 top-6 z-20 hidden w-max max-w-[200px] whitespace-normal rounded-md border px-2 py-1 text-[11px] font-semibold leading-snug shadow-md group-hover:block group-focus-visible:block ${statusDot.tooltipClass}`}
                  >
                    {statusDot.tooltip}
                  </span>
                </span>
              ) : null}
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e6f7f5] text-[#00a88e]">
                <ModuleIcon className="h-5 w-5" strokeWidth={2.2} aria-hidden />
              </span>
              <span>
                <span className="block text-[15px] font-bold text-[#0f172a] sm:text-[16px]">{card.label}</span>
                <span className="mt-1 block text-[13px] leading-snug text-[#64748b]">{card.description}</span>
              </span>
            </button>
          );
        })}
      </div>
      {resolucaoEfetiva?.clinicaSemTermosAtivos ? (
        <p className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13px] font-medium text-[#92400e]">
          Nenhum termo cadastrado. Configure em Configurações → Clínica → Termos.
        </p>
      ) : null}
      {!isRetorno && semVinculo.length > 0 ? (
        <p className="text-[12px] text-[#94a3b8]">
          Este procedimento não exige termo vinculado.
        </p>
      ) : null}
    </div>
  );
}
