import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useJourneyState } from './useJourneyState.js';

const CHAVES = [
  'currentStep', 'setCurrentStep', 'isFinishing', 'setIsFinishing', 'journeyId', 'setJourneyId',
  'agendaId', 'setAgendaId', 'step2Errors', 'setStep2Errors', 'step4Errors', 'setStep4Errors',
  'step5Errors', 'setStep5Errors', 'activeProcedureIndex', 'setActiveProcedureIndex', 'queixa',
  'setQueixa', 'expectativas', 'setExpectativas', 'step2AnamneseDraft', 'setStep2AnamneseDraft',
  'step2PerfilClinicoDraft', 'setStep2PerfilClinicoDraft', 'respostasAnamnese', 'setRespostasAnamnese',
  'salvarRespostaAnamnese', 'journeyPlanejamentoCtx', 'setJourneyPlanejamentoCtx',
  'procedimentosAvaliados', 'setProcedimentosAvaliados', 'destinoAvaliacao', 'setDestinoAvaliacao',
  'observacoesAvaliacao', 'setObservacoesAvaliacao', 'observacoes', 'setObservacoes', 'imageSrc',
  'setImageSrc', 'activeTool', 'setActiveTool', 'activeColor', 'setActiveColor', 'strokeWidth',
  'pointSize', 'setPointSize', 'showPointNumbers', 'setShowPointNumbers', 'eraserSize', 'setEraserSize',
  'cursorPos', 'setCursorPos', 'isHoveringCanvas', 'setIsHoveringCanvas', 'paths', 'setPaths',
  'isDrawing', 'setIsDrawing', 'procedimentosSessao', 'setProcedimentosSessao', 'updateActiveProcedure',
  'updateProcedureByIndex', 'observacoesExecucao', 'setObservacoesExecucao', 'nomeProcedimento',
  'setNomeProcedimento', 'nomeProcedimentoCatalogoId', 'setNomeProcedimentoCatalogoId',
  'setProcedimentoDoCatalogo', 'tipoAtendimento', 'setTipoAtendimento', 'procedimentoFeitoOrigemId',
  'setProcedimentoFeitoOrigemId', 'attendanceStartTime', 'setAttendanceStartTime', 'getAttendanceStartTime',
  'isAgendaRetorno', 'retornoAvaliacao', 'setRetornoAvaliacao', 'houveRetoque', 'setHouveRetoque',
  'termoLido', 'setTermoLido', 'termoAssinado', 'setTermoAssinado', 'termoAssinaturaDataUrl',
  'setTermoAssinaturaDataUrl', 'profissionalAssinaturaDataUrl', 'setProfissionalAssinaturaDataUrl',
  'termoSelecionadoId', 'setTermoSelecionadoId', 'termosAssinados', 'setTermosAssinados',
  'termosPendentesIds', 'setTermosPendentesIds', 'EVALUATION_PHOTO_MAX', 'evaluationCapturedPhotos',
  'setEvaluationCapturedPhotos', 'evaluationSelectedPhotoIndex', 'setEvaluationSelectedPhotoIndex',
  'evaluationAnnotatedPhotoUrl', 'setEvaluationAnnotatedPhotoUrl', 'anamnesePhotoUrl',
  'setAnamnesePhotoUrl', 'anamnesePhotoBlob', 'setAnamnesePhotoBlob', 'anamnesePhotoMeta',
  'setAnamnesePhotoMeta',
];

describe('rede do estado da jornada', () => {
  it('devolve as mesmas chaves, o lápis e a cor vermelha', () => {
    const { result } = renderHook(() => useJourneyState());
    expect(Object.keys(result.current)).toEqual(CHAVES);
    expect(result.current.activeTool).toBe('draw');
    expect(result.current.activeColor).toBe('#ef4444');
    expect(result.current.strokeWidth).toBe(3);
    expect(result.current.currentStep).toBe(1);
    expect(result.current.EVALUATION_PHOTO_MAX).toBe(100);
  });
});
