// A fila de termos vem pronta do backend (vínculo em tb_termo_procedimento);
// aqui o front apenas lê o DTO.
import { instanteMs } from './datasClinica.js';

export function isAssinaturaResolvida(assinatura) {
  if (!assinatura) return false;
  const { statusCodigo, vigente, expiradaEm } = assinatura;
  if (statusCodigo && statusCodigo !== 'ASSINADO') return false;
  if (typeof vigente === 'boolean') return vigente;
  if (!expiradaEm) return true;
  return instanteMs(expiradaEm) > Date.now();
}

/** IDs da fila obrigatória a partir do DTO GET /termos/resolucao. */
export function idsFilaExigida(resolucao) {
  if (!resolucao || !Array.isArray(resolucao.faltantes)) return [];
  return resolucao.faltantes
    .map((f) => (f && f.termoId != null ? String(f.termoId) : ''))
    .filter(Boolean);
}

export function primeiroFaltante(resolucao) {
  const ids = idsFilaExigida(resolucao);
  return ids[0] || null;
}

export function temFaltantes(resolucao) {
  return idsFilaExigida(resolucao).length > 0;
}

/** Bloqueio de execução: independente de o modal estar aberto. */
export function procedimentoBloqueadoPorTermos(resolucao) {
  return temFaltantes(resolucao);
}

function catalogoIdDoItemSessao(item) {
  const a = item?.catalogoProcedimentoSaudeId != null ? String(item.catalogoProcedimentoSaudeId).trim() : '';
  const b = item?.nomeProcedimentoCatalogoId != null ? String(item.nomeProcedimentoCatalogoId).trim() : '';
  return a || b || '';
}

/**
 * PF desta sessão só conta para o catálogo gravado na mesma linha.
 * Sem catálogo na linha ou sem id → null (gate permanece).
 */
export function pfIdNestaSessaoParaCatalogo(catalogoId, procedimentosSessao) {
  const cat = catalogoId != null ? String(catalogoId).trim() : '';
  if (!cat || !Array.isArray(procedimentosSessao)) return null;
  for (const item of procedimentosSessao) {
    if (!item) continue;
    const itemCat = catalogoIdDoItemSessao(item);
    if (!itemCat || itemCat !== cat) continue;
    const pid = item.id != null ? String(item.id).trim() : '';
    // Um ID igual ao catalogoId não é um Procedimento Feito (PF) persistido
    if (pid && pid !== cat) return pid;
  }
  return null;
}

/**
 * planejamentoItemId de cada catálogo da sessão, alinhado por posição com catalogoIds ('' = avulso);
 * [] quando nenhum vem de plano.
 */
export function planejamentoItemIdsDaSessao(catalogoIds, procedimentosSessao) {
  const itens = Array.isArray(procedimentosSessao) ? procedimentosSessao : [];
  // Os campos além dos de catalogoIdDoItemSessao são os que o gate de termos do AppRefactored também aceita.
  const catalogoDe = (item) =>
    catalogoIdDoItemSessao(item) || String(item.catalogoProcedimentoId || item.catalogoId || item.id || '').trim();
  const ids = (Array.isArray(catalogoIds) ? catalogoIds : []).map((catalogoId) => {
    const cat = String(catalogoId ?? '').trim();
    const doPlano = cat && itens.find((i) => i && !i.isAvulso && i.planejamentoItemId && catalogoDe(i) === cat);
    return doPlano ? String(doPlano.planejamentoItemId) : '';
  });
  return ids.some(Boolean) ? ids : [];
}

/**
 * F3: faltantes de UM item. Parte dos faltantes da resolução do catálogo do item (piso do servidor) e tira os
 * termos que já constam em `termosDaConsulta` com statusAssinatura ASSINADO (releitura da consulta). Sem a
 * resolução (rede falhou) -> [] (não bloqueia). Sem termos da consulta (`[]`, p.ex. sem HUB_TERMOS_VER) a resolução
 * do servidor vale como está.
 */
