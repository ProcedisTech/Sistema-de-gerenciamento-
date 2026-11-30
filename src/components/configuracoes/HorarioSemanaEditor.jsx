import { Switch } from '../shared/Switch.jsx';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Clock, Copy, Plus, Trash2 } from 'lucide-react';
import {
  adicionarTurnoInteligente,
  encontrarSobrepostos,
  fundirJanelasMinutos,
  hhmm,
  timeToMinutes,
} from './horarioSemanaUtils.js';

const DIAS = [
  { value: 0, label: 'Domingo' },
  { value: 1, label: 'Segunda-feira' },
  { value: 2, label: 'Terça-feira' },
  { value: 3, label: 'Quarta-feira' },
  { value: 4, label: 'Quinta-feira' },
  { value: 5, label: 'Sexta-feira' },
  { value: 6, label: 'Sábado' },
];

/** Rótulo do turno conforme posição (0-indexed). */
function rotuloTurno(index, total) {
  if (total <= 1) return null;
  if (index === 0) return 'Manhã';
  if (index === 1) return 'Tarde';
  return `Turno ${index + 1}`;
}

function expedienteDoDia(grade, diaIdx) {
  return (Array.isArray(grade) ? grade : [])
    .filter((item) => Number(item?.diaSemana) === diaIdx && item?.ativo !== false)
    .map((item) => ({
      horaInicio: hhmm(item.horaInicio) || '08:00',
      horaFim: hhmm(item.horaFim) || '18:00',
    }))
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
}

function turnoCabeNaJanela(turno, gradeDoDia) {
  const ini = timeToMinutes(turno.horaInicio);
  const fim = timeToMinutes(turno.horaFim);
  if (!(fim > ini)) return true;
  return fundirJanelasMinutos(gradeDoDia).some((janela) => ini >= janela.ini && fim <= janela.fim);
}

function emptyTurno() {
  return { horaInicio: '08:00', horaFim: '18:00' };
}

const HORARIO_COMERCIAL = () =>
  [0, 1, 2, 3, 4, 5, 6].map((dia) =>
    dia >= 1 && dia <= 5
      ? { ativo: true, turnos: [{ horaInicio: '08:00', horaFim: '18:00' }] }
      : { ativo: false, turnos: [] },
  );

const CLASSE_HORA =
  'rounded-md border px-2 py-1.5 text-[13px] outline-none focus:ring-2 focus:ring-[#00a88e]/40 disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:text-[#64748b]';

