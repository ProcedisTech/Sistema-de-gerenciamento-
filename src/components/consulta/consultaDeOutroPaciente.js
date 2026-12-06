/** A consulta aberta no servidor é de um paciente diferente do que está na tela. */
export function ehConsultaDeOutroPaciente(consulta, paciente) {
  return Boolean(consulta) && paciente?.id != null && String(consulta.pacienteId) !== String(paciente.id);
}

export const AVISO_CONSULTA_DE_OUTRO_PACIENTE =
  'A consulta aberta é de outro paciente. Volte à consulta pelo atalho do topo.';
