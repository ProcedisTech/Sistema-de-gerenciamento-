const textoCheio = (v) => typeof v === "string" && v.trim() !== "";

const vale = (item) =>
  item != null &&
  typeof item === "object" &&
  item.ativo !== false &&
  textoCheio(item.horaInicio) &&
  textoCheio(item.horaFim);

const validos = (lista) => (Array.isArray(lista) ? lista.filter(vale) : []);

export function normalizeDisponibilidade(raw, clinicaHorarios = []) {
  if (raw == null || typeof raw !== "object") return validos(clinicaHorarios);
  if (Array.isArray(raw)) return validos(raw);

  const turnos = validos(raw.turnos);
  if (raw.seguirHorarioClinica === false && turnos.length > 0) return turnos;

  const grade = raw.gradeClinica;
  const base =
    Array.isArray(grade) && grade.length > 0 ? grade : clinicaHorarios;
  const daGrade = validos(base);
  if (daGrade.length > 0) return daGrade;
  return turnos.length > 0 ? turnos : validos(clinicaHorarios);
}
