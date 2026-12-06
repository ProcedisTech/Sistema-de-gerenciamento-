// Faixa de fotos da visita: todas as categorias lado a lado numa linha só.
// Quando não cabe tudo, a última vaga vira "+N" (N = fotos que ficaram de fora).

export const GAP_FOTO = 8; // gap-2 entre miniaturas da mesma categoria
export const GAP_CATEGORIA = 12; // gap-3 entre categorias

/**
 * @param {Array<{key:string,label:string,fotos:Array}>} categorias na ordem de exibição
 * @param {number} largura largura disponível em px (0/indefinida = sem limite)
 * @param {number} thumb lado da miniatura em px
 * @returns {{ categorias: Array<{key,label,fotos}>, restantes: number, primeiraOculta: object|null }}
 */
export function calcularFaixaFotos(categorias, largura, thumb) {
  const lista = Array.isArray(categorias) ? categorias : [];
  const total = lista.reduce((acc, c) => acc + c.fotos.length, 0);
  if (!largura || !thumb || total === 0) {
    return { categorias: lista, restantes: 0, primeiraOculta: null };
  }

  // Largura ocupada se mostrarmos `n` fotos na ordem (e, opcionalmente, a vaga do "+N" logo depois).
  const larguraCom = (n, comMais) => {
    let usado = 0;
    let colocadas = 0;
    let gruposUsados = 0;
    for (const c of lista) {
      if (colocadas >= n) break;
      const aqui = Math.min(c.fotos.length, n - colocadas);
      usado += (gruposUsados > 0 ? GAP_CATEGORIA : 0) + aqui * thumb + (aqui - 1) * GAP_FOTO;
      colocadas += aqui;
      gruposUsados += 1;
    }
    if (comMais) usado += (n > 0 ? GAP_FOTO : 0) + thumb;
    return usado;
  };

  if (larguraCom(total, false) <= largura) {
    return { categorias: lista, restantes: 0, primeiraOculta: null };
  }

  let visiveis = 0;
  while (visiveis < total && larguraCom(visiveis + 1, true) <= largura) visiveis += 1;

  const cortadas = [];
  let colocadas = 0;
  let primeiraOculta = null;
  for (const c of lista) {
    const aqui = Math.max(0, Math.min(c.fotos.length, visiveis - colocadas));
    if (aqui > 0) cortadas.push({ ...c, fotos: c.fotos.slice(0, aqui) });
    if (!primeiraOculta && aqui < c.fotos.length) primeiraOculta = c.fotos[aqui];
    colocadas += aqui;
  }
  return { categorias: cortadas, restantes: total - visiveis, primeiraOculta };
}
