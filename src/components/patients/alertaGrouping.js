import { ANAMNESE_STYLE, SECAO_STYLE } from './alertaSeveridadeStyle.js';

const ORDEM_DOS_CAMPOS = [
  ['alergias', 'Alimentar'],
  ['alergiasPrincipioAtivo', 'Princípio ativo'],
  ['medicamentos', 'Medicamento'],
  ['antecedentes', 'Antecedente'],
];

const GROUP_DEFS = ORDEM_DOS_CAMPOS.map(([secao, label]) => ({ secao, label }));

/**
 * Agrupa alertas de perfil clínico + anamnese por campo (alimentar, princípio ativo,
 * medicamento, antecedente, anamnese). Usado na sidebar do perfil e no modal
 * "Todos os alertas clínicos".
 */
export function buildGroupedChips(alertasPerfil, alertasAnamnese) {
  const porCampo = new Map();
  for (const definicao of GROUP_DEFS) {
    const visual = SECAO_STYLE[definicao.secao];
    porCampo.set(definicao.secao, {
      secao: definicao.secao,
      label: definicao.label,
      color: visual.color,
      Icon: visual.Icon,
      items: [],
    });
  }
  const semCampo = porCampo.get('antecedentes');
  alertasPerfil.forEach((item) => {
    const destino = porCampo.get(item.secao) ?? semCampo;
    destino.items.push({ key: item.key, label: item.valor || item.titulo });
  });
  const saida = GROUP_DEFS.map((definicao) => porCampo.get(definicao.secao));
  if (alertasAnamnese.length > 0) {
    saida.push({
      secao: 'anamnese',
      label: 'Anamnese',
      color: ANAMNESE_STYLE.color,
      Icon: ANAMNESE_STYLE.Icon,
      items: alertasAnamnese.map((item) => ({
        key: item.key,
        label: item.titulo || item.valor,
      })),
    });
  }
  return saida.filter((grupo) => grupo.items.length > 0);
}
