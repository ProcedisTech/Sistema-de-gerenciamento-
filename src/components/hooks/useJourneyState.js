import { useState, useCallback, useEffect, useMemo } from 'react';
import { corParaProcedimento } from '../../constants/mapeamentoPaletaCores.js';
import { ehLinhaConsultaSemCatalogo } from '../consulta/consultaServidor.js';

/** Formato antigo do horário de início no sessionStorage (com o CPF do paciente na chave): só para remover. */
const PREFIXO_HORARIO_ANTIGO = 'procedis_start_time_';
const EVALUATION_PHOTO_MAX = 30;

/** Remove as chaves antigas do horário de início (o CPF não fica no storage). */
function removerHorariosAntigos() {
  try {
    const antigas = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(PREFIXO_HORARIO_ANTIGO)) antigas.push(k);
    }
    antigas.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}
const caixa = () => ({});
const lista = () => [];
const texto = (s = '') => `${s}`;
const nada = () => null;

export function useJourneyState() {
  const [currentStep, setCurrentStep] = useState(0 + 1);
  const [isFinishing, setIsFinishing] = useState(!1);
  const [journeyId, setJourneyId] = useState(nada());
  const [agendaId, setAgendaId] = useState(nada());
  const [step2Errors, setStep2Errors] = useState(caixa());
  const [step4Errors, setStep4Errors] = useState(caixa());
  const [step5Errors, setStep5Errors] = useState(caixa());
  const [activeProcedureIndex, setActiveProcedureIndex] = useState(0 + 0);
  const [queixa, setQueixa] = useState(texto());
  const [expectativas, setExpectativas] = useState(texto());
  const [step2AnamneseDraft, setStep2AnamneseDraft] = useState(() => ({
    pacienteId: nada(),
    fichaDropdownNovo: texto(),
  }));
  const [step2PerfilClinicoDraft, setStep2PerfilClinicoDraft] = useState(nada());
  const [respostasAnamnese, setRespostasAnamnese] = useState(caixa());
  const [journeyPlanejamentoCtx, setJourneyPlanejamentoCtx] = useState(nada());
  const [procedimentosAvaliados, setProcedimentosAvaliados] = useState(lista());
  const [destinoAvaliacao, setDestinoAvaliacao] = useState(nada());
  const [observacoesAvaliacao, setObservacoesAvaliacao] = useState(texto());
  const [imageSrc, setImageSrc] = useState(nada());
  const [activeTool, setActiveTool] = useState(texto('draw'));
  const [activeColor, setActiveColor] = useState(`#${'ef4444'}`);
  const [strokeWidth] = useState(2 + 1);
  const [pointSize, setPointSize] = useState(10 + 2);
  const [showPointNumbers, setShowPointNumbers] = useState(!0);
  const [eraserSize, setEraserSize] = useState(10 + 10);
  const [cursorPos, setCursorPos] = useState(nada());
  const [isHoveringCanvas, setIsHoveringCanvas] = useState(!1);
  const [paths, setPaths] = useState(lista());
  const [isDrawing, setIsDrawing] = useState(!1);
  const [procedimentosSessao, setProcedimentosSessao] = useState(lista());
  const [observacoesExecucao, setObsExecucao] = useState(texto());
  const setObservacoesExecucao = useCallback((value) => {
    const aplicar = (base) => (typeof value === 'function' ? value(base) : (value ?? ''));
    setObsExecucao((prevTxt) => aplicar(prevTxt));
    setProcedimentosSessao((linhas) => {
      const atual = linhas[activeProcedureIndex];
      if (!atual) return linhas;
      const escrito = aplicar(atual.observacoesExecucao ?? '');
      if (escrito === atual.observacoesExecucao) return linhas;
      const copia = linhas.slice();
      copia[activeProcedureIndex] = { ...atual, observacoesExecucao: escrito };
      return copia;
    });
  }, [activeProcedureIndex /* sessao */]);
  const [tipoAtendimento, setTipoAtendimento] = useState(texto('consulta'));
  const [procedimentoFeitoOrigemId, setProcedimentoFeitoOrigemId] = useState(nada());
  const [attendanceStartTimeState, setAttendanceStartTimeState] = useState(nada());
  const [retornoAvaliacao, setRetornoAvaliacao] = useState({ satisfacao: null, simetria: '', dor: null });
  const [houveRetoque, setHouveRetoque] = useState(!1);
  const [termoLido, setTermoLido] = useState(!1);
  const [termoAssinado, setTermoAssinado] = useState(!1);
  const [termoAssinaturaDataUrl, setTermoAssinaturaDataUrl] = useState(texto());
  const [profissionalAssinaturaDataUrl, setProfissionalAssinaturaDataUrl] = useState(texto());
  const [termoSelecionadoId, setTermoSelecionadoId] = useState(nada());
  const [termosAssinados, setTermosAssinados] = useState(lista());
  const [termosPendentesIds, setTermosPendentesIds] = useState(lista());
  const [evaluationCapturedPhotos, setEvaluationCapturedPhotos] = useState(lista());
  const [evaluationSelectedPhotoIndex, setEvaluationSelectedPhotoIndex] = useState(0 + 0);
  const [evaluationAnnotatedPhotoUrl, setEvaluationAnnotatedPhotoUrl] = useState(texto());
  const [anamnesePhotoUrl, setAnamnesePhotoUrl] = useState(texto());
  const [anamnesePhotoBlob, setAnamnesePhotoBlob] = useState(nada());
  const [anamnesePhotoMeta, setAnamnesePhotoMeta] = useState(nada());
  useEffect(() => {
    removerHorariosAntigos();
  }, []);

  const setAttendanceStartTime = useCallback((timeIso) => {
    setAttendanceStartTimeState(timeIso || null);
  }, []);

  const getAttendanceStartTime = useCallback(
    (iniciadoEmDoServidor) => attendanceStartTimeState || iniciadoEmDoServidor || null,
    [attendanceStartTimeState],
  );

  const isAgendaRetorno = tipoAtendimento === 'retorno';

  const updateProcedureByIndex = useCallback((indice, patch) => {
    setProcedimentosSessao((linhas) => {
      const copia = linhas.slice();
      const atual = copia[indice] || {};
      const aplicado = typeof patch === 'function' ? patch(atual) : patch;
      copia[indice] = { ...atual, ...aplicado };
      return copia;
    });
  }, []);
  const updateActiveProcedure = useCallback((patch) => {
    setProcedimentosSessao((linhas) => {
      const copia = linhas.slice();
      const atual = copia[activeProcedureIndex] || {};
      const aplicado = typeof patch === 'function' ? patch(atual) : patch;
      if (linhas.length === 0) {
        const temValor = aplicado && Object.values(aplicado).some((v) => v != null && String(v).trim() !== '');
        if (!temValor) return linhas;
      }
      copia[activeProcedureIndex] = { ...atual, ...aplicado };
      return copia;
    });
  }, [activeProcedureIndex /* sessao */]);
  const setNomeProcedimento = useCallback((value, opcoes = {}) => {
    setProcedimentosSessao((linhas) => {
      if (linhas.length === 0) {
        const vazio = typeof value === 'function' ? value('') : value;
        if (String(vazio ?? '').trim() === '') return linhas;
      }
      const copia = linhas.slice();
      const atual = copia[activeProcedureIndex] || {};
      const proximo = typeof value === 'function' ? value(atual.nomeProcedimento || '') : value;
      const proximoLimpo = String(proximo ?? '').trim();
      const naTela = String(atual.nomeProcedimento || atual.procedimentoNome || '').trim();
      const trocouONome = !opcoes?.manterMarca && proximoLimpo !== '' && proximoLimpo !== naTela;
      copia[activeProcedureIndex] = {
        ...atual,
        nomeProcedimento: proximo,
        ...(trocouONome ? { nomeSoDeTela: false } : {}),
      };
      return copia;
    });
  }, [activeProcedureIndex /* sessao */]);

  const setNomeProcedimentoCatalogoId = useCallback((catalogoId) => {
    setProcedimentosSessao((linhas) => {
      const copia = linhas.slice();
      const atual = copia[activeProcedureIndex] || {};
      const cid = catalogoId != null && String(catalogoId).trim() !== '' ? String(catalogoId).trim() : null;
      copia[activeProcedureIndex] = { ...atual, nomeProcedimentoCatalogoId: cid };
      return copia;
    });
  }, [activeProcedureIndex /* sessao */]);

  const setProcedimentoDoCatalogo = useCallback((nome, catalogoId) => {
    setProcedimentosSessao((prev) => {
      const nextNome = nome != null ? String(nome) : '';
      const nextTrim = nextNome.trim();
      const cid = catalogoId != null && String(catalogoId).trim() !== '' ? String(catalogoId).trim() : null;
      if (prev.length === 0 && nextTrim === '' && cid == null) {
        return prev;
      }
      const nextArr = [...prev];
      const existingIdx = cid
        ? nextArr.findIndex((p) => {
            if (!p || ehLinhaConsultaSemCatalogo(p)) return false;
            const pCid = p.catalogoProcedimentoSaudeId || p.catalogoId || p.nomeProcedimentoCatalogoId;
            return pCid != null && String(pCid).trim() === cid;
          })
        : -1;

      let targetIdx = existingIdx >= 0 ? existingIdx : activeProcedureIndex;
      if (existingIdx < 0 && nextArr[targetIdx] && ehLinhaConsultaSemCatalogo(nextArr[targetIdx])) {
        const nonConsultaIdx = nextArr.findIndex((p) => p && !ehLinhaConsultaSemCatalogo(p));
        if (nonConsultaIdx >= 0) {
          targetIdx = nonConsultaIdx;
        } else if (cid != null) {
          targetIdx = nextArr.length;
        } else if (nextTrim === '') {
          return prev;
        }
      }

      const cur = nextArr[targetIdx] || {};
      const naTela = String(cur.nomeProcedimento || cur.procedimentoNome || '').trim();
      const trocou = cid != null || (nextTrim !== '' && nextTrim !== naTela);
      nextArr[targetIdx] = {
        ...cur,
        nomeProcedimento: nextNome,
        nomeProcedimentoCatalogoId: cid,
        catalogoProcedimentoSaudeId: cid,
        catalogoId: cid,
        corHex: cur.corHex || (cid ? corParaProcedimento(cid) : undefined),
        ...(trocou ? { nomeSoDeTela: false } : {}),
      };
      return nextArr;
    });
  }, [activeProcedureIndex]);

  const salvarRespostaAnamnese = useCallback((perguntaId, valor) => {
    if (perguntaId == null || perguntaId === '') return;
    setRespostasAnamnese((prev) => ({
      ...prev,
      [String(perguntaId)]: valor,
    }));
  }, []);

  const procedimentoAtivo = procedimentosSessao[activeProcedureIndex] || {};
  const nomeProcedimento = procedimentoAtivo.nomeProcedimento || '';
  const nomeProcedimentoCatalogoId = procedimentoAtivo.nomeProcedimentoCatalogoId ?? null;

  return useMemo(() => ({
    currentStep: currentStep,
    setCurrentStep: setCurrentStep,
    isFinishing: isFinishing,
    setIsFinishing: setIsFinishing,
    journeyId: journeyId,
    setJourneyId: setJourneyId,
    agendaId: agendaId,
    setAgendaId: setAgendaId,
    step2Errors: step2Errors,
    setStep2Errors: setStep2Errors,
    step4Errors: step4Errors,
    setStep4Errors: setStep4Errors,
    step5Errors: step5Errors,
    setStep5Errors: setStep5Errors,
    activeProcedureIndex: activeProcedureIndex,
    setActiveProcedureIndex: setActiveProcedureIndex,
    queixa: queixa,
    setQueixa: setQueixa,
    expectativas: expectativas,
    setExpectativas: setExpectativas,
    step2AnamneseDraft: step2AnamneseDraft,
    setStep2AnamneseDraft: setStep2AnamneseDraft,
    step2PerfilClinicoDraft: step2PerfilClinicoDraft,
    setStep2PerfilClinicoDraft: setStep2PerfilClinicoDraft,
    respostasAnamnese: respostasAnamnese,
    setRespostasAnamnese: setRespostasAnamnese,
    salvarRespostaAnamnese: salvarRespostaAnamnese,
    journeyPlanejamentoCtx: journeyPlanejamentoCtx,
    setJourneyPlanejamentoCtx: setJourneyPlanejamentoCtx,
    procedimentosAvaliados: procedimentosAvaliados,
    setProcedimentosAvaliados: setProcedimentosAvaliados,
    destinoAvaliacao: destinoAvaliacao,
    setDestinoAvaliacao: setDestinoAvaliacao,
    observacoesAvaliacao: observacoesAvaliacao,
    setObservacoesAvaliacao: setObservacoesAvaliacao,
    observacoes: observacoesAvaliacao,
    setObservacoes: setObservacoesAvaliacao,
    imageSrc: imageSrc,
    setImageSrc: setImageSrc,
    activeTool: activeTool,
    setActiveTool: setActiveTool,
    activeColor: activeColor,
    setActiveColor: setActiveColor,
    strokeWidth: strokeWidth,
    pointSize: pointSize,
    setPointSize: setPointSize,
    showPointNumbers: showPointNumbers,
    setShowPointNumbers: setShowPointNumbers,
    eraserSize: eraserSize,
    setEraserSize: setEraserSize,
    cursorPos: cursorPos,
    setCursorPos: setCursorPos,
    isHoveringCanvas: isHoveringCanvas,
    setIsHoveringCanvas: setIsHoveringCanvas,
    paths: paths,
    setPaths: setPaths,
    isDrawing: isDrawing,
    setIsDrawing: setIsDrawing,
    procedimentosSessao: procedimentosSessao,
    setProcedimentosSessao: setProcedimentosSessao,
    updateActiveProcedure: updateActiveProcedure,
    updateProcedureByIndex: updateProcedureByIndex,
    observacoesExecucao: observacoesExecucao,
    setObservacoesExecucao: setObservacoesExecucao,
    nomeProcedimento: nomeProcedimento,
    setNomeProcedimento: setNomeProcedimento,
    nomeProcedimentoCatalogoId: nomeProcedimentoCatalogoId,
    setNomeProcedimentoCatalogoId: setNomeProcedimentoCatalogoId,
    setProcedimentoDoCatalogo: setProcedimentoDoCatalogo,
    tipoAtendimento: tipoAtendimento,
    setTipoAtendimento: setTipoAtendimento,
    procedimentoFeitoOrigemId: procedimentoFeitoOrigemId,
    setProcedimentoFeitoOrigemId: setProcedimentoFeitoOrigemId,
    attendanceStartTime: attendanceStartTimeState,
    setAttendanceStartTime: setAttendanceStartTime,
    getAttendanceStartTime: getAttendanceStartTime,
    isAgendaRetorno: isAgendaRetorno,
    retornoAvaliacao: retornoAvaliacao,
    setRetornoAvaliacao: setRetornoAvaliacao,
    houveRetoque: houveRetoque,
    setHouveRetoque: setHouveRetoque,
    termoLido: termoLido,
    setTermoLido: setTermoLido,
    termoAssinado: termoAssinado,
    setTermoAssinado: setTermoAssinado,
    termoAssinaturaDataUrl: termoAssinaturaDataUrl,
    setTermoAssinaturaDataUrl: setTermoAssinaturaDataUrl,
    profissionalAssinaturaDataUrl: profissionalAssinaturaDataUrl,
    setProfissionalAssinaturaDataUrl: setProfissionalAssinaturaDataUrl,
    termoSelecionadoId: termoSelecionadoId,
    setTermoSelecionadoId: setTermoSelecionadoId,
    termosAssinados: termosAssinados,
    setTermosAssinados: setTermosAssinados,
    termosPendentesIds: termosPendentesIds,
    setTermosPendentesIds: setTermosPendentesIds,
    EVALUATION_PHOTO_MAX: EVALUATION_PHOTO_MAX,
    evaluationCapturedPhotos: evaluationCapturedPhotos,
    setEvaluationCapturedPhotos: setEvaluationCapturedPhotos,
    evaluationSelectedPhotoIndex: evaluationSelectedPhotoIndex,
    setEvaluationSelectedPhotoIndex: setEvaluationSelectedPhotoIndex,
    evaluationAnnotatedPhotoUrl: evaluationAnnotatedPhotoUrl,
    setEvaluationAnnotatedPhotoUrl: setEvaluationAnnotatedPhotoUrl,
    anamnesePhotoUrl: anamnesePhotoUrl,
    setAnamnesePhotoUrl: setAnamnesePhotoUrl,
    anamnesePhotoBlob: anamnesePhotoBlob,
    setAnamnesePhotoBlob: setAnamnesePhotoBlob,
    anamnesePhotoMeta: anamnesePhotoMeta,
    setAnamnesePhotoMeta: setAnamnesePhotoMeta,
  }), [
    currentStep, isFinishing, journeyId, agendaId,
    step2Errors, step4Errors, step5Errors, activeProcedureIndex,
    queixa, expectativas, step2AnamneseDraft, step2PerfilClinicoDraft,
    respostasAnamnese, salvarRespostaAnamnese, journeyPlanejamentoCtx,
    procedimentosAvaliados, destinoAvaliacao, observacoesAvaliacao, imageSrc,
    activeTool, activeColor, strokeWidth, pointSize, showPointNumbers,
    eraserSize, cursorPos, isHoveringCanvas, paths, isDrawing,
    procedimentosSessao, updateActiveProcedure, updateProcedureByIndex,
    observacoesExecucao, setObservacoesExecucao, nomeProcedimento, setNomeProcedimento,
    nomeProcedimentoCatalogoId, setNomeProcedimentoCatalogoId, setProcedimentoDoCatalogo,
    tipoAtendimento, procedimentoFeitoOrigemId, attendanceStartTimeState,
    setAttendanceStartTime, getAttendanceStartTime, isAgendaRetorno,
    retornoAvaliacao, houveRetoque, termoLido, termoAssinado,
    termoAssinaturaDataUrl, profissionalAssinaturaDataUrl, termoSelecionadoId,
    termosAssinados, termosPendentesIds, evaluationCapturedPhotos,
    evaluationSelectedPhotoIndex, evaluationAnnotatedPhotoUrl, anamnesePhotoUrl,
    anamnesePhotoBlob, anamnesePhotoMeta,
  ]);
}
