/**
 * Compara dois horários HH:MM lexicograficamente.
 * Válido porque <input type="time"> sempre produz zero-padded HH:MM.
 */
export function hhmm(str) {
  if (str == null || str === '') return '';
  return String(str).slice(0, 5);
}

/**
 * Retorna um Set com os índices dos turnos sobrepostos dentro de um array de turnos.
 * Turnos são comparados em pares após ordenação por horaInicio.
 */
export function encontrarSobrepostos(turnos) {
  if (!turnos || turnos.length < 2) return new Set();
  const indexed = turnos.map((t, i) => ({ ...t, _orig: i }));
  indexed.sort((a, b) => hhmm(a.horaInicio).localeCompare(hhmm(b.horaInicio)));
  const conflitantes = new Set();
  for (let i = 0; i < indexed.length - 1; i++) {
    if (hhmm(indexed[i].horaFim) > hhmm(indexed[i + 1].horaInicio)) {
      conflitantes.add(indexed[i]._orig);
      conflitantes.add(indexed[i + 1]._orig);
    }
  }
  return conflitantes;
}

export function timeToMinutes(texto) {
  if (texto == null || texto === '') return 0;
  const pedacos = String(texto).split(':');
  const hora = Number(pedacos[0]);
  const minuto = Number(pedacos[1]);
  if (Number.isNaN(hora) || Number.isNaN(minuto)) return 0;
  return hora * 60 + minuto;
}

export function minutesToTime(minutos) {
  const limitado = Math.min(1439, Math.max(0, Math.trunc(Number(minutos) || 0)));
  const hora = Math.floor(limitado / 60);
  const minuto = limitado % 60;
  return `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`;
}
function partirTurnoLongo(turno) {
  const [ini, fim] = [turno.horaInicio, turno.horaFim].map((hora) => timeToMinutes(hora));
  const meioDia = 12 * 60;
  const fimDaManha = Math.min(Math.max(ini + 4 * 60, meioDia), fim - 2 * 60);
  const inicioDaTarde = fimDaManha + 60;
  const manha = { horaInicio: minutesToTime(ini), horaFim: minutesToTime(fimDaManha) };
  const tarde = { horaInicio: minutesToTime(inicioDaTarde), horaFim: minutesToTime(fim) };
  return [manha, tarde];
}

function tentarNoFim(lista) {
  const ultimo = lista[lista.length - 1];
  const fimUltimo = timeToMinutes(ultimo.horaFim);
  const pausa = lista.length === 1 || fimUltimo < 18 * 60 ? 60 : 30;
  const duracao = lista.length === 1 ? 300 : 180;
  const inicio = fimUltimo + pausa;
  const fim = Math.min(inicio + duracao, 23 * 60);
  if (fim <= inicio) return null;
  return lista.concat([{ horaInicio: minutesToTime(inicio), horaFim: minutesToTime(fim) }]);
}

function partirOMaior(lista) {
  let indice = 0;
  let maior = -1;
  lista.forEach((turno, i) => {
    const duracao = timeToMinutes(turno.horaFim) - timeToMinutes(turno.horaInicio);
    if (duracao > maior) {
      maior = duracao;
      indice = i;
    }
  });
  if (maior < 62) return lista.slice();
  const alvo = lista[indice];
  const ini = timeToMinutes(alvo.horaInicio);
  const fim = timeToMinutes(alvo.horaFim);
  const meio = Math.floor((ini + fim) / 2);
  const primeira = { horaInicio: minutesToTime(ini), horaFim: minutesToTime(meio - 30) };
  const segunda = { horaInicio: minutesToTime(meio + 30), horaFim: minutesToTime(fim) };
  const copia = lista.slice();
  copia.splice(indice, 1, primeira, segunda);
  return copia;
}

export function adicionarTurnoInteligente(turnos) {
  const lista = Array.isArray(turnos) ? turnos.slice() : [];
  if (lista.length === 0) {
    return [{ horaInicio: '08:00', horaFim: '18:00' }];
  }
  if (lista.length === 1) {
    const duracao = timeToMinutes(lista[0].horaFim) - timeToMinutes(lista[0].horaInicio);
    if (duracao >= 300) return partirTurnoLongo(lista[0]);
  }
  return tentarNoFim(lista) || partirOMaior(lista);
}

function itensDeDisponibilidade(dados) {
  if (Array.isArray(dados)) return dados;
  if (dados && Array.isArray(dados.turnos)) return dados.turnos;
  return [];
}

export function dispToDiasConfig(dados) {
  const porDia = Array.from({ length: 7 }, () => []);
  itensDeDisponibilidade(dados).forEach((item) => {
    if (!item || item.ativo === false) return;
    const dia = Number(item.diaSemana);
    if (!Number.isInteger(dia) || dia < 0 || dia > 6) return;
    porDia[dia].push({
      horaInicio: hhmm(item.horaInicio) || '08:00',
      horaFim: hhmm(item.horaFim) || '18:00',
    });
  });
  return porDia.map((turnos) =>
    turnos.length
      ? { ativo: true, turnos }
      : { ativo: false, turnos: [{ horaInicio: '08:00', horaFim: '18:00' }] },
  );
}

export function diasConfigToDisp(dias) {
  const saida = [];
  (dias || []).forEach((dia, indice) => {
    if (!dia || !dia.ativo) return;
    (dia.turnos || []).forEach((turno) => {
      if (!turno || !turno.horaInicio || !turno.horaFim) return;
      const { horaInicio, horaFim } = turno;
      saida.push({ id: null, ativo: true, diaSemana: indice, horaInicio, horaFim });
    });
  });
  return saida;
}

export function fundirJanelasMinutos(turnos) {
  const minutos = [];
  (turnos || []).forEach((turno) => {
    const ini = timeToMinutes(turno.horaInicio);
    const fim = timeToMinutes(turno.horaFim);
    if (fim <= ini) return;
    minutos.push({ ini, fim });
  });
  minutos.sort((a, b) => a.ini - b.ini);
  const resultado = [];
  for (const janela of minutos) {
    const anterior = resultado.at(-1);
    if (anterior === undefined || janela.ini > anterior.fim) {
      resultado.push({ ini: janela.ini, fim: janela.fim });
    } else if (janela.fim > anterior.fim) {
      anterior.fim = janela.fim;
    }
  }
  return resultado;
}
