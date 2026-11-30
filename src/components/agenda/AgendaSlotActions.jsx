import { Calendar, Check, FileText, Info, MessageCircle, UserX, XCircle } from 'lucide-react';
import { getAgendaSlotActionVisibility } from '../../utils/agendaSlotActionVisibility.js';
import {
  resolveMotivoCancelamentoFromRow,
  labelMotivoCancelamentoFallback,
  isAgendaNoShow,
} from '../../utils/agendaCancelamentoMotivo.js';

const CHIP_BASE =
  'inline-flex items-center justify-center rounded-md disabled:opacity-50 transition-colors';
const CHIP_COMPACT = `${CHIP_BASE} p-1.5`;
const CHIP_DEFAULT = `${CHIP_BASE} gap-1 px-2 py-1 text-xs font-medium`;

/**
 * Ações disponíveis pra um slot da agenda.
 */
export default function AgendaSlotActions({
  agenda,
  onMarcarRealizado,
  onMarcarNaoCompareceu,
  onReagendar,
  onCancelar,
  onEnviarWhatsApp,
  onEnviarAnamnese,
  onRemoverBloqueio,
  disabled = false,
  compact = false,
  panel = false,
  canCancelar = true,
}) {
  const status = agenda?.status;
  const tipo = agenda?.tipo;
  const v = getAgendaSlotActionVisibility(status, { tipo });

  // Ordem de exibição; cada item: quando aparece, rótulo, ícone, cores e callback.
  const chips = [
    {
      show: v.showRealizado,
      title: 'Marcar como realizado',
      label: 'Realizado',
      Icon: Check,
      cores: 'bg-blue-50 text-blue-700 hover:bg-blue-100',
      onClick: onMarcarRealizado,
    },
    {
      show: Boolean(v.showNaoCompareceu && canCancelar && onMarcarNaoCompareceu),
      title: 'Marcar não compareceu (no-show)',
      label: 'Não compareceu',
      Icon: UserX,
      cores: 'bg-orange-50 text-orange-700 hover:bg-orange-100',
      onClick: onMarcarNaoCompareceu,
    },
    {
      show: v.showWhatsApp,
      title: 'Enviar confirmação via WhatsApp',
      label: 'WhatsApp',
      Icon: MessageCircle,
      cores: 'bg-green-50 text-green-800 hover:bg-green-100',
      onClick: onEnviarWhatsApp,
    },
    {
      show: v.showAnamnese,
      title: 'Enviar link da Anamnese via WhatsApp',
      label: 'Anamnese',
      Icon: FileText,
      cores: 'bg-teal-50 text-teal-800 hover:bg-teal-100',
      onClick: onEnviarAnamnese,
    },
    {
      show: Boolean(v.showReagendar && onReagendar),
      title: 'Reagendar',
      label: 'Reagendar',
      Icon: Calendar,
      cores: 'bg-purple-50 text-purple-800 hover:bg-purple-100',
      onClick: onReagendar,
    },
    {
      show: Boolean(v.showCancelar && canCancelar && onCancelar),
      title: 'Cancelar agendamento',
      label: 'Cancelar',
      Icon: XCircle,
      cores: 'bg-red-50 text-red-700 hover:bg-red-100',
      onClick: onCancelar,
    },
    {
      show: v.showRemoverBloqueio,
      title: 'Remover bloqueio',
      label: 'Remover bloqueio',
      Icon: XCircle,
      cores: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
      onClick: onRemoverBloqueio,
    },
  ].filter((c) => c.show);

  const { codigo: motivoCodigo, nome: motivoNome } =
    status === 'cancelado' ? resolveMotivoCancelamentoFromRow(agenda) : { codigo: null, nome: '' };
  const codigoTrim = motivoCodigo != null && String(motivoCodigo).trim() !== '' ? String(motivoCodigo).trim() : '';
  const noShow = status === 'cancelado' && isAgendaNoShow(agenda);
  const showMotivoLine = status === 'cancelado' && (motivoNome || codigoTrim || noShow);
  const labelMotivo = noShow
    ? 'Não compareceu (no-show)'
    : motivoNome || (codigoTrim ? labelMotivoCancelamentoFallback(codigoTrim) : '');
  const motivoTitle = showMotivoLine ? `Motivo: ${labelMotivo}` : '';

  // Desenho compacto: só ícone, com aria-label igual ao título.
  const botoesCompactos = chips.map((chip) => (
    <button
      key={chip.title}
      type="button"
      onClick={chip.onClick}
      disabled={disabled}
      title={chip.title}
      aria-label={chip.title}
      className={`${CHIP_COMPACT} ${chip.cores}`}
    >
      <chip.Icon className="h-3.5 w-3.5" aria-hidden />
    </button>
  ));

  // Desenhos largo e painel: ícone + rótulo.
  const botoesLargos = chips.map((chip) => (
    <button
      key={chip.title}
      type="button"
      onClick={chip.onClick}
      disabled={disabled}
      title={chip.title}
      className={`${CHIP_DEFAULT} ${chip.cores}`}
    >
      <chip.Icon className="h-3.5 w-3.5" />
      {chip.label}
    </button>
  ));

  const grupoLargo = chips.length > 0 ? <div className="flex flex-wrap gap-1">{botoesLargos}</div> : null;

  if (panel) {
    return (
      <div className="flex flex-col gap-1.5">
        {showMotivoLine ? (
          <span
            className="inline-block max-w-full truncate rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
            title={motivoTitle}
          >
            {labelMotivo}
          </span>
        ) : null}
        {grupoLargo}
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1">
        {showMotivoLine ? (
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-md p-1 text-gray-500 hover:bg-gray-100"
            title={motivoTitle}
            aria-label={motivoTitle}
          >
            <Info className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
        {botoesCompactos}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      {tipo === 'bloqueio' && status !== 'cancelado' ? (
        <span className="text-xs font-medium text-slate-600">Horário bloqueado</span>
      ) : null}
      {status === 'realizado' ? (
        <span className="text-xs italic text-gray-500">Atendimento finalizado</span>
      ) : null}
      {status === 'cancelado' ? (
        <span className="text-xs italic text-gray-500">{noShow ? 'Cancelado — no-show' : 'Cancelado'}</span>
      ) : status === 'reagendado' ? (
        <span className="text-xs italic text-purple-800">Reagendado</span>
      ) : null}
      {showMotivoLine ? <p className="text-sm text-gray-500">Motivo: {labelMotivo}</p> : null}

      {grupoLargo}
    </div>
  );
}
