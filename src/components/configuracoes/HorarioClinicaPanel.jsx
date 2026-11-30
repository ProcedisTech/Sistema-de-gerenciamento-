import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Info, RefreshCw, Save } from 'lucide-react';
import { usePapel } from '../../hooks/usePapel.js';
import {
  getApiErrorToastMessage,
  organizacoesHorariosApi,
} from '../../services/api.js';
import { useToast } from '../../contexts/useToast.js';
import { useOrg } from '../../contexts/OrgContext.jsx';
import { travar, liberar } from '../../pwa/travaAtualizacao';
import { encontrarSobrepostos } from './horarioSemanaUtils.js';
import { HorarioSemanaEditor } from './HorarioSemanaEditor.jsx';
import { ConfigFormSectionsSkeleton } from '../shared/ConfigPanelSkeletons';

// ── Helpers de agrupamento/desagrupamento ─────────────────────────────────────

/** Lista plana do servidor → diasConfig[0..6] */
function agrupar(lista) {
  const dias = Array.from({ length: 7 }, () => ({ ativo: false, turnos: [] }));
  for (const h of lista) {
    const d = Number(h.diaSemana);
    dias[d].ativo = true;
    dias[d].turnos.push({
      id: h.id,
      horaInicio: String(h.horaInicio || '').slice(0, 5),
      horaFim: String(h.horaFim || '').slice(0, 5),
    });
  }
  return dias;
}

/** diasConfig[0..6] → lista plana para o PUT (dias desligados não entram) */
function desagrupar(diasConfig) {
  return diasConfig.flatMap((dia, diaSemana) =>
    dia.ativo
      ? dia.turnos.map((t) => ({
          diaSemana,
          horaInicio: String(t.horaInicio || '').slice(0, 5),
          horaFim: String(t.horaFim || '').slice(0, 5),
        }))
      : []
  );
}

/**
 * Snapshot determinístico para dirty detection.
 * Ordenação estável: diaSemana asc, horaInicio asc.
 * Premissa: strings HH:MM com zero-padding são lexicograficamente ordenáveis.
 */
function sortedSnapshot(diasConfig) {
  const payload = desagrupar(diasConfig).sort((a, b) =>
    a.diaSemana !== b.diaSemana
      ? a.diaSemana - b.diaSemana
      : a.horaInicio.localeCompare(b.horaInicio)
  );
  return JSON.stringify(payload);
}

// ── Validação ─────────────────────────────────────────────────────────────────

function validarDiasConfig(diasConfig) {
  for (let d = 0; d < diasConfig.length; d++) {
    const dia = diasConfig[d];
    if (!dia.ativo) continue;
    for (const t of dia.turnos) {
      const ini = String(t.horaInicio || '').slice(0, 5);
      const fim = String(t.horaFim || '').slice(0, 5);
      if (ini && fim && fim <= ini) return 'invalid-time';
    }
    if (encontrarSobrepostos(dia.turnos).size > 0) return 'overlap';
  }
  return null;
}


function gradeDentroDaSemana(bruto) {
  const lista = Array.isArray(bruto) ? bruto : [];
  const noIntervalo = lista.filter((item) => {
    if (!item || item.ativo === false) return false;
    const dia = Number(item.diaSemana);
    return Number.isInteger(dia) && dia >= 0 && dia <= 6;
  });
  return agrupar(noIntervalo);
}

function gradeVazia() {
  return Array.from({ length: 7 }, () => ({ ativo: false, turnos: [] }));
}

// ── Componente ────────────────────────────────────────────────────────────────

function AvisoSomenteDono() {
  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3 text-[13px] text-[#92400e]"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" aria-hidden />
      <div>
        <p className="font-semibold">Exclusivo do Dono</p>
        <p>Apenas o Dono da clínica pode alterar os horários gerais de funcionamento.</p>
      </div>
    </div>
  );
}

function ErroDeCarga({ onTentarNovamente }) {
  return (
    <div
      role="alert"
      data-testid="horario-clinica-load-error"
      className="flex flex-col items-center gap-3 rounded-xl border border-[#fecaca] bg-[#fef2f2]/70 p-6 text-center"
    >
      <AlertCircle className="h-6 w-6 text-[#dc2626]" aria-hidden />
      <p className="text-[14px] font-medium text-[#991b1b]">
        Não foi possível carregar os horários de funcionamento da clínica.
      </p>
      <button
        type="button"
        onClick={onTentarNovamente}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#fecaca] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#b91c1c]"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden />
        Tentar novamente
      </button>
    </div>
  );
}

