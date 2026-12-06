import { useState, useCallback, useRef, useEffect } from 'react';
import { perfilClinicoApi, catalogoClinicoApi, getApiErrorToastMessage } from '../services/api';

/**
 * Normaliza sexo para o parâmetro da API de catálogo de antecedentes.
 * Retorna 'M', 'F' ou undefined (omitido).
 */
function normalizeSexoForApi(sexo) {
  if (!sexo) return undefined;
  const s = String(sexo).trim().toUpperCase();
  if (s === 'M' || s === 'MASCULINO' || s === 'MALE') return 'M';
  if (s === 'F' || s === 'FEMININO' || s === 'FEMALE') return 'F';
  return undefined;
}

/**
 * Mapeia a resposta do GET /perfil-clinico para o estado da UI.
 * `id` = id do catálogo (contrato back).
 * @param {object} data — PerfilClinicoResponseDTO
 */
export function mapGetToState(respostaGet) {
  const data = respostaGet;
  const toChips = (arr) =>
    Array.isArray(arr)
      ? arr.map((item) => {
          const reacoes = Array.isArray(item.reacoes)
            ? item.reacoes
                .filter((r) => r?.reacaoAdversaId != null)
                .map((r) => ({
                  reacaoAdversaId: r.reacaoAdversaId,
                  reacaoNome: r.reacaoNome ?? null,
                  declaracaoReacaoId: r.declaracaoReacaoId ?? null,
                  escopo: r.escopo ?? null,
                }))
            : [];
          const topId = item.reacaoAdversaId ?? reacoes[0]?.reacaoAdversaId ?? null;
          const topNome = item.reacaoNome ?? reacoes[0]?.reacaoNome ?? null;
          return {
            id: item.id ?? item.codigo,
            codigo: item.codigo,
            nome: item.nome,
            observacao: item.observacao ?? '',
            tipoCodigo: item.tipoCodigo ?? undefined,
            dose: item.dose ?? '',
            frequencia: item.frequencia ?? '',
            usoContinuo: item.usoContinuo ?? true,
            origemDeclaracao: item.origemDeclaracao ?? null,
            confirmadoEm: item.confirmadoEm ?? null,
            registradoPorNome: item.registradoPorNome ?? null,
            reacaoAdversaId: topId,
            reacaoNome: topNome,
            reacoes: reacoes.length
              ? reacoes
              : topId
                ? [{ reacaoAdversaId: topId, reacaoNome: topNome }]
                : [],
          };
        })
      : [];

  return {
    alergias: toChips(data?.alergias),
    alergiasPrincipioAtivo: toChips(data?.alergiasPrincipioAtivo),
    medicamentosEmUso: toChips(data?.medicamentosEmUso),
    antecedentes: toChips(data?.antecedentes),
  };
}

/**
 * Mensagem amigável para erros de carregamento do perfil clínico.
 * Perfil vazio = GET 200 com listas vazias (não passa por aqui).
 */
export function classifyPerfilError(err) {
  const status = err != null && typeof err === 'object' ? err.status : undefined;
  if (status === 403) {
    return 'Paciente não pertence a esta clínica.';
  }
  if (status === 404) {
    return 'Paciente não encontrado.';
  }
  return getApiErrorToastMessage(
    err,
    'Não foi possível carregar o perfil clínico. Tente novamente.',
  );
}

/**
 * Monta o body do PUT. Sempre envia as 4 listas; o servidor só desativa o que vier em `removidos`.
 */
