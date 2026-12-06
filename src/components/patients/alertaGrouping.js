import { ANAMNESE_STYLE, SECAO_STYLE } from './alertaSeveridadeStyle.js';

// Ordem de exibição dos grupos de alerta: [seção, rótulo].
// Rótulos = os da faixa do atendimento (AlertasClinicosPanel, FaixaHub), para o mesmo dado ter o mesmo nome.
const GRUPOS_FIXOS = [
  ['alergias', 'Alergia alimentar'],
  ['alergiasPrincipioAtivo', 'Alergia a princípio ativo'],
  ['medicamentos', 'Medicamento em uso'],
  ['antecedentes', 'Condição de saúde'],
];

/**
 * Agrupa os alertas clínicos por categoria (alergia alimentar, princípio ativo,
 * medicamento, antecedente, anamnese). Usado na sidebar do perfil e no modal
 * "Todos os alertas clínicos". Grupos sem itens ficam de fora.
 */
export function buildGroupedChips(alertas, alertasAnamnese) {
  const grupos = GRUPOS_FIXOS.map(([secao, label]) => ({
    secao,
    label,
    color: SECAO_STYLE[secao].color,
    Icon: SECAO_STYLE[secao].Icon,
    items: [],
  }));
  const porSecao = new Map(grupos.map((g) => [g.secao, g]));
  const antecedentes = porSecao.get('antecedentes');

  alertas.forEach((alerta) => {
    const grupo = porSecao.get(alerta.secao) ?? antecedentes;
    grupo.items.push({ key: alerta.key, label: alerta.valor || alerta.titulo });
  });

  if (alertasAnamnese.length !== 0) {
    grupos.push({
      secao: 'anamnese',
      label: 'Declarado na anamnese',
      color: ANAMNESE_STYLE.color,
      Icon: ANAMNESE_STYLE.Icon,
      items: alertasAnamnese.map((a) => ({ key: a.key, label: a.titulo || a.valor })),
    });
  }

  return grupos.filter((g) => g.items.length > 0);
}