function BarraSalvar({ isDono, isDirty, saving, podeGravar, fundoVerde, onSalvar }) {
  const cor = fundoVerde ? 'bg-[#00a88e] hover:bg-[#008f78]' : 'cursor-not-allowed bg-[#94a3b8]';
  return (
    <div className="flex items-center justify-end gap-3 border-t border-[#e2e8f0] pt-4">
      {isDirty && !saving && (
        <span className="text-[12px] font-medium text-amber-600">Alterações não salvas</span>
      )}
      <button
        type="button"
        onClick={onSalvar}
        disabled={!podeGravar}
        title={isDono ? undefined : 'Apenas o Dono da clínica pode salvar'}
        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold text-white transition-colors disabled:opacity-50 ${cor}`}
      >
        <Save className="h-4 w-4" />
        {saving ? 'Salvando...' : 'Salvar'}
      </button>
    </div>
  );
}

export function HorarioClinicaPanel({ onDisponibilidadeInvalidate, onDirtyChange }) {
  const { orgId } = useOrg();
  const { isDono } = usePapel();
  const { success, error: toastError } = useToast();
  const [diasConfig, setDiasConfig] = useState(gradeVazia);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const geracao = useRef(0);
  const [rodada, setRodada] = useState(0);
  const [carga, setCarga] = useState({ tipo: 'sem-org' });
  const [marco, setMarco] = useState(() => sortedSnapshot(gradeVazia()));

  // ── Carregamento inicial ───────────────────────────────────────────────────
  useEffect(() => {
    const minha = ++geracao.current;
    if (!orgId) {
      const vazia = gradeVazia();
      setDiasConfig(vazia);
      setMarco(sortedSnapshot(vazia));
      setCarga({ tipo: 'sem-org' });
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    organizacoesHorariosApi
      .buscar(orgId)
      .then((bruto) => {
        if (minha !== geracao.current) return;
        const grade = gradeDentroDaSemana(bruto);
        setDiasConfig(grade);
        setMarco(sortedSnapshot(grade));
        setCarga({ tipo: 'ok' });
        setLoading(false);
      })
      .catch((falha) => {
        if (minha !== geracao.current) return;
        setCarga({ tipo: 'erro' });
        setLoading(false);
        toastError(getApiErrorToastMessage(falha, 'Erro ao carregar configurações'));
      });
    return () => {
      geracao.current += 1;
    };
  }, [orgId, rodada, toastError]);

  // ── Dirty detection ────────────────────────────────────────────────────────
  const isDirty = useMemo(() => sortedSnapshot(diasConfig) !== marco, [diasConfig, marco]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  // ── beforeunload: cobre fechar aba / refresh ──────────────────────────────
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    travar('horario');
    window.addEventListener('beforeunload', handler);
    return () => {
      liberar('horario');
      window.removeEventListener('beforeunload', handler);
    };
  }, [isDirty]);

  // ── Salvar ────────────────────────────────────────────────────────────────
  const handleSalvar = async () => {
    if (!isDono) {
      toastError('Apenas o Dono da clínica pode salvar alterações gerais de horário');
      return;
    }
    const erro = validarDiasConfig(diasConfig);
    if (erro === 'invalid-time') {
      toastError('Horário final deve ser depois do horário inicial');
      return;
    }
    if (erro === 'overlap') {
      toastError('Existem turnos sobrepostos no mesmo dia — corrija antes de salvar');
      return;
    }
    setSaving(true);
    try {
      if (orgId) {
        await organizacoesHorariosApi.atualizar(orgId, desagrupar(diasConfig));
      }
      setMarco(sortedSnapshot(diasConfig));
      setDiasConfig((prev) => prev.map((d) => ({ ...d })));
      success('Configurações salvas');
      onDisponibilidadeInvalidate?.({ scope: 'all' });
    } catch (e) {
      toastError(getApiErrorToastMessage(e, 'Erro ao salvar'));
    } finally {
      setSaving(false);
    }
  };

  const temErro = validarDiasConfig(diasConfig) !== null;
  const comFalhaDeCarga = carga.tipo === 'erro';
  const podeGravar = isDono && isDirty && !loading && !saving && !comFalhaDeCarga && !temErro;
  const fundoVerde = isDono && !comFalhaDeCarga && !temErro && (podeGravar || saving);

  let conteudo;
  if (loading) {
    conteudo = <ConfigFormSectionsSkeleton sections={7} />;
  } else if (comFalhaDeCarga) {
    conteudo = <ErroDeCarga onTentarNovamente={() => setRodada((n) => n + 1)} />;
  } else {
    conteudo = (
      <HorarioSemanaEditor diasConfig={diasConfig} onChange={setDiasConfig} disabled={!isDono} />
    );
  }

  return (
    <div className="space-y-6">
      {!isDono && <AvisoSomenteDono />}

      <section>
        <h3 className="mb-1 text-[15px] font-bold text-[#0f172a]">Horários de funcionamento</h3>
        <p className="mb-3 text-[12px] text-[#94a3b8]">
          Ligue o botão ao lado de cada dia para definir o horário. Dias desligados aparecem como Fechado.
        </p>
        {conteudo}
      </section>

      {!loading && (
        <BarraSalvar
          isDono={isDono}
          isDirty={isDirty}
          saving={saving}
          podeGravar={podeGravar}
          fundoVerde={fundoVerde}
          onSalvar={handleSalvar}
        />
      )}
    </div>
  );
}
