import { agendasApi } from '../../services/api';
import { toDateKey } from '../../utils/agendaDateUtils';
import { parseDataCalendario } from '../../utils/datasClinica.js';
import { filterKpiCountableAppointments } from '../../utils/agendaKpiDrilldown';
import { normalizeApiList } from '../../utils/agendaDashboardMapping';
import { countBloqueioPeriodoConflicts } from '../../utils/agendaBloqueioConflicts.js';
import { dayBoundsFromWindows, getDayWindowsForIso } from '../../utils/disponibilidadeDayWindows.js';
import { minutesToHhmm } from '../../utils/agendaAvailability.js';
import { addMinutesToTime } from '../../utils/agendaMapping';
import {
  TIPO_ATENDIMENTO_CONSULTA,
  TIPO_ATENDIMENTO_PROCEDIMENTO,
} from '../../utils/agendaTipoProcedimento.js';

export function primeiroDoMes(iso) {
  const partes = parseDataCalendario(iso);
  if (!partes) return null;
  return new Date(partes.ano, partes.mes - 1, 1);
}

export function normalizeEquipeList(raw) {
  const lista = Array.isArray(raw) ? raw : Array.isArray(raw?.content) ? raw.content : [];
  return lista
    .map((pessoa) => {
      const roleUserId = String(pessoa?.roleUserId || pessoa?.role_user_id || pessoa?.id || '').trim();
      if (!roleUserId) return null;
      const nomeBruto = pessoa?.nomeCompleto || pessoa?.nome || pessoa?.name || pessoa?.username || 'Profissional';
      return {
        roleUserId,
        nome: String(nomeBruto).trim() || 'Profissional',
        roleNome: pessoa?.roleNome || pessoa?.role_nome || pessoa?.papel || pessoa?.role || '',
        fotoUrl: pessoa?.fotoUrl || pessoa?.foto_url || pessoa?.urlFoto || '',
        especialidade: pessoa?.especialidade || pessoa?.specialty || '',
        apareceNaAgenda: pessoa?.apareceNaAgenda !== false,
      };
    })
    .filter(Boolean);
}

export function normalizePatientOption(patient) {
  const id = patient?.id || patient?.cpf || patient?.nome || patient?.nomeCompleto;
  const nome = patient?.nome || patient?.nomeCompleto || patient?.name || 'Paciente';
  const telefone =
    patient?.telefone ||
    patient?.phone ||
    patient?.telefoneNumero ||
    patient?.telefonePrincipal ||
    '';
  return { id: String(id || nome), nome, telefone, raw: patient };
}

export function defaultBloqueioForm(selectedDay) {
  return {
    data: selectedDay || '',
    horaInicio: '09:00',
    horaFim: '10:00',
    duracaoMin: 60,
    diaInteiro: false,
    motivo: '',
  };
}

export function boundsDoExpediente(disp, iso) {
  const janelas = getDayWindowsForIso(iso, disp);
  if (!janelas.length) {
    return { ok: false, error: 'Profissional não atende neste dia.' };
  }
  const limites = dayBoundsFromWindows(janelas);
  return {
    ok: true,
    horaInicio: minutesToHhmm(limites.dayStartMin),
    horaFim: minutesToHhmm(limites.dayEndMin),
  };
}

export function deriveBloqueioIntervalFromForm(bloqueioForm) {
  const horaInicio = String(bloqueioForm?.horaInicio || '').slice(0, 5);
  const horaFim = bloqueioForm?.diaInteiro
    ? String(bloqueioForm?.horaFim || '').slice(0, 5)
    : addMinutesToTime(horaInicio, Number(bloqueioForm?.duracaoMin) || 60);
  return { horaInicio, horaFim };
}

export async function contarConflitosDoBloqueio(prof, dataAgendamento, horaInicio, horaFim) {
  try {
    const bruto = await agendasApi.byProfissional(prof, dataAgendamento);
    const count = countBloqueioPeriodoConflicts(normalizeApiList(bruto), {
      profissionalRoleUserId: prof,
      dataAgendamento,
      horaInicio,
      horaFim,
    });
    return { ok: true, count };
  } catch {
    return { ok: false, count: null };
  }
}

export function countHojeFromAppointments(rows, todayIso) {
  return filterKpiCountableAppointments(rows).filter((row) => toDateKey(row.data) === todayIso).length;
}

export function bloqueioTimeToMinutes(valor) {
  if (valor == null || valor === '') return 0;
  const partes = String(valor).trim().split(':');
  const horas = Number(partes[0]);
  const minutos = Number(partes[1] ?? 0);
  if (Number.isNaN(horas)) return 0;
  return horas * 60 + (Number.isNaN(minutos) ? 0 : minutos);
}

export function defaultForm(selectedDay, _patientOptions, firstProcedimentoOption) {
  const procedimento = firstProcedimentoOption || {};
  return {
    pacienteId: '',
    pacienteNome: '',
    telefone: '',
    procedimentoNome: '',
    catalogoProcedimentoSaudeIds: procedimento.id ? [String(procedimento.id)] : [],
    data: selectedDay || '',
    horaInicio: '',
    horaFimSlot: '',
    duracaoMin: 30,
    observacao: '',
    tipoAtendimento: procedimento.id ? TIPO_ATENDIMENTO_PROCEDIMENTO : TIPO_ATENDIMENTO_CONSULTA,
    tipoAtendimentoLocked: false,
    agendamentoTipoRetorno: false,
    procedimentoFeitoOrigemId: '',
    procedimentosFeitosRaiz: [],
    planejamentoItensRaiz: [],
    procedimentosRaizLoading: false,
    procedimentosRaizError: '',
    retornoOrigemNome: '',
    retornoDataPlanejada: null,
    retornoOrigemTipo: '',
    retornoPlanoTitulo: null,
    retornoVisitaLabel: null,
    retornoHoraPai: null,
    retornoStatusPai: null,
  };
}

export function groupByDate(rows) {
  return rows.reduce((acc, row) => {
    const chave = toDateKey(row.data);
    if (!chave) return acc;
    if (!acc[chave]) acc[chave] = [];
    acc[chave].push(row);
    return acc;
  }, {});
}