export function faltantesDoItem(resolucaoDoCatalogo, termosDaConsulta) {
  if (!resolucaoDoCatalogo || !Array.isArray(resolucaoDoCatalogo.faltantes)) return [];
  const assinados = new Set(
    (Array.isArray(termosDaConsulta) ? termosDaConsulta : [])
      .filter((t) => t && t.termoId != null && String(t.statusAssinatura || '').toUpperCase() === 'ASSINADO')
      .map((t) => String(t.termoId)),
  );
  if (assinados.size === 0) return resolucaoDoCatalogo.faltantes.slice();
  return resolucaoDoCatalogo.faltantes.filter((f) => !(f && f.termoId != null && assinados.has(String(f.termoId))));
}

/** Faltantes só bloqueiam se ainda não existe PF deste catálogo na sessão. */
export function bloqueioExecucaoTermos({ resolucao, pfIdNestaSessao } = {}) {
  const pf = pfIdNestaSessao != null ? String(pfIdNestaSessao).trim() : '';
  if (pf) return false;
  return temFaltantes(resolucao);
}

/** Grava PF + catálogo do POST na mesma linha; nunca usa índice de lote de IDs. */
export function sessaoComPfDoCatalogo(procedimentosSessao, catalogoId, pfId, activeIndex = 0) {
  const cat = catalogoId != null ? String(catalogoId).trim() : '';
  const id = pfId != null ? String(pfId).trim() : '';
  const prev = Array.isArray(procedimentosSessao) ? procedimentosSessao.slice() : [];
  if (!cat || !id) return prev;
  const patch = {
    id,
    nomeProcedimentoCatalogoId: cat,
    catalogoProcedimentoSaudeId: cat,
  };
  const idx = prev.findIndex((item) => catalogoIdDoItemSessao(item) === cat);
  if (idx >= 0) {
    prev[idx] = { ...prev[idx], ...patch };
    return prev;
  }
  const ai = Number.isInteger(activeIndex) && activeIndex >= 0 ? activeIndex : 0;
  const active = prev[ai] || {};
  const activeCat = catalogoIdDoItemSessao(active);
  if (!activeCat || activeCat === cat) {
    while (prev.length <= ai) prev.push({});
    prev[ai] = { ...prev[ai], ...patch };
    return prev;
  }
  prev.push(patch);
  return prev;
}

/**
 * Encerrar administrativo (modal do hub/footer) pode sair mesmo com termo pendente.
 * Finalizar o ato clínico (orientações / jornada) continua abortando.
 */
export function abortarEncerrarPorTermos({
  bloqueadoPorTermos,
  isApenasSair = false,
  pularGateTermos = false,
} = {}) {
  return Boolean(bloqueadoPorTermos) && !isApenasSair && !pularGateTermos;
}

export function titulosFaltantes(resolucao) {
  if (!resolucao || !Array.isArray(resolucao.faltantes)) return [];
  return resolucao.faltantes
    .map((f) => (f && f.titulo != null ? String(f.titulo).trim() : ''))
    .filter(Boolean);
}

/**
 * Detalha os termos faltantes com seus títulos e a lista de procedimentos que os exigem.
 */
export function detalharTermosFaltantes(resolucao) {
  if (!resolucao || !Array.isArray(resolucao.faltantes) || resolucao.faltantes.length === 0) {
    return [];
  }
  const exigidos = Array.isArray(resolucao.termosExigidos) ? resolucao.termosExigidos : [];
  return resolucao.faltantes.map((f) => {
    const termoId = f && f.termoId != null ? String(f.termoId) : '';
    const titulo = f && f.titulo != null ? String(f.titulo).trim() : 'Termo';
    const exigido = exigidos.find((e) => String(e.termoId) === termoId);
    const procedimentos = Array.isArray(exigido?.catalogos)
      ? exigido.catalogos.map((c) => (c && c.nome ? String(c.nome).trim() : '')).filter(Boolean)
      : [];
    return {
      termoId,
      titulo,
      procedimentos,
    };
  });
}