function mapStateToPutBody(state, roleUserId) {
  const toPayload = (arr, { withReacoes = false } = {}) =>
    Array.isArray(arr)
      ? arr.map((item) => {
          const base = {
            id: item.id,
            codigo: item.codigo,
            nome: item.nome,
            observacao: item.observacao || null,
            dose: item.dose || null,
            frequencia: item.frequencia || null,
            usoContinuo: item.usoContinuo ?? null,
          };
          if (!withReacoes) {
            return { ...base, reacaoAdversaId: item.reacaoAdversaId || null };
          }
          const ids = Array.isArray(item.reacoes)
            ? item.reacoes.map((r) => r.reacaoAdversaId).filter(Boolean)
            : [];
          if (ids.length === 0 && item.reacaoAdversaId) {
            ids.push(item.reacaoAdversaId);
          }
          return {
            ...base,
            reacaoAdversaId: ids[0] || null,
            reacoesAdversasIds: ids,
          };
        })
      : [];

  return {
    roleUserId,
    alergias: toPayload(state.alergias),
    alergiasPrincipioAtivo: toPayload(state.alergiasPrincipioAtivo, { withReacoes: true }),
    medicamentosEmUso: toPayload(state.medicamentosEmUso),
    antecedentes: toPayload(state.antecedentes),
    removidos: {
      alergias: state.removidos?.alergias ?? [],
      alergiasPrincipioAtivo: state.removidos?.alergiasPrincipioAtivo ?? [],
      medicamentosEmUso: state.removidos?.medicamentosEmUso ?? [],
      antecedentes: state.removidos?.antecedentes ?? [],
    },
  };
}

const EMPTY_STATE = {
  alergias: [],
  alergiasPrincipioAtivo: [],
  medicamentosEmUso: [],
  antecedentes: [],
};

/**
 * Hook de estado do Perfil Clínico de um paciente.
 */
