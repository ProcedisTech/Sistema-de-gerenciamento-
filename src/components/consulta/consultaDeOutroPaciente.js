/** A consulta aberta no servidor é de um paciente diferente do que está na tela. */
export function ehConsultaDeOutroPaciente(consulta, paciente) {
  return Boolean(consulta) && paciente?.id != null && String(consulta.pacienteId) !== String(paciente.id);
}

export const AVISO_CONSULTA_DE_OUTRO_PACIENTE =
  'A consulta aberta é de outro paciente. Volte à consulta pelo atalho do topo.';

/** Painel do perfil na consulta: com o planejamento aberto, a aba Planos do painel não grava (um editor por plano). */
export const AVISO_PLANOS_SO_LEITURA_NO_PAINEL =
  'O planejamento está aberto na consulta. Altere o plano por lá; aqui ele fica só para leitura.';