/** Créditos vigentes do catálogo, aguardando o PF consumir. */
export function consentimentosAguardandoExecucao(resolucao) {
  if (!resolucao || !Array.isArray(resolucao.termosExigidos)) {
    return [];
  }
  return resolucao.termosExigidos
    .filter((e) => e && e.vigente && e.assinaturaId)
    .map((e) => {
      const item = {
        termoId: e.termoId != null ? String(e.termoId) : '',
        titulo: e.titulo != null ? String(e.titulo).trim() : 'Termo',
        assinadoEm: e.assinadoEm || null,
      };
      if (Array.isArray(e.catalogos)) {
        item.procedimentos = e.catalogos.map((c) => (c && c.nome ? String(c.nome).trim() : '')).filter(Boolean);
      }
      return item;
    })
    .filter((e) => e.termoId);
}

export function parseTermosBloqueioError(err) {
  if (!err || err.status !== 409) return null;
  const body = err.body && typeof err.body === 'object' ? err.body : {};
  if (body.error !== 'TERMOS_OBRIGATORIOS_PENDENTES' && body.code !== 'TERMOS_OBRIGATORIOS_PENDENTES') {
    return null;
  }
  return {
    nomeProcedimento: body.nomeProcedimento || '',
    faltantes: Array.isArray(body.termosFaltantes) ? body.termosFaltantes : [],
    message: body.message || '',
  };
}

export function catalogoIdsDoAtendimento({
  nomeProcedimentoCatalogoId,
  procedimentosSessao,
  catalogoOrigemId,
} = {}) {
  const ids = [];
  const seen = new Set();
  const add = (raw) => {
    const s = raw != null ? String(raw).trim() : '';
    if (!s || seen.has(s)) return;
    seen.add(s);
    ids.push(s);
  };
  add(nomeProcedimentoCatalogoId);
  add(catalogoOrigemId);
  if (Array.isArray(procedimentosSessao)) {
    for (const p of procedimentosSessao) {
      add(p?.nomeProcedimentoCatalogoId || p?.catalogoProcedimentoSaudeId || p?.catalogoId);
    }
  }
  return ids;
}

/**
 * Procedimentos do catálogo que não possuem termo de consentimento vinculado
 * na clínica (dispensados de termo). Extraído do campo procedimentosSemVinculo do DTO.
 */
export function procedimentosSemTermoExigido(resolucao) {
  if (!resolucao) return [];
  const list = resolucao.procedimentosSemVinculo || resolucao.semVinculo || [];
  return Array.isArray(list) ? list : [];
}

/**
 * Retorna o status do termo de consentimento para um procedimento específico
 * a partir do TermoResolucaoDTO: 'pendente' | 'assinado' | 'dispensado' | 'desconhecido'
 */
export function statusTermoPorProcedimento(catalogoId, resolucao) {
  if (!resolucao) return { status: 'desconhecido', rotulo: 'Em verificação' };
  const cid = catalogoId != null ? String(catalogoId).trim() : '';
  if (!cid) return { status: 'desconhecido', rotulo: 'Não identificado' };

  // 1. Procedimento sem vínculo (dispensado explicitamente pelo backend)
  const semVinculo = procedimentosSemTermoExigido(resolucao);
  if (semVinculo.some((p) => String(p.catalogoId || p.id) === cid)) {
    return { status: 'dispensado', rotulo: 'Não requer termo de consentimento (Dispensado)' };
  }

  // 2. Verificar se termo exigido está pendente (em faltantes)
  const exigidos = Array.isArray(resolucao.termosExigidos) ? resolucao.termosExigidos : [];
  const faltantes = Array.isArray(resolucao.faltantes) ? resolucao.faltantes : [];
  const faltantesIds = new Set(faltantes.map((f) => String(f.termoId)));

  for (const ex of exigidos) {
    const pertenca = Array.isArray(ex.catalogos) && ex.catalogos.some((c) => String(c.catalogoId || c.id) === cid);
    if (pertenca) {
      if (faltantesIds.has(String(ex.termoId))) {
        return { status: 'pendente', rotulo: `Pendente (${ex.titulo || 'Termo'})`, titulo: ex.titulo };
      }
      if (ex.vigente) {
        return { status: 'assinado', rotulo: `Termo assinado (${ex.titulo || 'Termo'})`, titulo: ex.titulo };
      }
    }
  }

  return { status: 'dispensado', rotulo: 'Não requer termo de consentimento (Dispensado)' };
}