export function usePerfilClinico(pacienteId, roleUserId, sexoPaciente, { draft = null, onDraftChange = () => {} } = {}) {
  const [state, setState] = useState(EMPTY_STATE);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [tiposByCodigo, setTiposByCodigo] = useState({});
  const [reacoesAdversas, setReacoesAdversas] = useState([]);

  const stateRef = useRef(state);
  stateRef.current = state;

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const sexoNorm = normalizeSexoForApi(sexoPaciente);

  const load = useCallback(async () => {
    if (!pacienteId) return;
    if (draftRef.current?.pacienteId === pacienteId && draftRef.current?.isDirty) {
      setState(draftRef.current.state ?? EMPTY_STATE);
      setIsDirty(true);
      setError(null);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const data = await perfilClinicoApi.get(pacienteId);
      const mapped = mapGetToState(data);
      setState(mapped);
      setIsDirty(false);
      onDraftChange({ pacienteId, state: mapped, isDirty: false });
    } catch (err) {
      if (draftRef.current?.pacienteId === pacienteId && draftRef.current?.isDirty) {
        setState(draftRef.current.state ?? EMPTY_STATE);
        setIsDirty(true);
      }
      setError(err);
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    catalogoClinicoApi.tiposAntecedente()
      .then((d) => {
        if (cancelled || !Array.isArray(d)) return;
        const map = {};
        d.forEach((t) => {
          if (t?.codigo) map[t.codigo] = t.nome;
        });
        setTiposByCodigo(map);
      })
      .catch(() => {
        if (!cancelled) setTiposByCodigo({});
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    catalogoClinicoApi.reacoesAdversas()
      .then((d) => {
        if (cancelled || !Array.isArray(d)) return;
        setReacoesAdversas(d);
      })
      .catch(() => {
        if (!cancelled) setReacoesAdversas([]);
      });
    return () => { cancelled = true; };
  }, []);

  const save = useCallback(async () => {
    if (!pacienteId || !roleUserId) {
      return { ok: false, error: new Error('pacienteId ou roleUserId ausente') };
    }
    setIsSaving(true);
    try {
      const body = mapStateToPutBody(stateRef.current, roleUserId);
      const response = await perfilClinicoApi.put(pacienteId, body);
      const mapped = response ? mapGetToState(response) : stateRef.current;
      setState(mapped);
      stateRef.current = mapped;
      setIsDirty(false);
      onDraftChange({ pacienteId, state: mapped, isDirty: false });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err };
    } finally {
      setIsSaving(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId, roleUserId]);

  const updateState = useCallback((updater) => {
    const prev = stateRef.current;
    const next = typeof updater === 'function' ? updater(prev) : updater;
    if (next === prev) return;
    stateRef.current = next;
    setState(next);
    setIsDirty(true);
    onDraftChange({ pacienteId, state: next, isDirty: true });
  }, [pacienteId, onDraftChange]);

  const addItem = useCallback((section, item) => {
    updateState((prev) => {
      const list = prev[section] ?? [];
      if (list.some((i) => i.id === item.id)) return prev;
      return {
        ...prev,
        [section]: [...list, item],
        removidos: {
          ...prev.removidos,
          [section]: (prev.removidos?.[section] ?? []).filter((id) => id !== item.id),
        },
      };
    });
  }, [updateState]);

  const removeItem = useCallback((section, itemId) => {
    updateState((prev) => {
      const jaRemovidos = prev.removidos?.[section] ?? [];
      return {
        ...prev,
        [section]: (prev[section] ?? []).filter((i) => i.id !== itemId),
        removidos: {
          ...prev.removidos,
          [section]: jaRemovidos.includes(itemId) ? jaRemovidos : [...jaRemovidos, itemId],
        },
      };
    });
  }, [updateState]);

  const updateObservacao = useCallback((section, itemId, observacao) => {
    updateState((prev) => ({
      ...prev,
      [section]: (prev[section] ?? []).map((i) =>
        i.id === itemId ? { ...i, observacao } : i
      ),
    }));
  }, [updateState]);

  const updateMedicamentoExtra = useCallback((itemId, fields) => {
    updateState((prev) => ({
      ...prev,
      medicamentosEmUso: (prev.medicamentosEmUso ?? []).map((i) =>
        i.id === itemId ? { ...i, ...fields } : i
      ),
    }));
  }, [updateState]);

  const updateReacaoAdversa = useCallback((itemId, reacaoAdversaId, reacaoNome) => {
    updateState((prev) => ({
      ...prev,
      alergiasPrincipioAtivo: (prev.alergiasPrincipioAtivo ?? []).map((i) => {
        if (i.id !== itemId) return i;
        const reacoes = reacaoAdversaId
          ? [{ reacaoAdversaId, reacaoNome: reacaoNome ?? null }]
          : [];
        return { ...i, reacaoAdversaId: reacaoAdversaId || null, reacaoNome: reacaoNome || null, reacoes };
      }),
    }));
  }, [updateState]);

  /** Substitui a lista N:N de reações de uma alergia PA (canônico). */
  const updateReacoesAdversas = useCallback((itemId, reacoes) => {
    const list = Array.isArray(reacoes) ? reacoes.filter((r) => r?.reacaoAdversaId != null) : [];
    updateState((prev) => ({
      ...prev,
      alergiasPrincipioAtivo: (prev.alergiasPrincipioAtivo ?? []).map((i) => {
        if (i.id !== itemId) return i;
        return {
          ...i,
          reacoes: list,
          reacaoAdversaId: list[0]?.reacaoAdversaId ?? null,
          reacaoNome: list[0]?.reacaoNome ?? null,
        };
      }),
    }));
  }, [updateState]);

  const buscarAlimentos = useCallback((q) =>
    catalogoClinicoApi.alimentos(q).then((d) => Array.isArray(d) ? d : []).catch(() => []),
  []);

  const buscarPrincipiosAtivos = useCallback((q) =>
    catalogoClinicoApi.principiosAtivos(q).then((d) => Array.isArray(d) ? d : []).catch(() => []),
  []);

  const buscarMedicamentos = useCallback((q) =>
    catalogoClinicoApi.medicamentos(q).then((d) => Array.isArray(d) ? d : []).catch(() => []),
  []);

  const buscarAntecedentes = useCallback((q) =>
    catalogoClinicoApi.antecedentesPessoais(q, sexoNorm).then((d) => Array.isArray(d) ? d : []).catch(() => []),
  [sexoNorm]);

  return {
    state,
    isLoading,
    isSaving,
    error,
    isDirty,
    load,
    save,
    addItem,
    removeItem,
    updateObservacao,
    updateMedicamentoExtra,
    updateReacaoAdversa,
    updateReacoesAdversas,
    buscarAlimentos,
    buscarPrincipiosAtivos,
    buscarMedicamentos,
    buscarAntecedentes,
    tiposByCodigo,
    reacoesAdversas,
  };
}
