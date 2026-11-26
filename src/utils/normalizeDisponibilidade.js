function textoCheio(valor) {
  return typeof valor === "string" && valor.trim() !== "";
}

function itemVale(item) {
  if (item == null || typeof item !== "object") return false;
  if (item.ativo === false) return false;
  return textoCheio(item.horaInicio) && textoCheio(item.horaFim);
}

function soOsQueValem(lista) {
  if (!Array.isArray(lista)) return [];
  const aceitos = [];
  for (const item of lista) {
    if (itemVale(item)) aceitos.push(item);
  }
  return aceitos;
}

function classificar(raw) {
  if (raw == null || typeof raw !== "object") return { forma: "escalar" };
  if (Array.isArray(raw)) return { forma: "lista", itens: raw };
  return { forma: "envelope", corpo: raw };
}

function gradeEscolhida(corpo, clinicaHorarios) {
  const grade = corpo.gradeClinica;
  if (Array.isArray(grade) && grade.length > 0) return grade;
  return clinicaHorarios;
}

function escolher(entrada, clinicaHorarios) {
  if (entrada.forma === "escalar") return soOsQueValem(clinicaHorarios);
  if (entrada.forma === "lista") return soOsQueValem(entrada.itens);

  const corpo = entrada.corpo;
  const turnos = soOsQueValem(corpo.turnos);
  if (corpo.seguirHorarioClinica === false && turnos.length > 0) return turnos;

  const daGrade = soOsQueValem(gradeEscolhida(corpo, clinicaHorarios));
  if (daGrade.length > 0) return daGrade;
  if (turnos.length > 0) return turnos;
  return soOsQueValem(clinicaHorarios);
}

export function normalizeDisponibilidade(raw, clinicaHorarios = []) {
  return escolher(classificar(raw), clinicaHorarios);
}