/** Caixa de confirmação: foco preso, Escape fecha, foco volta a quem abriu. */
function ModalCopiar({ diaIdx, onConfirmar, onFechar }) {
  const caixaRef = useRef(null);

  useEffect(() => {
    const caixa = caixaRef.current;
    const antes = document.activeElement;
    if (caixa) caixa.tabIndex = -1;
    caixa?.focus();
    const aoTeclar = (evento) => {
      if (evento.key === 'Escape') {
        evento.preventDefault();
        evento.stopPropagation();
        onFechar();
        return;
      }
      if (evento.key !== 'Tab' || !caixa) return;
      const focaveis = [...caixa.querySelectorAll('button, [href], input, select, textarea')];
      if (!focaveis.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const noPrimeiro = document.activeElement === primeiro;
      const noUltimo = document.activeElement === ultimo;
      if (evento.shiftKey ? noPrimeiro : noUltimo) {
        evento.preventDefault();
        (evento.shiftKey ? ultimo : primeiro).focus();
      }
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => {
      window.removeEventListener('keydown', aoTeclar, true);
      if (antes && antes.focus) antes.focus();
    };
    // onFechar só zera um estado do pai; a trava de foco não deve reiniciar a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="copiar-modal-title"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
        onClick={onFechar}
        aria-hidden="true"
      />
      <div
        ref={caixaRef}
        className="relative z-10 w-full max-w-sm rounded-2xl border border-[#e2e8f0] bg-white p-6 shadow-xl"
      >
        <h2 id="copiar-modal-title" className="mb-2 text-[16px] font-bold text-[#0f172a]">
          Copiar horário para todos os dias
        </h2>
        <p className="mb-6 text-[14px] leading-relaxed text-[#475569]">
          O horário de{' '}
          <strong>{DIAS[diaIdx]?.label}</strong> será copiado para
          todos os outros dias (substituindo os horários existentes). Essa
          ação não pode ser desfeita aqui — você pode salvar antes se
          quiser preservar o estado atual.
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onFechar}
            className="rounded-lg border border-[#e2e8f0] bg-white px-4 py-2 text-[13px] font-semibold text-[#475569] transition-colors hover:bg-[#f8fafc]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            className="rounded-lg bg-[#00a88e] px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-[#008f78]"
          >
            Confirmar cópia
          </button>
        </div>
      </div>
    </div>
  );
}

function EstadoVazio({ onUsarPadrao, desabilitado }) {
  return (
    <div className="rounded-xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] px-4 py-5 text-center">
      <Clock className="mx-auto mb-2 h-8 w-8 text-[#94a3b8]" aria-hidden />
      <p className="text-[13px] font-semibold text-[#475569]">Nenhum dia configurado</p>
      <p className="mt-0.5 text-[12px] text-[#94a3b8]">
        Ligue o botão ao lado de cada dia para definir o horário.
      </p>
      {!desabilitado && (
        <button
          type="button"
          onClick={onUsarPadrao}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#00a88e]/30 bg-[#f0fdf9] px-3 py-1.5 text-[12px] font-semibold text-[#00a88e] transition-colors hover:bg-[#dcfdf4]"
        >
          Usar horário comercial padrão (Seg–Sex, 8h–18h)
        </button>
      )}
    </div>
  );
}

function LinhaTurno({
  label,
  diaIdx,
  turnoIdx,
  turno,
  total,
  disabled,
  sobreposto,
  gradeDoDia,
  temGrade,
  clinicaFechada,
  textoGrade,
  onEditar,
  onRemover,
}) {
  const rotulo = rotuloTurno(turnoIdx, total);
  const fimInvalido = Boolean(
    turno.horaInicio && turno.horaFim && hhmm(turno.horaFim) <= hhmm(turno.horaInicio),
  );
  const erroTurno = fimInvalido || sobreposto;
  const classeHora = `${CLASSE_HORA} ${erroTurno ? 'border-red-400 bg-red-50' : 'border-[#e2e8f0]'}`;
  const foraDoExpediente =
    temGrade && !clinicaFechada && !erroTurno && !turnoCabeNaJanela(turno, gradeDoDia);

  return (
    <div>
      {rotulo && (
        <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#94a3b8]">
          {rotulo}
        </p>
      )}
      <div className="flex items-center gap-2">
        <input
          type="time"
          value={hhmm(turno.horaInicio)}
          onChange={(e) => onEditar({ horaInicio: e.target.value })}
          disabled={disabled}
          aria-label={`${label}, início do turno ${turnoIdx + 1}`}
          className={classeHora}
        />
        <span className="text-[12px] text-[#94a3b8]">até</span>
        <input
          type="time"
          value={hhmm(turno.horaFim)}
          onChange={(e) => onEditar({ horaFim: e.target.value })}
          disabled={disabled}
          aria-label={`${label}, fim do turno ${turnoIdx + 1}`}
          className={classeHora}
        />
        {total > 1 && !disabled && (
          <button
            type="button"
            onClick={onRemover}
            className="ml-auto inline-flex items-center justify-center rounded-md border border-red-200 bg-red-50 p-1.5 text-red-600 transition-colors hover:bg-red-100"
            title="Remover turno"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>
      {fimInvalido && (
        <p className="mt-1 text-[11px] text-red-600">
          Horário final deve ser depois do horário inicial.
        </p>
      )}
      {sobreposto && !fimInvalido && (
        <p className="mt-1 text-[11px] text-red-600">
          Este turno se sobrepõe a outro turno do dia.
        </p>
      )}
      {foraDoExpediente && (
        <span
          data-testid={`alerta-turno-fora-${diaIdx}-${turnoIdx}`}
          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#b45309]"
        >
          <AlertTriangle className="h-3.5 w-3.5 text-[#d97706]" aria-hidden />
          {`Fora do expediente da clínica (${textoGrade})`}
        </span>
      )}
    </div>
  );
}

/**
 * @param {{
 *   diasConfig: Array<{ ativo: boolean, turnos: Array<{ horaInicio: string, horaFim: string }> }>,
 *   onChange: (diasConfig: Array) => void,
 * }} props
 */
export function HorarioSemanaEditor({
  diasConfig,
  onChange,
  disabled = false,
  ordemDias = [0, 1, 2, 3, 4, 5, 6],
  maxTurnos,
  gradeClinica,
}) {
  const [confirmCopiarDia, setConfirmCopiarDia] = useState(null);
  const fecharModal = () => setConfirmCopiarDia(null);

  const atingiuLimite = (dia) => maxTurnos != null && dia.turnos.length >= maxTurnos;

  const atualizarDia = (diaIdx, patch) =>
    onChange(diasConfig.map((d, i) => (i === diaIdx ? { ...d, ...patch } : d)));

  const alternarDia = (diaIdx) => {
    if (disabled) return;
    const dia = diasConfig[diaIdx];
    atualizarDia(
      diaIdx,
      dia.ativo
        ? { ativo: false }
        : { ativo: true, turnos: dia.turnos.length ? dia.turnos : [emptyTurno()] },
    );
  };

  const adicionarTurno = (diaIdx) => {
    if (disabled) return;
    const dia = diasConfig[diaIdx];
    if (atingiuLimite(dia)) return;
    atualizarDia(diaIdx, { turnos: adicionarTurnoInteligente(dia.turnos) });
  };

  const removerTurno = (diaIdx, turnoIdx) => {
    if (disabled) return;
    atualizarDia(diaIdx, { turnos: diasConfig[diaIdx].turnos.filter((_, i) => i !== turnoIdx) });
  };

  const editarTurno = (diaIdx, turnoIdx, patch) => {
    if (disabled) return;
    const turnos = diasConfig[diaIdx].turnos.map((t, i) => (i === turnoIdx ? { ...t, ...patch } : t));
    atualizarDia(diaIdx, { turnos });
  };

  const pedirCopia = (diaIdx) => {
    if (disabled) return;
    setConfirmCopiarDia(diaIdx);
  };

  const confirmarCopia = () => {
    if (disabled) return;
    const origem = diasConfig[confirmCopiarDia];
    onChange(
      diasConfig.map((d, i) =>
        i === confirmCopiarDia
          ? d
          : { ...d, ativo: origem.ativo, turnos: origem.turnos.map((t) => ({ ...t })) },
      ),
    );
    fecharModal();
  };

  const todosDesmarcados = diasConfig.every((d) => !d.ativo);
  const temGrade = Array.isArray(gradeClinica) && gradeClinica.length > 0;

  return (
    <div className="space-y-2">
      {todosDesmarcados && (
        <EstadoVazio desabilitado={disabled} onUsarPadrao={() => onChange(HORARIO_COMERCIAL())} />
      )}

      {ordemDias.map((diaIdx) => {
        const { label } = DIAS[diaIdx];
        const dia = diasConfig[diaIdx];
        const gradeDoDia = expedienteDoDia(gradeClinica, diaIdx);
        const clinicaFechada = temGrade && gradeDoDia.length === 0;
        const textoGrade = gradeDoDia.map((t) => `${t.horaInicio} - ${t.horaFim}`).join(', ');
        const sobrepostos = encontrarSobrepostos(dia.turnos);

        return (
          <div
            key={diaIdx}
            className={`rounded-xl border bg-white transition-colors ${
              dia.ativo ? 'border-[#e2e8f0]' : 'border-[#f1f5f9] bg-[#fafafa]'
            }`}
          >
            <div className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Switch
                checked={dia.ativo}
                onChange={() => alternarDia(diaIdx)}
                ariaLabel={`${label} ${dia.ativo ? 'ativo' : 'inativo'}`}
                disabled={disabled}
              />
              <span
                className={`min-w-[110px] text-[13px] font-semibold ${
                  dia.ativo ? 'text-[#0f172a]' : 'text-[#94a3b8]'
                }`}
              >
                {label}
              </span>
              {temGrade && (
                <span
                  data-testid={`clinica-status-${diaIdx}`}
                  className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                    clinicaFechada
                      ? 'bg-[#f1f5f9] text-[#64748b]'
                      : 'border border-[#e2e8f0] bg-[#f8fafc] text-[#475569]'
                  }`}
                >
                  {clinicaFechada ? 'Clínica fechada' : `Expediente: ${textoGrade}`}
                </span>
              )}
              {!dia.ativo && (
                <span className="text-[12px] text-[#94a3b8]">
                  Fechado — ligue o botão para definir horários
                </span>
              )}
              {dia.ativo && clinicaFechada && (
                <span
                  data-testid={`alerta-dia-fechado-${diaIdx}`}
                  className="inline-flex items-center gap-1 rounded border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium text-[#92400e]"
                >
                  <AlertTriangle className="h-3.5 w-3.5 text-[#d97706]" aria-hidden />
                  Horário de exceção (clínica fechada)
                </span>
              )}
              {dia.ativo && sobrepostos.size > 0 && (
                <span className="ml-auto flex items-center gap-1 text-[12px] font-medium text-red-600">
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden />
                  Turnos sobrepostos
                </span>
              )}

              {dia.ativo && !disabled && sobrepostos.size === 0 && (
                <button
                  type="button"
                  onClick={() => pedirCopia(diaIdx)}
                  title="Copiar horário para todos os dias"
                  className="ml-auto flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden />
                  Copiar para todos
                </button>
              )}
            </div>

            {dia.ativo && (
              <div className="border-t border-[#f1f5f9] px-4 pb-3 pt-2 space-y-2">
                {dia.turnos.map((turno, turnoIdx) => (
                  <LinhaTurno
                    key={turnoIdx}
                    label={label}
                    diaIdx={diaIdx}
                    turnoIdx={turnoIdx}
                    turno={turno}
                    total={dia.turnos.length}
                    disabled={disabled}
                    sobreposto={sobrepostos.has(turnoIdx)}
                    gradeDoDia={gradeDoDia}
                    temGrade={temGrade}
                    clinicaFechada={clinicaFechada}
                    textoGrade={textoGrade}
                    onEditar={(patch) => editarTurno(diaIdx, turnoIdx, patch)}
                    onRemover={() => removerTurno(diaIdx, turnoIdx)}
                  />
                ))}

                {!disabled && (
                  <button
                    type="button"
                    onClick={() => adicionarTurno(diaIdx)}
                    disabled={atingiuLimite(dia)}
                    title={atingiuLimite(dia) ? 'Limite de horários atingido' : undefined}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-[#e2e8f0] px-3 py-1.5 text-[12px] font-medium text-[#64748b] transition-colors hover:border-[#00a88e]/40 hover:bg-[#f0fdf9] hover:text-[#00a88e]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    {atingiuLimite(dia) ? 'Limite de horários atingido' : 'Adicionar turno'}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {confirmCopiarDia !== null && (
        <ModalCopiar diaIdx={confirmCopiarDia} onConfirmar={confirmarCopia} onFechar={fecharModal} />
      )}
    </div>
  );
}
