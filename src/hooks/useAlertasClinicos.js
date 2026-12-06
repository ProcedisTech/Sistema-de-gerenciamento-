import { useEffect, useMemo, useState } from 'react';
import { perfilClinicoApi } from '../services/api';
import { useChaveDeAviso } from './useChaveDeAviso.js';
import { PREFIXO_AVISO } from '../services/avisos/tiposAviso.js';

export const EMPTY_RESUMO = Object.freeze({
  temVigente: false,
  vigenteEm: null,
  vigenteAssinada: false,
  alergiasAlimentares: [],
  alergiasPrincipioAtivo: [],
  medicamentosEmUso: [],
  condicoesSaude: [],
  declaracoesCriticas: [],
  declaracoesDemais: [],
  historicoFamiliar: [],
  historico: [],
  pendenteAssinaturaId: null,
});

function asList(value) {
  return Array.isArray(value) ? value : [];
}

function valorItem(item) {
  if (!item?.nome) return '';
  const parts = [item.nome];
  if (item.dose) parts.push(item.dose);
  if (item.frequencia) parts.push(item.frequencia);
  if (item.observacao) parts.push(item.observacao);
  return parts.join(' · ');
}

export function normalizeResumo(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_RESUMO };
  }
  return {
    temVigente: raw.temVigente === true,
    vigenteEm: raw.vigenteEm ?? null,
    vigenteAssinada: raw.vigenteAssinada === true,
    alergiasAlimentares: asList(raw.alergiasAlimentares),
    alergiasPrincipioAtivo: asList(raw.alergiasPrincipioAtivo),
    medicamentosEmUso: asList(raw.medicamentosEmUso),
    condicoesSaude: asList(raw.condicoesSaude),
    declaracoesCriticas: asList(raw.declaracoesCriticas),
    declaracoesDemais: asList(raw.declaracoesDemais),
    historicoFamiliar: asList(raw.historicoFamiliar),
    historico: asList(raw.historico),
    pendenteAssinaturaId: raw.pendenteAssinaturaId ?? null,
  };
}

function chipsPerfil(lista, secao, titulo, keyPrefix) {
  return lista
    .filter((chip) => chip?.nome)
    .map((chip) => ({
      key: `${keyPrefix}-${chip.id ?? chip.nome}`,
      titulo,
      valor: valorItem(chip),
      secao,
      origem: 'perfil',
      nome: chip.nome,
    }));
}

/**
 * Deriva os arrays legados da sidebar/modal a partir do resumo (já filtrado pelo vigente).
 * `criticosCount` = alergias PA com criticidade ALTA — mesmo critério do selo da faixa.
 */
export function mapResumoToLegacy(resumo) {
  const r = normalizeResumo(resumo);
  const alertasPerfil = [
    ...chipsPerfil(r.alergiasAlimentares, 'alergias', 'Alergia alimentar', 'perfil-alergia'),
    ...chipsPerfil(r.alergiasPrincipioAtivo, 'alergiasPrincipioAtivo', 'Alergia a princípio ativo', 'perfil-pa'),
    ...chipsPerfil(r.medicamentosEmUso, 'medicamentos', 'Medicamento em uso', 'perfil-med'),
    ...chipsPerfil(r.condicoesSaude, 'antecedentes', 'Antecedente', 'perfil-ant'),
  ];
  const alertasAnamnese = [
    ...r.declaracoesCriticas.map((texto, idx) => ({
      key: `fato-critica-${idx}`,
      titulo: texto,
      valor: texto,
      origem: 'anamnese',
      severidade: 'critica',
      familiar: false,
    })),
    ...r.declaracoesDemais.map((texto, idx) => ({
      key: `fato-alerta-${idx}`,
      titulo: texto,
      valor: texto,
      origem: 'anamnese',
      severidade: 'alerta',
      familiar: false,
    })),
    ...r.historicoFamiliar.map((texto, idx) => ({
      key: `fato-familiar-${idx}`,
      titulo: `Histórico familiar: ${texto}`,
      valor: `Histórico familiar: ${texto}`,
      origem: 'anamnese',
      severidade: 'alerta',
      familiar: true,
    })),
  ];
  const criticosCount = r.alergiasPrincipioAtivo.filter((item) => item?.criticidade === 'ALTA').length;
  return {
    resumo: r,
    alertasPerfil,
    alertasAnamnese,
    alertasAlergia: [],
    criticosCount,
    temAnamneseVigente: r.temVigente,
    vigenteEm: r.vigenteEm,
    vigenteAssinada: r.vigenteAssinada,
    totalCount: alertasPerfil.length + alertasAnamnese.length,
  };
}
const resumoClinicoCache = new Map();

export function clearResumoClinicoCache(pacienteId) {
  if (pacienteId) resumoClinicoCache.delete(String(pacienteId));
  else resumoClinicoCache.clear();
}

/**
 * Fonte única da faixa clínica: GET /resumo-clinico (só o declarado no vigente).
 * Utiliza cache SWR em memória para exibição instantânea (0ms) sem travar a interface.
 */
export function useAlertasClinicos(pacienteId, { refreshKey } = {}) {
  const cached = pacienteId ? resumoClinicoCache.get(String(pacienteId)) : null;
  // o estado guarda de quem e o resumo: trocar de paciente nao herda o do anterior
  const [estado, setEstado] = useState({ chave: String(pacienteId ?? ''), dto: cached ?? null });
  const [isLoading, setIsLoading] = useState(Boolean(pacienteId && !cached));
  useEffect(() => {
    const chave = pacienteId ? String(pacienteId) : '';
    const guardado = resumoClinicoCache.get(chave);
    const reaproveita = Boolean(guardado) && !refreshKey;
    // cache e fim de carga valem ja nesta passada, sem esperar a rede
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (reaproveita) setEstado({ chave, dto: guardado });
    setIsLoading(Boolean(chave) && !reaproveita);
    if (!chave) return undefined;

    let ativo = true;
    const buscar = async () => perfilClinicoApi.resumo(pacienteId);
    buscar()
      .then((dto) => {
        if (!ativo) return;
        resumoClinicoCache.set(chave, dto);
        setEstado({ chave, dto });
      })
      .catch(() => {
        if (ativo && !guardado) setEstado({ chave, dto: null });
      })
      .finally(() => {
        if (ativo) setIsLoading(false);
      });
    return () => {
      ativo = false;
    };
  }, [pacienteId, refreshKey]);

  // paciente respondeu ou assinou (aviso ao vivo): rebusca em silencio, sem piscar "carregando"
  const chaveAviso = useChaveDeAviso(PREFIXO_AVISO.ANAMNESE);
  useEffect(() => {
    if (!chaveAviso || !pacienteId) return undefined;
    let ativo = true;
    perfilClinicoApi
      .resumo(pacienteId)
      .then((dto) => {
        if (!ativo) return;
        resumoClinicoCache.set(String(pacienteId), dto);
        setEstado({ chave: String(pacienteId), dto });
      })
      .catch(() => {}); // falhou: fica o que ja esta na tela
    return () => {
      ativo = false;
    };
  }, [chaveAviso, pacienteId]);

  const resumoRaw = estado?.chave === (pacienteId ? String(pacienteId) : '') ? estado.dto : null;
  const mapped = useMemo(() => mapResumoToLegacy(resumoRaw), [resumoRaw]);

  return { ...mapped, isLoading };
}
