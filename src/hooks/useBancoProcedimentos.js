import { useCallback, useEffect, useReducer } from 'react';
import { useOrg } from '../contexts/OrgContext.jsx';
import { useToast } from '../contexts/useToast.js';
import {
  catalogoApi,
  clinicaProcedimentoApi,
  getApiErrorToastMessage,
} from '../services/api.js';

const VAZIO = { loading: true, error: '', catalogo: [], vinculos: [] };
const RESERVA_CARGA = 'Erro ao carregar dados do banco de procedimentos.';
const RESERVA_VINCULO = 'Erro ao vincular procedimento.';
const RESERVA_REMOCAO = 'Erro ao remover procedimento.';

function reduzir(estado, acao) {
  if (acao.tipo === 'carregar') {
    return {
      loading: false,
      error: acao.erro,
      catalogo: acao.catalogo,
      vinculos: acao.vinculos,
    };
  }
  if (acao.tipo === 'otimista' || acao.tipo === 'confirmar' || acao.tipo === 'reverter') {
    return { ...estado, vinculos: acao.vinculos };
  }
  return estado;
}
function lerCatalogo(p) {
  return {
    id: p.id,
    nome: p.nomeProcedimento || p.nome,
    tipoCodigo: p.tipoCodigo,
    tipoNome: p.tipoNome,
    descricao: p.descricao,
  };
}

function lerVinculo(v) {
  const aninhado = v.procedimento || {};
  return {
    id: v.id,
    catalogoProcedimentoId: aninhado.id,
    nome: aninhado.nomeProcedimento || aninhado.nome,
    tipoCodigo: aninhado.tipoCodigo,
    tipoNome: v.procedimento?.tipoNome,
    descricao: aninhado.descricao,
  };
}

function provisoria(proc) {
  return {
    id: `prov-${proc.id}`,
    catalogoProcedimentoId: proc.id,
    nome: proc.nome,
    tipoCodigo: proc.tipoCodigo,
    tipoNome: proc.tipoNome,
    descricao: proc.descricao,
    provisorio: true,
  };
}

function confirmarVinculo(res, proc) {
  const aninhado = res?.procedimento || {};
  return {
    id: res?.id,
    catalogoProcedimentoId: aninhado.id || proc.id,
    nome: aninhado.nomeProcedimento || aninhado.nome || proc.nome,
    tipoCodigo: aninhado.tipoCodigo || proc.tipoCodigo,
    // res sem corpo estoura aqui de proposito: cai no catch de vincular e reverte
    tipoNome: res.procedimento?.tipoNome,
    descricao: aninhado.descricao ?? proc.descricao,
  };
}

export function useBancoProcedimentos() {
  const { orgId } = useOrg();
  const { success, error: toastError } = useToast();
  const [estado, despachar] = useReducer(reduzir, VAZIO);

  const carregar = useCallback(async () => {
    if (!orgId) return;
    try {
      const [brutoCatalogo, brutoVinculos] = await Promise.all([
        catalogoApi.listar(),
        clinicaProcedimentoApi.listar(),
      ]);
      despachar({
        tipo: 'carregar',
        erro: '',
        catalogo: brutoCatalogo.map(lerCatalogo),
        vinculos: (brutoVinculos || []).map(lerVinculo),
      });
    } catch (falha) {
      despachar({
        tipo: 'carregar',
        erro: getApiErrorToastMessage(falha, RESERVA_CARGA),
        catalogo: [],
        vinculos: [],
      });
    }
  }, [orgId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const vincular = useCallback(async (idDoCatalogo) => {
    const proc = estado.catalogo.find((item) => item.id === idDoCatalogo);
    if (!proc) return;
    const anterior = estado.vinculos;
    const comProvisorio = [...anterior, provisoria(proc)];
    despachar({ tipo: 'otimista', vinculos: comProvisorio });
    try {
      const resposta = await clinicaProcedimentoApi.vincular(idDoCatalogo);
      const real = confirmarVinculo(resposta, proc);
      despachar({
        tipo: 'confirmar',
        vinculos: comProvisorio.filter((item) => !item.provisorio).concat(real),
      });
      success('Procedimento vinculado com sucesso.');
    } catch (falha) {
      despachar({ tipo: 'reverter', vinculos: anterior });
      toastError(getApiErrorToastMessage(falha, RESERVA_VINCULO));
    }
  }, [estado.catalogo, estado.vinculos, success, toastError]);

  const desvincular = useCallback(async (idDoVinculo) => {
    const anterior = estado.vinculos;
    despachar({
      tipo: 'otimista',
      vinculos: anterior.filter((item) => item.id !== idDoVinculo),
    });
    try {
      await clinicaProcedimentoApi.desvincular(idDoVinculo);
      success('Procedimento removido com sucesso.');
    } catch (falha) {
      despachar({ tipo: 'reverter', vinculos: anterior });
      toastError(getApiErrorToastMessage(falha, RESERVA_REMOCAO));
    }
  }, [estado.vinculos, success, toastError]);

  return {
    loading: estado.loading,
    error: estado.error,
    catalogo: estado.catalogo,
    vinculos: estado.vinculos,
    vincular,
    desvincular,
    refetch: carregar,
  };
}
