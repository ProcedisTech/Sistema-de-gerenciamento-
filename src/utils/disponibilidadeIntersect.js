import { diaDaSemana as diaDaSemanaCalendario } from './datasClinica.js';

export function dentroDaDisponibilidade(appointment, grade) {
  if (appointment == null) return true;
  if (!appointment.dataAgendamento || !appointment.horaInicio) return true;
  const turnos = Array.isArray(grade) ? grade : [];
  if (turnos.length === 0) return true;
  const diaSemana = diaDaSemanaCalendario(appointment.dataAgendamento);
  if (Number.isNaN(diaSemana)) return true;
  const hora = String(appointment.horaInicio).slice(0, 5);
  const slotsDia = turnos.filter((s) => Number(s?.diaSemana) === diaSemana && s?.ativo !== false);
  if (slotsDia.length === 0) return false;
  return slotsDia.some((s) => {
    const inicio = String(s?.horaInicio || '').slice(0, 5);
    const fim = String(s?.horaFim || '').slice(0, 5);
    if (!inicio || !fim) return false;
    return hora >= inicio && hora < fim;
  });
}
