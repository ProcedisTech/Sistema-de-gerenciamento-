import { useEffect, useState } from 'react';
import { termosApi } from '../services/api';
import { idsFilaExigida } from '../utils/termoResolucao';

/**
 * Pendência do hub = faltantes da resolução (mesmo critério do gate).
 * INSTITUCIONAL na fila da aba Termos não entra aqui.
 */
function montarFila(resolucao) {
  const faltantes = resolucao.faltantes || [];
  return idsFilaExigida(resolucao).map((id) => ({
    id,
    titulo: faltantes.find((f) => String(f.termoId) === id)?.titulo || 'Termo',
  }));
}

export function useTermosPendentes(
  pacienteId,
  { catalogoIds = [], planejamentoItemIds = [], exigirFilaVinculo = true, chaveRebusca = 0, atendimentoId = null } = {}
) {
  const [isLoading, setIsLoading] = useState(true);
  const [pendentes, setPendentes] = useState([]);
  const [resolucao, setResolucao] = useState(null);
  const catalogoKey = (catalogoIds || []).map(String).join(',');
  const itemKey = (planejamentoItemIds || []).map(String).join(',');


  useEffect(() => {
    let cancelled = false;
    if (!pacienteId) {
      setPendentes([]);
      setResolucao(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    (async () => {
      try {
        const bruto = await termosApi.resolver({
          pacienteId,
          catalogoIds,
          ...(planejamentoItemIds?.length ? { planejamentoItemIds } : {}),
          ...(atendimentoId ? { atendimentoId } : {}),
        });
        if (cancelled) return;
        const dto = bruto && typeof bruto === 'object' ? bruto : {};
        setResolucao(dto);
        setPendentes(exigirFilaVinculo ? montarFila(dto) : []);
      } catch {
        if (!cancelled) {
          setPendentes([]);
          setResolucao(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // catalogoKey/itemKey representam o conteúdo das listas (a lista nova a cada render não refaz o pedido)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId, catalogoKey, itemKey, exigirFilaVinculo, chaveRebusca, atendimentoId]);

  return { pendentes, count: pendentes.length, isLoading, resolucao };
}
