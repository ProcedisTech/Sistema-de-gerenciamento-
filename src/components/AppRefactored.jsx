import React, { useRef, useState } from 'react';
import {
  LEGACY_STEP_TO_MODULE,
  UUID_REGEX_PROC,
  isTermoAtivoRow,
  normalizeTermosList,
  revokeBlobUrlIfAny,
  toLocalISODate,
} from './AppRefactored.utilitarios.js';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, History, Settings, UserCog, Users, X } from 'lucide-react';
import { Navigate, useBlocker, useLocation, useNavigate } from 'react-router';
import { saidaManual } from '../rotas/saidaManual.js';
import { caminhos } from '../rotas/caminhos';
import PaginaNaoEncontrada from '../rotas/PaginaNaoEncontrada.jsx';
import { useChaveDaSessao } from '../rotas/useChaveDaSessao.js';
import {
  useAuthState,
  useJourneyState,
  usePatientState,
  useProcedureCamera,
  useMapaAplicacaoState,
} from './hooks';
import { persistirMapaAplicacao } from '../utils/persistirMapaAplicacao.js';
import { usePatientsKpi } from './hooks/usePatientsKpi.js';
import { useContextoOrgMe } from './hooks/useContextoOrgMe.js';
import { useFusoClinica } from './hooks/useFusoClinica.js';
import { ContextoClinicaTela } from './system/ContextoClinicaGate.jsx';
import { estadoGateContexto } from './system/estadoGateContexto.js';
import { LoginForm } from './auth';
import { CompletarPerfil } from './auth/CompletarPerfil.jsx';
import { CadastrarClinica } from './auth/CadastrarClinica.jsx';
import { SelecionarClinica } from './auth/SelecionarClinica.jsx';
import NotificacoesView from './notificacoes/NotificacoesView.jsx';
import { PreviaAcessoProvider, usePreviaAcesso } from '../contexts/PreviaAcessoContext.jsx';
import { usePendenciasEquipe } from '../hooks/usePendenciasEquipe';
import { useSolicitarAnamneseConsulta } from './consulta/useSolicitarAnamneseConsulta.jsx';
import {
  AVISO_CONSULTA_DE_OUTRO_PACIENTE,
  AVISO_PLANOS_SO_LEITURA_NO_PAINEL,
  ehConsultaDeOutroPaciente,
} from './consulta/consultaDeOutroPaciente.js';
import { GlobalHeader, MobileNavigation, PageSlot, Sidebar, Stepper } from './layout';
import { AuditoriaView, ConfiguracoesView, GestaoUsuariosView } from './configuracoes';
import { ProcedureCameraWidget } from './canvas';
import { PatientsView } from './patients/PatientsView.jsx';
import { PerfilLateralConsulta } from './consulta/PerfilLateralConsulta.jsx';
import { AlertasClinicosPanel } from './patients/AlertasClinicosPanel.jsx';
import { RoleGuard } from './auth/RoleGuard.jsx';
import { AnamnesePage } from '../pages/AnamnesePublica/AnamnesePage.jsx';
import { PublicSignatureFlow } from '../pages/PublicSignature/PublicSignatureFlow.jsx';
import { usePapel } from '../hooks/usePapel';
import { PERMISSOES } from '../constants/permissoes';
import { useAlertasClinicos } from '../hooks/useAlertasClinicos';
import { buildPacienteCtx } from '../utils/pacienteCtx';
import { mapBackendPatient } from '../utils/patientMapping';
import { useOrg } from '../contexts/OrgContext';
import { useToast } from '../contexts/useToast.js';
import { getGuaranteedNow, getGuaranteedIso } from '../utils/serverTime.js';
import {
  applyGroupActionAndRefresh,
  excludeInactiveForReagendarGroup,
  formatGroupActionResultMessage,
  resolveActionAppointments,
  resolveActionTargetFromDayAppointments,
  scheduleRowFromTarget,
} from '../utils/agendaGroupActions.js';
import { getEntryPrimaryAppointment } from '../utils/agendaDayInsights.js';
import {
  isAgendaVisibleOnDashboard,
  mapAgendaDtoToDashboardRow,
  normalizeApiList,
} from '../utils/agendaDashboardMapping.js';
import { resolveApiUrl } from '../config/apiEnv.js';
import { authHeadersForFetch } from '../services/api.js';
import {
  agendasApi,
  anamneseApi,
  catalogosApi,
  getApiErrorDetail,
  getApiErrorToastMessage,
  pacientesApi,
  pacientesGaleriaApi,
  perfilApi,
  planejamentosApi,
  procedimentosApi,
  termoAssinaturaApi,
  termosApi,
} from '../services/api';
import { ehFotoReferenciaAvaliacao, formatGaleriaLegendaForUpload, GALERIA_CATEGORIA } from '../utils/pacienteGaleria.js';
import { isRealUuid, itemIdByCatalogoFromAttendanceOptions } from '../utils/planejamentoDraftUtils.js';
import { normalizeListaPlanos, enriquecerPlanosComCatalogo } from '../utils/planejamentoNormalize.js';
import { useProcedimentosOptions } from '../hooks/useProcedimentosOptions.js';
import { pickSessaoAtiva, pickSessaoRetornoAtiva } from '../utils/planejamentoSessoes.js';
import { hojeDaClinica } from '../utils/datasClinica.js';
import { convertToWebP, mapSettledComConcorrencia } from '../utils/imageUtils.js';
import {
  CONSULTA_PHOTO_MAX_SIDE_PX,
  CONSULTA_PHOTO_WEBP_QUALITY,
  MAX_CONCURRENT_PHOTO_UPLOADS,
  isImageFile,
} from '../constants/fotosConsulta.js';
import { clearTermosJornadaState } from '../utils/termoJornadaLista.js';
import { registrarAgendaAvulsa, registrarRetornoFuturo } from '../utils/registrarAgendaAvulsa.js';
import { evaluateProximoRetornoStep5 } from '../utils/proximoRetornoStep5.js';

import { UnsavedChangesModal } from './shared/UnsavedChangesModal';
import { travar, liberar, segurarEntreAbas, CONSULTA_ENTRE_ABAS } from '../pwa/travaAtualizacao';
import { useRotaAtual } from '../rotas/useRotaAtual';
import { usePacientePorId } from '../rotas/usePacientePorId';
import { AgendaDashboard } from './agenda';
import { AgendaFormModal } from './agenda/AgendaFormModal.jsx';
import { AgendaBloqueioModal } from './agenda/AgendaBloqueioModal.jsx';
import CancelarAgendaModal from './agenda/CancelarAgendaModal.jsx';
// ReagendarAgendaModal removido — substituído por AgendaFormModal em modo 'reagendar'.
import { IniciarAtendimentoToleranciaModal } from './agenda/IniciarAtendimentoToleranciaModal.jsx';
import { useAgendaPage } from './agenda/useAgendaPage.js';
import { cancelarRetornosVinculados } from './agenda/cancelarRetornosVinculados.js';
import { DisponibilidadeRevisionProvider } from '../contexts/DisponibilidadeRevisionProvider.jsx';
import { AvisosProvider } from '../contexts/AvisosProvider.jsx';
import { ConfirmacaoPublicaPage } from './agenda/ConfirmacaoPublicaPage';
import { TermoBloqueioModal } from './termos/TermoBloqueioModal.jsx';
import { abortarEncerrarPorTermos, bloqueioExecucaoTermos, catalogoIdsDoAtendimento, consentimentosAguardandoExecucao, faltantesDoItem, idsFilaExigida, parseTermosBloqueioError, pfIdNestaSessaoParaCatalogo, planejamentoItemIdsDaSessao, sessaoComPfDoCatalogo, titulosFaltantes } from '../utils/termoResolucao.js';
import { criarItemProcedimentoSessao, criarLoteProcedimentosSessao } from '../utils/procedimentoSessaoFactory.js';
// Componentes da Jornada (paciente na aba Pacientes; etapas 1–5)
import {
  Step2Anamnese,
  Step3Evaluation,
  Step3Termos,
  Step4Procedimento,
  Step5Finalization,
  JourneyPatientContextHeader,
} from './journey';
import {
  ConsultaHub,
  ConsultaModuleHeader,
  ConsultaViewShell,
  ConsultaProcedimentoFlow,
  ConsultaAvaliacaoFlow,
  ConsultaRetornoFlow,
  ConsultaRetornoOrigemModal,
  formatRetornoAvaliacaoTexto,
  ConsultaEncerrarFooter,
  ConsultaEncerrarConfirmModal,
  getEncerrarConsultaMessage,
} from './consulta';
import { PlanosTab } from './planos';
import { PlanoConcluidoClinicaModal } from './planos/PlanoConcluidoClinicaModal.jsx';
import {
  aplicarCenaAntesDoPlanoConcluido,
  extrairPlanejamentoIdDoLote,
  loteConcluiuPlano,
} from './planos/planoConcluidoClinica.js';
import { MapeamentoFullscreenOverlay } from './journey/mapeamento/MapeamentoFullscreenOverlay.jsx';
import {
  normalizeOrientacoesTemplateResponse,
  orientacoesTemplateSignature,
} from '../utils/orientacoesJourney.js';
import { montarEntradaFotoPersistida } from './consulta/entradaFotoPersistida.js';
import { getPatientInitials } from './utils';
import { toDateKey } from '../utils/agendaDateUtils';
import { TIPO_ATENDIMENTO_CONSULTA } from '../utils/agendaTipoProcedimento.js';
import { avaliarInicioAgendamento } from '../utils/agendaStartTolerance.js';
import { useSessionTimeout } from './hooks/useSessionTimeout';
import {
  CODIGO_ENVIO_PENDENTE,
  CODIGO_ESPERA_CANCELADA,
  useAtendimentoServidor,
} from './hooks/useAtendimentoServidor.js';
import { AlteracoesNaoEntraram } from './consulta/AlteracoesNaoEntraram.jsx';
import { useTermosConsulta } from './hooks/useTermosConsulta.js';
import { useEnvioFotosConsulta } from './hooks/useEnvioFotosConsulta.js';
import { useMapaRascunhoAutosave } from './hooks/useMapaRascunhoAutosave.js';
import {
  consultaFechada,
  ehLinhaConsultaSemCatalogo,
  ehRotuloDeTela,
  inicioAoEntrarNaConsulta,
  itensOrientacoesDaSessao,
  itensSemOrientacaoMarcada as linhasSemOrientacaoMarcada,
  mapearItensDaSessao,
  marcarNomesDeTela,
  opcoesParaEntrar,
  orientacoesPorItemParaPadrao,
  textoDaConsultaAbandonada,
  TEXTO_ABANDONADA_USE_INICIAR,
  textoDasFotosNaoEnviadas,
  textoDoApenasSair,
  textoRetornoSemEncerrar,
  perguntasDaSessao,
  indiceAtivoSemMarcador,
} from './consulta/consultaServidor.js';
import { urlDeReservaDaFoto } from './consulta/mergeFotosPorId.js';
import { cardDoAtalho, loteDasLinhas } from '../utils/loteAgendasDoPaciente.js';
import { nowComparableDateTimeClinica } from '../utils/patientProfileDerivedDates.js';
import { AtalhoConsulta } from './layout/AtalhoConsulta.jsx';
import SessionTimeoutWarningModal from './session/SessionTimeoutWarningModal';
import PresencaConsultaModal from './consulta/PresencaConsultaModal';

function AppRefactoredInner({ onCanalAvisos }) {
  const { roleUserId, setRoleUserId, setOrgId, orgId, setRoleNome, roleNome, contextStatus, recarregarContextoOrg, clearOrgSession } = useOrg();
  const papelDoUsuario = usePapel();
  const { canSeePacientes, canStartAtendimento, canDeleteAgenda, isRecepcionista } = papelDoUsuario;
  const { canSeeConfig, canSeeMeuPerfil } = papelDoUsuario;
  const { canSeeConfigEquipe, canSeeConfigAuditoria, canSeeConfigClinica, canSeeConfigAgenda } = papelDoUsuario;
  const { canSeeConfigAnamnese, canSeeConfigProcedimentos, canSeeConfigTermos } = papelDoUsuario;
  const { ativa: previaAtiva } = usePreviaAcesso();
  const toast = useToast();
  // ============ ESTADO GLOBAL ============
  const navigate = useNavigate();
  const location = useLocation();
  // navigate é declarado antes do useAuthState; a opção só roda depois (saída em outra aba).
  const authState = useAuthState({
    setRoleUserId,
    setOrgId,
    clearOrgSession,
    aoSairPorOutraAba: () => {
      saidaManual.marcar();
      navigate(caminhos.entrar(), { replace: true });
    },
  });
  const sairManual = React.useCallback(() => {
    saidaManual.marcar();
    navigate(caminhos.entrar(), { replace: true });
    void authState.handleLogout();
  }, [navigate, authState.handleLogout]); // eslint-disable-line react-hooks/exhaustive-deps
  const entrar = React.useCallback(
    async (e) => {
      const ok = await authState.handleLogin(e);
      if (ok && saidaManual.existe()) {
        saidaManual.limpar();
        navigate(caminhos.pacientes(), { replace: true });
      }
      return ok;
    },
    [navigate, authState.handleLogin], // eslint-disable-line react-hooks/exhaustive-deps
  );
  /** null = deslogado ou pendente; checking = carregando gates; profile | cadastrar-clinica | clinic | ready = pós-login */
  const [postLoginGate, setPostLoginGate] = React.useState(null);
  /** Incrementado após CompletarPerfil para re-rodar descoberta sem loop profile↔checking. */
  const [orgDiscoveryNonce, setOrgDiscoveryNonce] = React.useState(0);
  const authSessionReady = authState.authReady && authState.isLoggedIn && postLoginGate === 'ready';
  const canalAvisosAtivo = authSessionReady && !!orgId && contextStatus === 'ready';

  React.useEffect(() => {
    if (!authState.isLoggedIn) {
      if (typeof setRoleNome === 'function') setRoleNome('');
    }
  }, [authState.isLoggedIn, setRoleNome]);

  React.useEffect(() => {
    if (!authState.isLoggedIn || !authState.authUser) {
      setPostLoginGate(null);
      return;
    }
    // Só após getSession() em useAuthState — accessToken e sessionStorage prontos para Bearer
    if (!authState.authReady) {
      return;
    }
    let cancelled = false;
    setPostLoginGate('checking');
    (async () => {
      try {
        const meRes = await fetch(resolveApiUrl('/api/auth/me'), {
          credentials: 'include',
          headers: { ...(await authHeadersForFetch({ needsOrg: false })) },
        });
        const meJson = await meRes.json().catch(() => ({}));
        if (cancelled) return;
        if (!meRes.ok) {
          if (meRes.status === 404) {
            setPostLoginGate('profile'); // usuário não completou o perfil ainda
            return;
          }
          if (meRes.status === 403) {
            toast.error('Sua conta está desativada. Entre em contato com o administrador.');
            sairManual();
            return;
          }
          setPostLoginGate('ready'); // outros erros, deixa passar
          return;
        }
        const nome =
          meJson?.nomeCompleto ??
          meJson?.nome_completo ??
          meJson?.user?.nomeCompleto ??
          meJson?.user?.nome_completo;
        if (!nome || !String(nome).trim()) {
          setPostLoginGate('profile');
          return;
        }
        const orgRes = await fetch(resolveApiUrl('/api/v1/organizacoes/minhas'), {
          credentials: 'include',
          headers: { ...(await authHeadersForFetch({ needsOrg: false })) },
        });
        const orgJson = await orgRes.json().catch(() => ({}));
        if (cancelled) return;
        if (!orgRes.ok) {
          toast.error(
            orgJson?.message ||
            orgJson?.detail ||
            `Não foi possível carregar suas clínicas (erro ${orgRes.status}). Tente novamente.`,
          );
          setPostLoginGate('ready');
          return;
        }
        const list = Array.isArray(orgJson) ? orgJson : orgJson?.content ?? orgJson?.organizacoes ?? orgJson?.data ?? [];
        const arr = Array.isArray(list) ? list : [];
        const guardada = localStorage.getItem('procedi_org_id');
        const alvo = arr.length === 1 ? arr[0] : arr.find((o) => String(o?.id) === String(guardada));
        if (alvo) {
          if (alvo.id != null) setOrgId(String(alvo.id), alvo.slug);
          setPostLoginGate('ready');
          return;
        }
        if (arr.length === 0) {
          setPostLoginGate('cadastrar-clinica');
          return;
        }
        setPostLoginGate('clinic');
      } catch {
        if (!cancelled) {
          toast.error('Falha ao verificar suas clínicas. Tente novamente.');
          setPostLoginGate('ready');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toast estável; orgDiscoveryNonce re-dispara após CompletarPerfil
  }, [authState.isLoggedIn, authState.authUser?.id, authState.authReady, setOrgId, orgDiscoveryNonce]);
  // Permissões e fuso são por clínica; nunca reaproveitar o /me de outra organização.
  useContextoOrgMe({ authReady: authState.authReady, isLoggedIn: authState.isLoggedIn });
  const { fuso: fusoClinica, pronto: fusoPronto } = useFusoClinica();
  const patientState = usePatientState({ authEnabled: authSessionReady });
  const journeyState = useJourneyState();
  const mapaAplicacaoState = useMapaAplicacaoState();
  const mapaRetornoState = useMapaAplicacaoState();

  /** Editor fullscreen compartilhado (procedimento / avaliação). */
  const [photoAnnotationScope, setPhotoAnnotationScope] = React.useState(null);
  const [photoAnnotationIndex, setPhotoAnnotationIndex] = React.useState(null);

  const closeJourneyPhotoAnnotation = React.useCallback(() => {
    setPhotoAnnotationScope(null);
    setPhotoAnnotationIndex(null);
    journeyState.setPaths([]);
    journeyState.setIsHoveringCanvas(false);
    journeyState.setCursorPos({ x: -100, y: -100 });
    journeyState.setIsDrawing(false);
  }, [journeyState]);

  /** Data (YYYY-MM-DD, calendário da clínica) do início do atendimento — limite mínimo para “próximo retorno”. */
  const [journeyProcedureDateIso, setJourneyProcedureDateIso] = useState(null);
  React.useEffect(() => {
    if (fusoPronto && journeyProcedureDateIso == null) setJourneyProcedureDateIso(hojeDaClinica(fusoClinica));
  }, [fusoPronto, fusoClinica, journeyProcedureDateIso]);
  /** Sincronizado com Step2: false quando a ficha tem perguntas (bloco queixa oculto). */
  const [queixaVisivel, setQueixaVisivel] = useState(true);
  const [step1Busy, setStep1Busy] = useState(false);
  /** Procedimento já registrado no Step 4, quando existir (na etapa 3 costuma ser null). */
  const [loteProcedimentosFeitosIds, setLoteProcedimentosFeitosIds] = React.useState([]);
  /** Array com IDs das assinaturas persistidas no Step 3 (para vincular ao procedimento no finalizar). */
  const [assinaturasRealizadasIds, setAssinaturasRealizadasIds] = React.useState([]);
  const planoConcluidoResolverRef = useRef(null);
  const [planoConcluidoModal, setPlanoConcluidoModal] = useState({
    open: false,
    pacienteNome: '',
    paciente: null,
    planejamentoId: null,
    initialStep: 'decisao',
  });
  /** Largura atual da sidebar (64 ou 220) para alinhar barras fixas e fullscreen da avaliação. */
  const [sidebarRailWidthPx, setSidebarRailWidthPx] = useState(220);
  const { pendencias: pendenciasEquipe, recarregar: recarregarPendencias } = usePendenciasEquipe(Boolean(canSeeConfigEquipe && authSessionReady));
  const [clinicaInfo, setClinicaInfo] = useState({
    nome: 'Procedi',
    logoUrl: '',
  });
  const recarregarClinicaGenerationRef = useRef(0);
  const clinicaOrgIdRef = useRef(orgId);
  React.useLayoutEffect(() => {
    clinicaOrgIdRef.current = orgId;
    return () => { recarregarClinicaGenerationRef.current += 1; };
  }, [orgId]);
  const [perfilInfo, setPerfilInfo] = useState({ nomeCompleto: '', apelido: '', fotoUrl: '' });

  // ============ FUNÇÕES DE NAVEGAÇÃO ============
  const [consultaModule, setConsultaModule] = React.useState(null);
  const [alertasClinicosRefreshKey, setAlertasClinicosRefreshKey] = React.useState(0);
  const [termoBloqueio, setTermoBloqueio] = React.useState({
    open: false,
    nomeProcedimento: '',
    faltantes: [],
  });
  /**
   * F3: cache da resolução do servidor por catálogo (catalogoId -> resolução). A faixa "Procedimento bloqueado até a
   * assinatura" é derivada por item: resolução do catálogo do item ativo menos os termos já assinados na consulta
   * (termosDaConsulta, releitura). Nada global.
   */
  const [resolucaoTermosPorCatalogo, setResolucaoTermosPorCatalogo] = React.useState({});
  const [falhaValidacaoTermosIds, setFalhaValidacaoTermosIds] = React.useState(() => new Set());
  /** Preenchido depois do hook da consulta (termosDaConsulta); lido só em callbacks. */
  const termosDaConsultaRef = React.useRef([]);
  /** Id da consulta no servidor (atribuído após useAtendimentoServidor); a resolução de termos o envia. */
  const atendimentoIdConsultaRef = React.useRef(null);
  const catalogoAtivoTermosRef = React.useRef(null);
  const registrarResolucaoTermos = React.useCallback((catalogoId, resolucao) => {
    const cat = String(catalogoId ?? catalogoAtivoTermosRef.current ?? '').trim();
    if (!cat) return;
    setResolucaoTermosPorCatalogo((prev) => ({ ...prev, [cat]: resolucao }));
    setFalhaValidacaoTermosIds((prev) => {
      if (!prev.has(cat)) return prev;
      const next = new Set(prev);
      next.delete(cat);
      return next;
    });
  }, []);
  const limparResolucoesTermos = React.useCallback(() => {
    setResolucaoTermosPorCatalogo((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    setFalhaValidacaoTermosIds((prev) => (prev.size === 0 ? prev : new Set()));
  }, []);
  const [termoFocoId, setTermoFocoId] = React.useState(null);
  const [catalogoOrigemRetornoId, setCatalogoOrigemRetornoId] = React.useState(null);
  const [retornoAvulsoPickerOpen, setRetornoAvulsoPickerOpen] = React.useState(false);
  const [encerrarConsultaOpen, setEncerrarConsultaOpen] = React.useState(false);
  const [finishingMode, setFinishingMode] = React.useState(null);
  /** Controle do modal "Sair sem salvar?" ao voltar do módulo para o Hub */
  const [unsavedWarningOpen, setUnsavedWarningOpen] = React.useState(false);
  const [unsavedWarningSaving, setUnsavedWarningSaving] = React.useState(false);

  // --- Lote de Procedimentos ---
  const [procedimentosLote, setProcedimentosLote] = React.useState([]);
  const { options: catalogoProcedimentosOptions } = useProcedimentosOptions();
  // O índice do procedimento ativo foi movido para o useJourneyState para manter tudo em sincronia.

  // null | 'hub' | 'anamnese' | 'avaliacao' | 'planejamento' | 'termos' | 'procedimento'

  const rota = useRotaAtual();
  const configSection = rota.configSection;
  const openingSelfProfile = Boolean(roleUserId && (rota.membroId === 'me' || String(rota.membroId) === String(roleUserId)));
  const activeView = rota.activeView;

  // --- Session idle timeout ---
  const sessionTimeout = useSessionTimeout({
    isLoggedIn: authState.isLoggedIn,
    activeView,
    consultaModule,
  });

  const irParaTela = React.useCallback((view, { guarda, secao } = {}) => {
    // Verificacao de segurança na troca de view
    if (view === 'configuracoes' && !canSeeConfig && configSection !== 'perfil') {
      toast.error('Você não tem permissão para acessar as configurações.');
      return;
    }
    if (view === 'gestao-equipe' && !canSeeConfigEquipe) {
      toast.error('Você não tem permissão para acessar a Gestão de Equipe.');
      return;
    }
    if (view === 'auditoria' && !canSeeConfigAuditoria) {
      toast.error('Você não tem permissão para acessar o Histórico / Auditoria.');
      return;
    }
    const destino = view === 'configuracoes' ? caminhos.configuracoes(secao ?? undefined) : caminhos.tela(view);
    navigate(destino, guarda ? { state: { guarda: true } } : undefined);
  }, [canSeeConfig, canSeeConfigEquipe, canSeeConfigAuditoria, configSection, toast, navigate]);

  const [notifVersion, setNotifVersion] = useState(0);
  const [journeyTermoTitulo, setJourneyTermoTitulo] = React.useState('');
  const [journeyTermoConteudo, setJourneyTermoConteudo] = React.useState('');
  const anamneseRef = useRef(null);
  const planosTabRef = useRef(null);
  /** Vista alvo ao confirmar foto da câmera no step 2 (mapeamento). */
  const mapeamentoCaptureVistaRef = useRef(null);
  const [pendingMapeamentoCapture, setPendingMapeamentoCapture] = React.useState(null);
  /** Vista alvo ao confirmar foto da câmera no step 4 (mapa de aplicação). */
  const mapaAplicacaoCaptureVistaRef = useRef(null);
  const [pendingMapaAplicacaoCapture, setPendingMapaAplicacaoCapture] = React.useState(null);
  const mapaRetornoCaptureVistaRef = useRef(null);
  const [pendingMapaRetornoCapture, setPendingMapaRetornoCapture] = React.useState(null);
  /** Id do preenchimento retornado por `createPaciente` (PATCH de observações ao finalizar). */
  const anamnesePreenchimentoIdRef = useRef(null);
  const autoSaveAnamnesePromiseRef = useRef(null);
  /** Último paciente resolvido na jornada — mantém header quando catálogo/search está temporariamente vazio. */
  const pacienteAtualRef = useRef(null);
  /** Evita duplo clique em “Finalizar”. */
  const finishJourneyLockRef = useRef(false);
  /**
   * B-42 rodada 4: retorno já finalizado cujo encerrar da consulta falhou ({ atendimentoId, pid, dtoFinalizar }).
   * Nasce só depois do `finalizar`; o próximo "Concluir Retorno" na mesma consulta só encerra. Limpa no resetJourney.
   */
  const retornoFinalizadoRef = useRef(null);
  /** Guarda {dataIso, itemId, agendaId} do retorno pré-criado antes do encerramento (idempotência). */
  const retornoAntecipadoRef = useRef(null);
  const [isSalvandoRetorno, setIsSalvandoRetorno] = React.useState(false);
  const [isSalvandoProcedimento] = React.useState(false);
  /** Rastreia ultimo pacienteId para resetar anamnese ao trocar paciente. undefined = primeiro mount. */
  const prevJourneyPacienteIdRef = useRef(undefined);
  /** B-60: paciente recém-entrado por `entrarNaConsulta` cujo bloco de sessão não deve ser zerado na troca A → B. */
  const iniciandoConsultaPacienteRef = useRef(null);
  /** JPEGs anotados (avaliação) enfileirados até existir procedimentoFeitoId no finalizar. */
  const pendingAnnotatedGalleryBlobsRef = useRef([]);
  /** Último mapa relacional de avaliação salvo na sessão (contingência determinística para upload). */
  const ultimoMapaAvaliacaoRef = useRef(null);
  const finishJourneyModalResolveRef = useRef(null);
  const [finishJourneyModal, setFinishJourneyModal] = React.useState(null);

  const askFinishJourneyConfirm = React.useCallback(
    ({ title, message, confirmLabel = 'Sim', cancelLabel = 'Não' }) =>
      new Promise((resolve) => {
        finishJourneyModalResolveRef.current = resolve;
        setFinishJourneyModal({ title, message, confirmLabel, cancelLabel });
      }),
    [],
  );

  const closeFinishJourneyModal = React.useCallback((value) => {
    const fn = finishJourneyModalResolveRef.current;
    finishJourneyModalResolveRef.current = null;
    setFinishJourneyModal(null);
    if (typeof fn === 'function') fn(Boolean(value));
  }, []);

  // ============ Estados destructurados para facilitar leitura ============
  const { authReady, isLoggedIn, authUser } = authState;
  const { currentStep, setCurrentStep, journeyId, isFinishing, setIsFinishing } = journeyState;
  const { patients, setPatients, selectedPatientCpf, setSelectedPatientCpf } = patientState;
  const { patientSearchQuery, setPatientSearchQuery, refreshPatients: fetchPatientsCatalog, mergePatientById } = patientState;
  const { patientListItems, patientListPage, setPatientListPage, patientListLoading, patientListMeta } = patientState;
  const { patientListSortBy, setPatientListSortBy, bumpPatientList, patientListBump } = patientState;
  const { statusPlanoFilter, setStatusPlanoFilter, semAgendamentoFuturoFilter, setSemAgendamentoFuturoFilter } = patientState;
  const { anamneseDesatualizadaFilter, setAnamneseDesatualizadaFilter } = patientState;
  const { ehNovoFilter, setEhNovoFilter, ehAniversarianteFilter, setEhAniversarianteFilter } = patientState;
  const { patientQuickFilter, setPatientQuickFilter } = patientState;
  const { captureProfileNavSnapshot, navigateProfilePatient, profileNav, clearProfileNavSnapshot } = patientState;
  const patientView = rota.patientView ?? 'list';
  const patientDetailTab = rota.patientDetailTab ?? 'planos';
  const { paciente: pacienteDaRota, naoEncontrado: pacienteNaoEncontrado, carregando: pacienteCarregando } = usePacientePorId(rota.pacienteId, patients);
  React.useEffect(() => {
    if (pacienteDaRota?.cpf && pacienteDaRota.cpf !== selectedPatientCpf) setSelectedPatientCpf(pacienteDaRota.cpf);
    // Paciente vindo da API (fora da página carregada): entra em `patients` para a PatientsView achá-lo.
    if (pacienteDaRota?.id != null) setPatients((prev) => (prev.some((x) => String(x?.id) === String(pacienteDaRota.id)) ? prev : [...prev, pacienteDaRota]));
  }, [pacienteDaRota, selectedPatientCpf, setSelectedPatientCpf, setPatients]);
  const kpiState = usePatientsKpi({ authEnabled: authSessionReady, bump: patientListBump });

  const onAgendaPatientSyncRef = React.useRef(() => { });

  const agendaSchedule = useAgendaPage({
    patients,
    authEnabled: authSessionReady,
    onAgendaPatientSync: () => onAgendaPatientSyncRef.current(),
  });

  const buildAgendaPacienteFromRecord = React.useCallback((p) => {
    if (!p?.id) return null;
    return {
      id: p.id,
      nome: p.nome,
      telefone:
        p.telefone ||
        p.phone ||
        p.telefoneNumero ||
        p.telefonePrincipal ||
        '',
    };
  }, []);

  const resolverPlanejamentoIdParaConclusao = React.useCallback(async (paciente, respostas, ctx) => {
    const direto = extrairPlanejamentoIdDoLote(respostas, ctx);
    if (direto) return direto;
    if (!paciente?.id) return null;
    try {
      const raw = await planejamentosApi.listarPorPaciente(paciente.id);
      const lista = normalizeListaPlanos(raw);
      const ativo = lista.find((p) => p?.statusCodigo === 'ativo');
      return ativo?.id ?? null;
    } catch (err) {
      console.warn('Falha ao localizar plano ativo após finalizar:', err?.message || err);
      return null;
    }
  }, []);

  const askPlanoConcluidoClinica = React.useCallback(
    (paciente, { planejamentoId = null, initialStep = 'decisao' } = {}) => {
      return new Promise((resolve) => {
        aplicarCenaAntesDoPlanoConcluido({
          setEncerrarConsultaOpen,
          setFinishingMode,
        });
        planoConcluidoResolverRef.current = resolve;
        setPlanoConcluidoModal({
          open: true,
          pacienteNome: paciente?.nome || '',
          paciente,
          planejamentoId,
          initialStep,
        });
      });
    },
    [],
  );

  const closePlanoConcluidoModal = React.useCallback((escolha) => {
    const resolver = planoConcluidoResolverRef.current;
    planoConcluidoResolverRef.current = null;
    setPlanoConcluidoModal({
      open: false,
      pacienteNome: '',
      paciente: null,
      planejamentoId: null,
      initialStep: 'decisao',
    });
    resolver?.(escolha);
  }, []);

  const abrirAgendaRetornoClinica = React.useCallback(
    (paciente) => {
      const snapshot = buildAgendaPacienteFromRecord(paciente);
      if (!snapshot) return;
      navigate(caminhos.agenda(), { flushSync: true });
      agendaSchedule.openCreateModalForPatient(snapshot, {
        tipoAtendimento: TIPO_ATENDIMENTO_CONSULTA,
        semDataInicial: true,
        profissionalRoleUserId: roleUserId,
      });
    },
    [agendaSchedule, buildAgendaPacienteFromRecord, roleUserId, navigate],
  );

  const handlePlanoConcluidoAposBaixa = React.useCallback(
    async (paciente) => {
      const escolha = await askPlanoConcluidoClinica(paciente, { initialStep: 'retorno' });
      if (escolha === 'aceitar') abrirAgendaRetornoClinica(paciente);
    },
    [askPlanoConcluidoClinica, abrirAgendaRetornoClinica],
  );

  const handleAgendarPlanoItem = React.useCallback(
    (paciente, itemOuItens, onSavedOuOpts) => {
      if (!paciente?.id || !roleUserId || !itemOuItens) return;
      const itens = Array.isArray(itemOuItens) ? itemOuItens : [itemOuItens];
      const itensValidos = itens.filter((it) => {
        const catId = String(it?.catalogoProcedimentoSaudeId || it?.catalogoId || '').trim();
        const planItemId = String(it?.planejamentoItemId ?? it?.id ?? '').trim();
        return catId && isRealUuid(planItemId);
      });

      if (itensValidos.length === 0) {
        toast.error('Salve o plano antes de agendar os procedimentos.');
        return;
      }

      const catalogoProcedimentoSaudeIds = itensValidos.map((it) =>
        String(it.catalogoProcedimentoSaudeId || it.catalogoId).trim()
      );

      const mapaPorCatalogo = {};
      const planejamentoItensLote = [];
      for (const it of itensValidos) {
        const catId = String(it.catalogoProcedimentoSaudeId || it.catalogoId).trim();
        const planItemId = String(it.planejamentoItemId ?? it.id).trim();
        const agendaIdOrigem = it?.sessaoAtiva?.agendaId || null;
        mapaPorCatalogo[catId] = planItemId;
        planejamentoItensLote.push({
          catalogoProcedimentoSaudeId: catId,
          planejamentoItemId: planItemId,
          agendaIdOrigem,
        });
      }

      const primeiroItem = itensValidos[0];
      const targetData = primeiroItem?.dataPlanejada || primeiroItem?.data || null;

      const callbackOnSaved =
        typeof onSavedOuOpts === 'function'
          ? onSavedOuOpts
          : (typeof onSavedOuOpts?.onAgendaSaved === 'function' ? onSavedOuOpts.onAgendaSaved : null);

      agendaSchedule.openCreateModalForPatient(buildAgendaPacienteFromRecord(paciente), {
        catalogoProcedimentoSaudeIds,
        planejamentoItemId: itensValidos.length === 1 ? String(primeiroItem.planejamentoItemId ?? primeiroItem.id).trim() : null,
        planejamentoItemIdPorCatalogo: mapaPorCatalogo,
        planejamentoItensLote,
        data: targetData,
        profissionalRoleUserId: roleUserId,
        onAgendaSaved: callbackOnSaved,
      });
    },
    [agendaSchedule, buildAgendaPacienteFromRecord, roleUserId, toast],
  );

  const handleAgendarRetornoPlanoItem = React.useCallback(
    (paciente, item, onSaved) => {
      if (!paciente?.id || !roleUserId) return;
      const planejamentoItemId = String(item.planejamentoItemId ?? item.id ?? '').trim();
      if (!isRealUuid(planejamentoItemId)) {
        toast.error('Salve o plano antes de agendar retorno deste procedimento.');
        return;
      }
      const targetData = item.dataRetornoSugerida || item.data || null;
      const dataPai =
        item.dataPaiReal ||
        item.sessaoAtiva?.dataAgendamento ||
        item.sessaoRealizada?.dataAgendamento ||
        item.dataRealizacao ||
        item.dataPlanejada ||
        null;
      const horaPai =
        item.horaPaiReal ||
        item.sessaoAtiva?.horaInicio ||
        item.sessaoRealizada?.horaInicio ||
        null;

      agendaSchedule.openCreateModalForPatient(buildAgendaPacienteFromRecord(paciente), {
        modoRetorno: true,
        planejamentoItemId,
        retornoOrigemNome: String(item.catalogoNome ?? '').trim() || 'Procedimento',
        retornoDataPlanejada: dataPai,
        retornoHoraPai: horaPai,
        retornoPlanoTitulo: item.planoTitulo || null,
        retornoVisitaLabel: item.visitaLabel || null,
        retornoStatusPai: item.statusPai || null,
        data: targetData,
        dataAgendamento: targetData,
        profissionalRoleUserId: roleUserId,
        onAgendaSaved: onSaved,
      });
    },
    [agendaSchedule, buildAgendaPacienteFromRecord, roleUserId, toast],
  );

  const handleConcluirPlanoComRetorno = React.useCallback(
    (paciente, plano, onPlanoRefresh) => {
      if (!paciente?.id || !roleUserId || !plano?.id) return;
      agendaSchedule.openCreateModalForPatient(buildAgendaPacienteFromRecord(paciente), {
        modoRetorno: true,
        profissionalRoleUserId: roleUserId,
        onAgendaSaved: async () => {
          await planejamentosApi.alterarStatus(plano.id, { codigo: 'concluido' });
          await onPlanoRefresh?.();
        },
      });
    },
    [agendaSchedule, buildAgendaPacienteFromRecord, roleUserId],
  );

  const handleReagendarPlanoItem = React.useCallback(
    async (paciente, item, plano, onPlanoRefresh) => {
      if (!paciente?.id || !plano?.id || !item?.id) return;
      const isItemRetorno = Boolean(
        item.isRetorno ||
        item.tipo === 'retorno' ||
        item.tipoProcedimentoCodigo === 'retorno' ||
        item.sessaoAtiva?.tipoProcedimentoCodigo === 'retorno',
      );
      const realPlanejamentoItemId = String(
        item.planejamentoItemId || item.id || '',
      )
        .replace(/_retorno$/, '')
        .trim();

      let sessao = item.sessaoAtiva;
      if (!sessao?.agendaId) {
        try {
          const detalhe = await planejamentosApi.detalhe(plano.id);
          const rawItem = (detalhe?.itens ?? []).find(
            (i) => String(i.planejamentoItemId ?? i.id) === realPlanejamentoItemId,
          );
          sessao = isItemRetorno
            ? pickSessaoRetornoAtiva(rawItem?.sessoes ?? [])
            : pickSessaoAtiva(rawItem?.sessoes ?? []);
        } catch (e) {
          console.warn('[handleReagendarPlanoItem] Falha ao carregar detalhe do plano:', e);
          return;
        }
      }
      if (!sessao?.agendaId) return;

      const catId = String(
        item.catalogoId ??
        item.catalogoProcedimentoSaudeId ??
        sessao.catalogoProcedimentoSaudeId ??
        '',
      ).trim();

      const procNomePai = String(item.catalogoNome ?? '')
        .replace(/^Retorno Clínico · /, '')
        .trim() || 'Procedimento';

      const appointment = {
        agendaId: sessao.agendaId,
        id: sessao.agendaId,
        data: sessao.dataAgendamento ? String(sessao.dataAgendamento).slice(0, 10) : '',
        horaInicio: sessao.horaInicio ? String(sessao.horaInicio).slice(0, 5) : '',
        pacienteId: String(paciente.id),
        pacienteNome: paciente.nome || '',
        telefone:
          paciente.telefone ||
          paciente.phone ||
          paciente.telefoneNumero ||
          paciente.telefonePrincipal ||
          '',
        catalogoProcedimentoSaudeId: isItemRetorno ? null : catId,
        profissionalRoleUserId: sessao.profissionalRoleUserId ?? roleUserId,
        planejamentoItemId: realPlanejamentoItemId,
        tipoProcedimentoCodigo: isItemRetorno ? 'retorno' : (sessao.tipoProcedimentoCodigo || null),
        agendamentoTipoRetorno: isItemRetorno,
        isRetorno: isItemRetorno,
        procedimentoNome: isItemRetorno ? procNomePai : undefined,
        retornoOrigemNome: isItemRetorno ? procNomePai : undefined,
        retornoPlanoTitulo: item.planoTitulo || plano?.titulo || plano?.nome || 'Plano de Tratamento',
        retornoVisitaLabel: item.visitaLabel || 'No Plano',
        retornoDataPlanejada:
          item.dataPaiReal ||
          item.sessaoAtiva?.dataAgendamento ||
          item.dataPlanejada ||
          null,
        retornoHoraPai:
          item.horaPaiReal ||
          item.sessaoAtiva?.horaInicio ||
          null,
        retornoStatusPai: item.statusPai || 'agendado',
      };

      agendaSchedule.openReagendarModal(appointment, [appointment], {
        onAgendaSaved: async () => {
          await onPlanoRefresh?.();
        },
      });
    },
    [agendaSchedule, roleUserId],
  );

  const [scheduleCancelRow, setScheduleCancelRow] = React.useState(null);
  const [scheduleCancelSubmitting, setScheduleCancelSubmitting] = React.useState(false);
  const [iniciarTolModal, setIniciarTolModal] = React.useState(null);
  const [iniciarTolAdiantarSubmitting, setIniciarTolAdiantarSubmitting] = React.useState(false);

  const handleScheduleConfirmCancelar = React.useCallback(
    async (payload) => {
      if (!canDeleteAgenda) {
        toast.error('Sem permissão para cancelar agendamentos.');
        setScheduleCancelRow(null);
        return;
      }
      const row = scheduleCancelRow?.agenda;
      const group = scheduleCancelRow?.groupAppointments;
      if (!row?.agendaId || !payload) {
        if (import.meta.env.DEV) {
          console.warn('[handleScheduleConfirmCancelar] payload inválido', { row, payload });
        }
        return;
      }
      setScheduleCancelSubmitting(true);
      try {
        if (Array.isArray(group) && group.length > 1) {
          const result = await applyGroupActionAndRefresh(
            group,
            (item) =>
              agendaSchedule.handleCancelar(item.agendaId, payload, {
                successToast: false,
                skipDashboardRefresh: true,
              }),
            agendaSchedule.refreshDashboard,
          );
          const partialMsg = formatGroupActionResultMessage(result, { verb: 'canceladas' });
          if (result.allOk) {
            toast.success(`${group.length} agendamentos cancelados`);
            setScheduleCancelRow(null);
            onAgendaPatientSyncRef.current();
          } else if (result.succeeded.length > 0) {
            toast.error(partialMsg || 'Cancelamento parcial');
            setScheduleCancelRow(null);
            onAgendaPatientSyncRef.current();
          }
          return;
        }
        const ok = await agendaSchedule.handleCancelar(row.agendaId, payload);
        if (ok) {
          if (Array.isArray(payload.cancelarRetornos) && payload.cancelarRetornos.length > 0) {
            const { falharam } = await cancelarRetornosVinculados(
              payload.cancelarRetornos,
              payload,
              agendaSchedule.handleCancelar,
            );
            if (falharam.length > 0) {
              toast.error(
                falharam.length === 1
                  ? 'O procedimento foi cancelado, mas 1 retorno vinculado não pôde ser cancelado.'
                  : `O procedimento foi cancelado, mas ${falharam.length} retornos vinculados não puderam ser cancelados.`,
              );
            } else {
              toast.success('Procedimento e retorno vinculado cancelados com sucesso');
            }
            await agendaSchedule.refreshDashboard();
            onAgendaPatientSyncRef.current();
          }
          setScheduleCancelRow(null);
        }
      } finally {
        setScheduleCancelSubmitting(false);
      }
    },
    [scheduleCancelRow, agendaSchedule, toast, canDeleteAgenda],
  );

  const scheduleCancelRetornosVinculados = React.useMemo(() => {
    const row = scheduleCancelRow?.agenda;
    if (!row?.planejamentoItemId || row?.isRetorno) return [];
    const pItemId = String(row.planejamentoItemId);
    const rowId = String(row.agendaId || row.id);
    const all = agendaSchedule?.monthAppointments || [];
    return all.filter((a) => {
      const aPItemId = String(a.planejamentoItemId || '');
      const aId = String(a.agendaId || a.id);
      const st = String(a.status || a.statusCodigo || '').toLowerCase();
      return aPItemId === pItemId && aId !== rowId && a.isRetorno && st !== 'cancelado';
    });
  }, [scheduleCancelRow, agendaSchedule?.monthAppointments]);

  const handleSlotReagendar = React.useCallback(
    async (target) => {
      const row = scheduleRowFromTarget(target) || (target?.agendaId ? { agenda: target } : null);
      if (!row?.agenda) return;
      const appointment = row.agenda;
      const groupFromTarget = row.groupAppointments;
      if (Array.isArray(groupFromTarget) && groupFromTarget.length > 1) {
        const grupo = excludeInactiveForReagendarGroup(groupFromTarget);
        const primary = grupo[0] || appointment;
        agendaSchedule.openReagendarModal(primary, grupo.length > 0 ? grupo : [appointment]);
        return;
      }
      try {
        const raw = await agendasApi.byDate(appointment.data);
        const mappedRows = normalizeApiList(raw)
          .map(mapAgendaDtoToDashboardRow)
          .filter(Boolean)
          .filter(isAgendaVisibleOnDashboard);
        const activePool = excludeInactiveForReagendarGroup(mappedRows);
        const resolved = resolveActionTargetFromDayAppointments(activePool, appointment);
        const grupo = resolveActionAppointments(resolved);
        const primary = getEntryPrimaryAppointment(resolved) || appointment;
        agendaSchedule.openReagendarModal(primary, grupo.length > 0 ? grupo : [appointment]);
      } catch (e) {
        console.warn('[handleSlotReagendar] Falha ao detectar grupo, abrindo reagendar individual:', e);
        agendaSchedule.openReagendarModal(appointment, [appointment]);
      }
    },
    [agendaSchedule],
  );

  const refreshPatientsAndPagedList = React.useCallback(() => {
    fetchPatientsCatalog();
    bumpPatientList();
  }, [fetchPatientsCatalog, bumpPatientList]);

  onAgendaPatientSyncRef.current = refreshPatientsAndPagedList;
  const pacienteAtual = React.useMemo(() => {
    const sCpf = String(selectedPatientCpf || '').trim();
    if (!sCpf) {
      pacienteAtualRef.current = null;
      return null;
    }
    const matchCpf = (p) => p && String(p?.cpf || '').trim() === sCpf;
    const found =
      patients.find(matchCpf) ??
      (Array.isArray(patientListItems) ? patientListItems.find(matchCpf) : null) ??
      null;
    if (found) {
      pacienteAtualRef.current = found;
      return found;
    }
    const pinned = pacienteAtualRef.current;
    if (pinned && matchCpf(pinned)) return pinned;
    pacienteAtualRef.current = null;
    return null;
  }, [patients, patientListItems, selectedPatientCpf]);

  const catalogoIdsConsulta = React.useMemo(
    () =>
      catalogoIdsDoAtendimento({
        nomeProcedimentoCatalogoId: journeyState.nomeProcedimentoCatalogoId,
        procedimentosSessao: journeyState.procedimentosSessao,
        catalogoOrigemId: catalogoOrigemRetornoId,
      }),
    [
      journeyState.nomeProcedimentoCatalogoId,
      journeyState.procedimentosSessao,
      catalogoOrigemRetornoId,
    ]
  );

  const exigirFilaTermos = !journeyState.isAgendaRetorno;

  const pfIdCatalogoAtivo = pfIdNestaSessaoParaCatalogo(
    journeyState.nomeProcedimentoCatalogoId,
    journeyState.procedimentosSessao,
  );

  const persistirPfSessao = React.useCallback((catalogoId, pfId) => {
    const cat = catalogoId != null ? String(catalogoId).trim() : '';
    const id = pfId != null ? String(pfId).trim() : '';
    if (!cat || !id) return;
    journeyState.setProcedimentosSessao((prev) => {
      const base = Array.isArray(prev) && prev.length > 0 ? prev : (procedimentosLote || []);
      return sessaoComPfDoCatalogo(base, cat, id, journeyState.activeProcedureIndex);
    });
  }, [journeyState, procedimentosLote]);

  const appendLotePfId = React.useCallback((pfId) => {
    const id = pfId != null ? String(pfId).trim() : '';
    if (!id) return;
    setLoteProcedimentosFeitosIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const validarTermosDoCatalogo = React.useCallback(
    async (catalogoIdOrIds, nomeProc, { abrirModal = true, procedimentosSessaoOverride = null } = {}) => {
      if (!exigirFilaTermos) {
        limparResolucoesTermos();
        return true;
      }
      const rawIds = Array.isArray(catalogoIdOrIds) ? catalogoIdOrIds : [catalogoIdOrIds];
      const validIds = rawIds
        .map((id) => (id != null ? String(id).trim() : ''))
        .filter((id) => id && id !== 'undefined' && id !== 'null' && UUID_REGEX_PROC.test(id));
      if (validIds.length === 0 || !pacienteAtual?.id) {
        return true;
      }
      const sessaoAtual = procedimentosSessaoOverride || journeyState.procedimentosSessao || [];
      const allPfsInSession = validIds.every((cat) => pfIdNestaSessaoParaCatalogo(cat, sessaoAtual));
      if (allPfsInSession) {
        return true;
      }
      try {
        const resolucoes = await Promise.all(
          validIds.map(async (cId) => {
            const matched = sessaoAtual.find(
              (p) => String(p.catalogoProcedimentoId || p.catalogoProcedimentoSaudeId || p.catalogoId || p.id || '') === String(cId)
            );
            const pItemId = (matched && !matched.isAvulso && matched.planejamentoItemId)
              ? String(matched.planejamentoItemId)
              : null;
            const res = await termosApi.resolver({
              pacienteId: pacienteAtual.id,
              catalogoIds: [cId],
              planejamentoItemIds: pItemId ? [pItemId] : [],
              atendimentoId: atendimentoIdConsultaRef.current || undefined,
            });
            registrarResolucaoTermos(cId, res);
            return res;
          })
        );
        // F3: o que já está assinado na consulta (releitura) não bloqueia, mesmo com a resolução ainda velha.
        const todosFaltantes = resolucoes.flatMap((r) => faltantesDoItem(r, termosDaConsultaRef.current));
        if (todosFaltantes.length > 0) {
          if (abrirModal) {
            setTermoBloqueio({
              open: true,
              nomeProcedimento: nomeProc || journeyState.nomeProcedimento || 'procedimento',
              faltantes: todosFaltantes,
            });
          }
          return false;
        }
        setTermoBloqueio((prev) => ({ ...prev, open: false }));
      } catch {
        setFalhaValidacaoTermosIds((prev) => {
          const next = new Set(prev);
          validIds.forEach((id) => next.add(id));
          return next;
        });
        /* rede: o gate do backend ainda bloqueia iniciar */
      }
      return true;
    },
    [exigirFilaTermos, pacienteAtual?.id, journeyState.nomeProcedimento, journeyState.procedimentosSessao, limparResolucoesTermos, registrarResolucaoTermos],
  );

  const resolucaoTermosPorCatalogoRef = React.useRef(resolucaoTermosPorCatalogo);
  resolucaoTermosPorCatalogoRef.current = resolucaoTermosPorCatalogo;

  const garantirTermosAntesDeIniciar = React.useCallback(
    async (catalogoId, nomeProc) => {
      const cat = catalogoId != null ? String(catalogoId).trim() : '';
      if (cat && pfIdNestaSessaoParaCatalogo(cat, journeyState.procedimentosSessao)) {
        return true;
      }
      const cached = cat ? resolucaoTermosPorCatalogoRef.current[cat] : null;
      if (cached) {
        const faltantes = faltantesDoItem(cached, termosDaConsultaRef.current);
        if (faltantes.length > 0) {
          setTermoBloqueio({
            open: true,
            nomeProcedimento: nomeProc || journeyState.nomeProcedimento || 'procedimento',
            faltantes,
          });
          return false;
        }
        return true;
      }
      return validarTermosDoCatalogo(catalogoId, nomeProc);
    },
    [validarTermosDoCatalogo, journeyState.nomeProcedimento, journeyState.procedimentosSessao]
  );

  const handleTermoAssinaturaSalva = React.useCallback(
    (assinaturaObj) => {
      if (assinaturaObj?.id && assinaturaObj.statusCodigo === 'ASSINADO') {
        setAssinaturasRealizadasIds((prev) => [...prev, assinaturaObj.id]);
        const ids =
          catalogoIdsConsulta.length > 0
            ? catalogoIdsConsulta
            : (journeyState.nomeProcedimentoCatalogoId ? [journeyState.nomeProcedimentoCatalogoId] : []);
        if (ids.length > 0) {
          void validarTermosDoCatalogo(ids, journeyState.nomeProcedimento, { abrirModal: false });
        }
      }
    },
    [catalogoIdsConsulta, journeyState.nomeProcedimentoCatalogoId, journeyState.nomeProcedimento, validarTermosDoCatalogo]
  );

  React.useEffect(() => {
    if (activeView !== 'consulta' || consultaModule !== 'procedimento') return;
    const ids =
      catalogoIdsConsulta.length > 0
        ? catalogoIdsConsulta
        : (journeyState.nomeProcedimentoCatalogoId ? [journeyState.nomeProcedimentoCatalogoId] : []);
    if (ids.length === 0) return;
    const allPfs = ids.every((cat) => pfIdNestaSessaoParaCatalogo(cat, journeyState.procedimentosSessao));
    if (allPfs) return;
    void validarTermosDoCatalogo(ids, journeyState.nomeProcedimento, { abrirModal: false });
    // Revalida ao voltar da aba Termos; o select já faz o GET na escolha.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só troca de módulo
  }, [activeView, consultaModule, catalogoIdsConsulta]);

  const vincularAssinaturasAoProcedimento = React.useCallback(
    async (pid, catalogoId = null) => {
      // Procedimentos com catálogo já têm termos consumidos atomicamente pelo backend via consumirExigidos.
      // Re-vincular todas as assinaturas da sessão roubaria termos de outros procedimentos do mesmo lote.
      if (catalogoId) return;
      if (!pid || assinaturasRealizadasIds.length === 0) return;
      const assinaturaId = assinaturasRealizadasIds[0];
      if (assinaturaId) {
        try {
          await termoAssinaturaApi.vincularProcedimento(assinaturaId, pid);
        } catch (e) {
          console.warn(`Não foi possível vincular assinatura ${assinaturaId} ao procedimento ${pid}:`, e);
        }
      }
    },
    [assinaturasRealizadasIds],
  );

  React.useEffect(() => {
    const origemId = journeyState.procedimentoFeitoOrigemId;
    const pid = pacienteAtual?.id;
    if (!origemId || !pid) {
      setCatalogoOrigemRetornoId(null);
      return undefined;
    }
    let cancelled = false;
    procedimentosApi
      .byPaciente(pid)
      .then((raw) => {
        if (cancelled) return;
        const list = Array.isArray(raw) ? raw : raw?.content ?? [];
        const pai = list.find((p) => String(p.id) === String(origemId));
        const cat = pai?.catalogoProcedimentoSaudeId;
        setCatalogoOrigemRetornoId(cat != null && String(cat).trim() ? String(cat).trim() : null);
      })
      .catch(() => {
        if (!cancelled) setCatalogoOrigemRetornoId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [journeyState.procedimentoFeitoOrigemId, pacienteAtual?.id]);

  // moved to line 683 below cameraState

  // F5b: orientações por item. Cada linha de `procedimentosSessao` tem `orient` (nula = a tela carrega o modelo),
  // `itemId` e `legado`; a tela recebe um bloco por linha e devolve a lista inteira da linha.
  const itensOrientacoes = React.useMemo(
    () => itensOrientacoesDaSessao(journeyState.procedimentosSessao),
    [journeyState.procedimentosSessao],
  );
  const { updateProcedureByIndex: atualizarLinhaDaSessao } = journeyState;
  const setOrientacoesDoItem = React.useCallback(
    (indice, lista) => atualizarLinhaDaSessao(indice, { orient: Array.isArray(lista) ? lista : [] }),
    [atualizarLinhaDaSessao],
  );
  /**
   * Decisão 7: índices (em `procedimentosSessao`) das linhas que precisam de ao menos 1 orientação marcada
   * (catálogo ou retorno, não legado) e não têm. A tela (ConsultaProcedimentoFlow/Step5Finalization) mostra a mensagem
   * por índice; o nome vem de `itensOrientacoes[indice].nome`.
   */
  const itensSemOrientacaoMarcada = React.useMemo(
    () =>
      linhasSemOrientacaoMarcada(journeyState.procedimentosSessao, { retorno: journeyState.isAgendaRetorno })
        .map((x) => x.indice),
    [journeyState.procedimentosSessao, journeyState.isAgendaRetorno],
  );
  const orientacoesOk = itensSemOrientacaoMarcada.length === 0;

  const isProcedimentoMode = currentStep === 4 || (activeView === 'consulta' && (consultaModule === 'procedimento' || consultaModule === 'retorno'));

  const cameraState = useProcedureCamera({
    currentStep,
    journeyId,
    setJourneyId: journeyState.setJourneyId,
    selectedPatientCpf,
    cpf: pacienteAtual?.cpf || '',
    setPatients,
    isProcedimentoMode,
    onLimitWarning: (msg) => toast.warning(msg),
  });

  const [retornoResultadoPhotos, setRetornoResultadoPhotos] = React.useState([]);
  const retornoPhotosCountRef = React.useRef(0);
  React.useEffect(() => {
    retornoPhotosCountRef.current = retornoResultadoPhotos.length;
  }, [retornoResultadoPhotos.length]);

  const uploadRetornoResultadoFiles = React.useCallback(async (files) => {
    const validFiles = Array.from(files || []).filter(isImageFile);
    if (!validFiles.length) return;
    const maxPhotos = cameraState.EVALUATION_PHOTO_MAX;
    const remaining = Math.max(0, maxPhotos - retornoPhotosCountRef.current);
    if (remaining <= 0) {
      toast.warning(`Limite de ${maxPhotos} fotos atingido.`);
      return;
    }
    const slice = validFiles.slice(0, remaining);
    const newEntries = slice.map((file) => ({
      url: URL.createObjectURL(file),
      blob: file,
      fileName: file.name,
      categoria: 'depois',
      meta: { categoria: 'depois' },
    }));
    retornoPhotosCountRef.current += newEntries.length;
    setRetornoResultadoPhotos((prev) => [...prev, ...newEntries].slice(0, maxPhotos));
    if (slice.length < validFiles.length) {
      toast.warning(`Foram adicionadas ${slice.length} fotos. Limite de ${maxPhotos} atingido.`);
    }
  }, [cameraState.EVALUATION_PHOTO_MAX, toast]);

  const removerFotoRetornoResultado = React.useCallback((idx) => {
    setRetornoResultadoPhotos((prev) => {
      const target = prev[idx];
      if (target?.url?.startsWith('blob:')) {
        try { URL.revokeObjectURL(target.url); } catch { /* ignore */ }
      }
      const next = prev.filter((_, i) => i !== idx);
      retornoPhotosCountRef.current = next.length;
      return next;
    });
  }, []);

  const resetRetornoResultadoPhotos = React.useCallback(() => {
    retornoPhotosCountRef.current = 0;
    setRetornoResultadoPhotos((prev) => {
      prev.forEach((ph) => {
        if (ph?.url?.startsWith('blob:')) {
          try { URL.revokeObjectURL(ph.url); } catch { /* ignore */ }
        }
      });
      return [];
    });
  }, []);

  // Reseta estado de anamnese ao trocar de paciente para evitar vazamento de draft entre pacientes
  React.useEffect(() => {
    const rawNewId = pacienteAtual?.id ?? null;
    const rawPrevId = prevJourneyPacienteIdRef.current;
    const newId = rawNewId != null ? String(rawNewId) : null;
    const prevId = rawPrevId === undefined ? undefined : (rawPrevId != null ? String(rawPrevId) : null);
    prevJourneyPacienteIdRef.current = rawNewId;
    if (prevId === undefined) return; // primeiro mount — nao resetar
    if (prevId === newId) {
      iniciandoConsultaPacienteRef.current = null;
      return; // mesmo paciente (ex: lista atualizou)
    }
    // Primeiro resolve do paciente depois de Iniciar (Agenda → consulta): não apagar agenda/catálogo/anamnese.
    if (
      prevId == null &&
      newId != null &&
      (activeView === 'consulta' || consultaModule != null)
    ) {
      iniciandoConsultaPacienteRef.current = null;
      return;
    }
    if (
      iniciandoConsultaPacienteRef.current != null &&
      newId == null &&
      (activeView === 'consulta' || consultaModule != null)
    ) {
      return;
    }
    const entrandoNaConsulta =
      iniciandoConsultaPacienteRef.current != null &&
      newId != null &&
      newId === iniciandoConsultaPacienteRef.current;
    iniciandoConsultaPacienteRef.current = null;
    journeyState.setQueixa('');
    journeyState.setExpectativas('');
    journeyState.setObservacoesAvaliacao('');
    journeyState.setStep2AnamneseDraft({
      pacienteId: rawNewId,
      fichaSelecionadaId: '',
      fichaDropdownNovo: '',
      respostas: {},
      preenchimentoAnterior: null,
      modoVisualizacao: false,
    });
    journeyState.setRespostasAnamnese({});
    journeyState.setStep2Errors({});
    journeyState.setStep2PerfilClinicoDraft(null);
    if (!entrandoNaConsulta) {
      journeyState.setObservacoesExecucao('');
      journeyState.setNomeProcedimento('');
      journeyState.setProcedimentosSessao([]);
      setProcedimentosLote([]);
      setLoteProcedimentosFeitosIds([]);
      journeyState.setAgendaId(null);
      journeyState.setAttendanceStartTime(null);
    }
    journeyState.setEvaluationAnnotatedPhotoUrl(null);
    cameraState.resetEvaluationPhotos();
    cameraState.resetProcedureCapturedPhotos();
    resetRetornoResultadoPhotos();
    cameraState.setAnamnesePhotoUrl(null);
    cameraState.setAnamnesePhotoBlob(null);
    cameraState.setAnamnesePhotoMeta(null);

    // Clear refs and state to prevent cross-patient corruption
    anamnesePreenchimentoIdRef.current = null;
    autoSaveAnamnesePromiseRef.current = null;
    pendingAnnotatedGalleryBlobsRef.current = [];
    ultimoMapaAvaliacaoRef.current = null;
    journeyState.setTermoSelecionadoId(null);
    setAssinaturasRealizadasIds([]);
    if (!entrandoNaConsulta) {
      journeyState.setJourneyPlanejamentoCtx(null);
    }
    journeyState.setProcedimentosAvaliados([]);
    journeyState.setDestinoAvaliacao(null);
    if (typeof mapaAplicacaoState?.resetMapa === 'function') {
      mapaAplicacaoState.resetMapa();
    }
    if (typeof mapaRetornoState?.resetMapa === 'function') {
      mapaRetornoState.resetMapa();
    }
    mapeamentoCaptureVistaRef.current = null;
    setPendingMapeamentoCapture(null);
    mapaAplicacaoCaptureVistaRef.current = null;
    setPendingMapaAplicacaoCapture(null);
    mapaRetornoCaptureVistaRef.current = null;
    setPendingMapaRetornoCapture(null);
    journeyState.setTermoLido(false);
    journeyState.setTermoAssinado(false);
    journeyState.setTermoAssinaturaDataUrl('');
    journeyState.setProfissionalAssinaturaDataUrl('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteAtual?.id]);

  const aoConsultaCanceladaRef = useRef(null);
  const handleConsultaCanceladaPorOutra = React.useCallback((info) => aoConsultaCanceladaRef.current?.(info), []);
  const aoConsultaEncerradaRef = useRef(null);
  const handleConsultaEncerradaEmOutroAparelho = React.useCallback(
    (info) => aoConsultaEncerradaRef.current?.(info),
    [],
  );
  const aoConsultaAbandonadaRef = useRef(null);
  const handleConsultaAbandonada = React.useCallback((info) => aoConsultaAbandonadaRef.current?.(info), []);
  /** Textos da avaliação (queixa, expectativas, observações): vão ao servidor no blur e voltam por aviso/F5. */
  const {
    queixa: queixaAvaliacao,
    expectativas: expectativasAvaliacao,
    observacoesAvaliacao,
    setQueixa: setQueixaAvaliacao,
    setExpectativas: setExpectativasAvaliacao,
    setObservacoesAvaliacao,
  } = journeyState;
  const valoresAvaliacao = React.useMemo(
    () => ({ queixa: queixaAvaliacao, expectativas: expectativasAvaliacao, observacoesAvaliacao }),
    [queixaAvaliacao, expectativasAvaliacao, observacoesAvaliacao],
  );
  const aplicarAvaliacao = React.useCallback(
    (valoresNovos) => {
      if (!valoresNovos) return;
      if (valoresNovos.queixa !== undefined) setQueixaAvaliacao(valoresNovos.queixa ?? '');
      if (valoresNovos.expectativas !== undefined) setExpectativasAvaliacao(valoresNovos.expectativas ?? '');
      if (valoresNovos.observacoesAvaliacao !== undefined) {
        setObservacoesAvaliacao(valoresNovos.observacoesAvaliacao ?? '');
      }
    },
    [setQueixaAvaliacao, setExpectativasAvaliacao, setObservacoesAvaliacao],
  );
  const opcaoAvaliacao = React.useMemo(
    () => ({ valores: valoresAvaliacao, aplicar: aplicarAvaliacao }),
    [valoresAvaliacao, aplicarAvaliacao],
  );
  const consultaServidor = useAtendimentoServidor({
    habilitado: canStartAtendimento && authSessionReady,
    orgId: orgId || null,
    userId: authState.authUser?.id ?? null,
    emConsulta: activeView === 'consulta' && consultaModule != null,
    pacienteId: pacienteAtual?.id ?? null,
    procedimentosSessao: journeyState.procedimentosSessao,
    observacoesExecucao: journeyState.observacoesExecucao,
    aparelho: journeyState,
    onCanceladaPorOutra: handleConsultaCanceladaPorOutra,
    onEncerradaEmOutroAparelho: handleConsultaEncerradaEmOutroAparelho,
    onAbandonada: handleConsultaAbandonada,
    avaliacao: opcaoAvaliacao,
    avisar: (tipo, mensagem) => toast[tipo]?.(mensagem),
  });
  const {
    trocarModulo: trocarModuloNoServidor,
    guardarAntesDeSair: guardarConsultaAntesDeSair,
    confirmarEnvios: confirmarEnviosDaConsulta,
    // F7: o encerrar espera o aparelho que ainda tem envios pendentes (409 ENVIO_PENDENTE_OUTRA_ABA).
    encerrarAguardandoOutraAba: encerrarConsultaNoServidor,
    cancelarEsperaOutraAba: cancelarEsperaEncerrar,
    alteracoesNaoEntraram,
    descartarAlteracoesNaoEntraram,
    copiarAlteracoesNaoEntraram,
    substituirPeloPlano: substituirPeloPlanoNoServidor,
  } = consultaServidor;
  /** Y9: só a escolha da pessoa grava o módulo; entradas e saídas automáticas usam setConsultaModule. */
  const trocarModuloPeloUsuario = React.useCallback(
    (modulo) => {
      setConsultaModule(modulo);
      trocarModuloNoServidor(modulo);
    },
    [trocarModuloNoServidor],
  );

  const {
    termosDaConsulta,
    salvarTermosConsulta,
    enviarAssinaturaPelaFila,
    esperarFilaAvaliacao,
  } = consultaServidor;
  termosDaConsultaRef.current = termosDaConsulta;
  atendimentoIdConsultaRef.current = consultaServidor.atual?.id ?? null;
  catalogoAtivoTermosRef.current = journeyState.nomeProcedimentoCatalogoId
    ? String(journeyState.nomeProcedimentoCatalogoId).trim()
    : null;
  /** F3: o bloqueio = resolução agregada de todos os procedimentos da consulta menos o que já está assinado. */
  const termosExecucaoBloqueio = React.useMemo(() => {
    const ids = Array.isArray(catalogoIdsConsulta) && catalogoIdsConsulta.length > 0
      ? catalogoIdsConsulta
      : (journeyState.nomeProcedimentoCatalogoId ? [String(journeyState.nomeProcedimentoCatalogoId).trim()] : []);

    const catAtivo = journeyState.nomeProcedimentoCatalogoId
      ? String(journeyState.nomeProcedimentoCatalogoId).trim()
      : (ids[0] || null);

    if (ids.length === 0) {
      return { catalogoId: catAtivo, resolucao: null };
    }

    const resolucoesValidas = ids
      .map((id) => resolucaoTermosPorCatalogo[id])
      .filter(Boolean);

    if (resolucoesValidas.length === 0) {
      return { catalogoId: catAtivo, resolucao: null };
    }

    const dedupPorId = (arr) => {
      const map = new Map();
      (arr || []).forEach((item) => {
        const id = item?.termoId || item?.id || item?.catalogoId || item?.catalogoProcedimentoSaudeId;
        if (id && !map.has(String(id))) {
          map.set(String(id), item);
        }
      });
      return Array.from(map.values());
    };

    const dedupTermosExigidos = (arr) => {
      const map = new Map();
      (arr || []).forEach((item) => {
        const id = String(item?.termoId || item?.id || '').trim();
        if (!id) return;
        if (!map.has(id)) {
          map.set(id, {
            ...item,
            catalogos: Array.isArray(item.catalogos) ? [...item.catalogos] : [],
          });
        } else {
          const existing = map.get(id);
          if (Array.isArray(item.catalogos)) {
            item.catalogos.forEach((cat) => {
              if (cat?.id && !existing.catalogos.some((c) => String(c.id) === String(cat.id))) {
                existing.catalogos.push(cat);
              }
            });
          }
          if (item.vigente) existing.vigente = true;
          if (item.assinaturaId) existing.assinaturaId = item.assinaturaId;
          if (item.assinadoEm && !existing.assinadoEm) existing.assinadoEm = item.assinadoEm;
        }
      });
      return Array.from(map.values());
    };

    const termosObrigatorios = dedupPorId(resolucoesValidas.flatMap((r) => r.termosObrigatorios || []));
    const faltantes = dedupPorId(resolucoesValidas.flatMap((r) => faltantesDoItem(r, termosDaConsulta)));
    const termosExigidos = dedupTermosExigidos(resolucoesValidas.flatMap((r) => r.termosExigidos || []));
    const consentimentosVigentes = dedupPorId(resolucoesValidas.flatMap((r) => r.consentimentosVigentes || []));
    const procedimentos = dedupPorId(resolucoesValidas.flatMap((r) => r.procedimentos || []));
    const procedimentosSemVinculo = dedupPorId(resolucoesValidas.flatMap((r) => r.procedimentosSemVinculo || []));

    const resolucaoAgregada = {
      termosObrigatorios,
      faltantes,
      termosExigidos,
      consentimentosVigentes,
      procedimentos,
      procedimentosSemVinculo,
      totalObrigatorios: termosObrigatorios.length,
      totalFaltantes: faltantes.length,
    };

    return { catalogoId: catAtivo, resolucao: resolucaoAgregada };
  }, [catalogoIdsConsulta, resolucaoTermosPorCatalogo, termosDaConsulta, journeyState.nomeProcedimentoCatalogoId]);
  const execucaoBloqueadaPorTermos = bloqueioExecucaoTermos({
    resolucao: termosExecucaoBloqueio.resolucao,
    pfIdNestaSessao: pfIdCatalogoAtivo,
  });
  const termosValidando = React.useMemo(() => {
    if (journeyState.isAgendaRetorno || !pacienteAtual?.id) return false;
    const ids = Array.isArray(catalogoIdsConsulta) && catalogoIdsConsulta.length > 0
      ? catalogoIdsConsulta
      : (journeyState.nomeProcedimentoCatalogoId ? [String(journeyState.nomeProcedimentoCatalogoId).trim()] : []);
    const uuids = ids.filter((id) => UUID_REGEX_PROC.test(id));
    if (uuids.length === 0) return false;
    return uuids.some(
      (id) =>
        !pfIdNestaSessaoParaCatalogo(id, journeyState.procedimentosSessao) &&
        !(id in resolucaoTermosPorCatalogo) &&
        !falhaValidacaoTermosIds.has(id),
    );
  }, [
    journeyState.isAgendaRetorno,
    pacienteAtual?.id,
    catalogoIdsConsulta,
    journeyState.nomeProcedimentoCatalogoId,
    journeyState.procedimentosSessao,
    resolucaoTermosPorCatalogo,
    falhaValidacaoTermosIds,
  ]);
  const resetProcedureFotoCategoria = cameraState.setProcedureFotoCategoria;
  React.useEffect(() => {
    resetProcedureFotoCategoria(GALERIA_CATEGORIA.ANTES);
  }, [consultaModule, resetProcedureFotoCategoria]);

  /**
   * F3: a ordem da sessão segue a `ordem` do servidor (mesclarSessao). Se a mescla reordenou as linhas sem a pessoa
   * trocar de aba, o índice ativo acompanha o item (itemId), não a posição.
   */
  const itemAtivoRef = React.useRef({ itemId: null, indice: journeyState.activeProcedureIndex });
  React.useEffect(() => {
    const sessao = journeyState.procedimentosSessao;
    const indice = journeyState.activeProcedureIndex;
    const anterior = itemAtivoRef.current;
    const itemIdAtual = Array.isArray(sessao) ? sessao[indice]?.itemId ?? null : null;
    if (anterior.indice === indice && anterior.itemId && itemIdAtual !== anterior.itemId && Array.isArray(sessao)) {
      const novo = sessao.findIndex((l) => l?.itemId === anterior.itemId);
      if (novo >= 0 && novo !== indice) {
        journeyState.setActiveProcedureIndex(novo);
        itemAtivoRef.current = { itemId: anterior.itemId, indice: novo };
        return;
      }
    }
    const alvo = indiceAtivoSemMarcador(sessao, indice);
    if (alvo !== indice) {
      journeyState.setActiveProcedureIndex(alvo);
      itemAtivoRef.current = { itemId: sessao[alvo]?.itemId ?? null, indice: alvo };
      return;
    }
    itemAtivoRef.current = { itemId: itemIdAtual, indice };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só a sessão e o índice
  }, [journeyState.procedimentosSessao, journeyState.activeProcedureIndex]);

  /** Termos da consulta: restaura do servidor sem eco e grava só o que difere. */
  const { gravarEstadoTermos } = useTermosConsulta({
    termosDaConsulta,
    salvarTermosConsulta,
    journeyState,
  });

  const consultaAtualServidor = consultaServidor.atual;
  const consultaDasFotos =
    activeView === 'consulta' &&
      consultaModule != null &&
      consultaAtualServidor &&
      pacienteAtual?.id != null &&
      String(consultaAtualServidor.pacienteId) === String(pacienteAtual.id)
      ? consultaAtualServidor
      : null;
  /** Etapa 3: o encerrar vai pela rota única, com a consulta da tela no servidor; sem ela, nada é gravado. */
  const consultaEncerraNoServidor = Boolean(consultaDasFotos?.id);
  /** Consulta de A aberta no servidor com o perfil/tela de B: nenhuma gravação desta tela pode sair. */
  const consultaDeOutroPaciente =
    activeView === 'consulta' && ehConsultaDeOutroPaciente(consultaAtualServidor, pacienteAtual);
  const agendaPrincipalRetorno =
    String(consultaDasFotos?.tipoProcedimentoCodigo || '').toLowerCase() === 'retorno'
      ? (consultaDasFotos?.agendaPrincipalId ?? null)
      : null;
  const {
    onCampoAvaliacaoBlur,
    onObservacaoExecucaoBlur,
    preenchimentoAnamneseId: preenchimentoAnamneseDaConsulta,
  } = consultaServidor;
  /** Com consulta na tela, o preenchimento da anamnese é o do servidor (criado no blur dos textos). */
  React.useEffect(() => {
    if (consultaEncerraNoServidor && preenchimentoAnamneseDaConsulta) {
      anamnesePreenchimentoIdRef.current = String(preenchimentoAnamneseDaConsulta);
    }
  }, [consultaEncerraNoServidor, preenchimentoAnamneseDaConsulta]);
  /**
   * Espera a fila de envio da avaliação (PATCH dos textos) antes de concluir. Com consulta ativa,
   * se o servidor devolveu o preenchimento e o ref está vazio, preenche o ref antes de decidir PUT/POST.
   * Retorna false (com aviso) enquanto a fila ainda não terminou.
   */
  const aguardarFilaDaAvaliacao = React.useCallback(async () => {
    if (!consultaEncerraNoServidor || typeof esperarFilaAvaliacao !== 'function') return true;
    const r = await esperarFilaAvaliacao();
    if (r?.ok === false) {
      toast.error('Aguarde: ainda enviando a avaliação…');
      return false;
    }
    if (r?.preenchimentoAnamneseId && !anamnesePreenchimentoIdRef.current) {
      anamnesePreenchimentoIdRef.current = String(r.preenchimentoAnamneseId);
    }
    return true;
  }, [consultaEncerraNoServidor, esperarFilaAvaliacao, toast]);
  const itemDoProcedimentoAtivo = React.useMemo(() => {
    const itens = consultaAtualServidor?.itens;
    if (!Array.isArray(itens) || itens.length === 0) return null;
    const sessao = Array.isArray(journeyState.procedimentosSessao) ? journeyState.procedimentosSessao : [];
    const mapaItens = mapearItensDaSessao(sessao, itens);
    const idxAtivo = journeyState.activeProcedureIndex ?? 0;
    const linhaAtiva = sessao[idxAtivo];
    const linhaAtivaValida = linhaAtiva && !linhaAtiva.nomeSoDeTela && !ehLinhaConsultaSemCatalogo(linhaAtiva) && (
      linhaAtiva.catalogoProcedimentoSaudeId || linhaAtiva.nomeProcedimentoCatalogoId || linhaAtiva.catalogoId || linhaAtiva.planejamentoItemId || (linhaAtiva.nomeProcedimento && !ehRotuloDeTela(linhaAtiva.nomeProcedimento))
    );
    if (linhaAtivaValida && mapaItens[idxAtivo]) {
      return mapaItens[idxAtivo];
    }
    const idxPrimeiroValido = sessao.findIndex((p) => p && !p.nomeSoDeTela && !ehLinhaConsultaSemCatalogo(p) && (
      p.catalogoProcedimentoSaudeId || p.nomeProcedimentoCatalogoId || p.catalogoId || p.planejamentoItemId || (p.nomeProcedimento && !ehRotuloDeTela(p.nomeProcedimento))
    ));
    if (idxPrimeiroValido >= 0 && mapaItens[idxPrimeiroValido]) {
      return mapaItens[idxPrimeiroValido];
    }
    const fallbackAtivo = (linhaAtiva && (linhaAtiva.nomeSoDeTela || ehLinhaConsultaSemCatalogo(linhaAtiva)))
      ? null
      : mapaItens[idxAtivo];
    const somenteVazioOuConsulta =
      sessao.length > 0 && sessao.every((p) => !p || p.nomeSoDeTela || ehLinhaConsultaSemCatalogo(p));
    if (somenteVazioOuConsulta) {
      return (linhaAtiva && !ehLinhaConsultaSemCatalogo(linhaAtiva) && linhaAtiva.agendaId)
        ? (mapaItens[idxAtivo] ?? null)
        : null;
    }
    return fallbackAtivo ?? itens.find((it) => it?.catalogoProcedimentoSaudeId || it?.planejamentoItemId)?.id ?? mapaItens[idxAtivo] ?? itens[0]?.id ?? null;
  }, [journeyState.procedimentosSessao, consultaAtualServidor?.itens, journeyState.activeProcedureIndex]);
  const avisarErroFoto = React.useCallback((mensagem) => toast.error(mensagem), [toast]);
  const envioFotos = useEnvioFotosConsulta({
    consulta: consultaDasFotos,
    roleUserId: roleUserId || null,
    fotosAvaliacao: cameraState.evaluationCapturedPhotos,
    fotosProcedimento: cameraState.procedureCapturedPhotos,
    procedimentosSessao: journeyState.procedimentosSessao,
    itemDoProcedimentoAtivo,
    aparelho: {
      setEvaluationCapturedPhotos: cameraState.setEvaluationCapturedPhotos,
      setProcedureCapturedPhotos: cameraState.setProcedureCapturedPhotos,
      setProcedimentosSessao: journeyState.setProcedimentosSessao,
    },
    avisarErro: avisarErroFoto,
  });
  const {
    fotoRemovida,
    fotoAnotada,
    aguardarPendentes: aguardarFotosPendentes,
    obterFotoId: obterFotoIdConsulta,
  } = envioFotos;
  const listaPidsRetorno = React.useMemo(() => {
    return (journeyState.procedimentosSessao || [])
      .flatMap((p) => [p.id, p.procedimentoFeitoId, p.procedimentoFeitoOrigemId])
      .filter(Boolean)
      .map(String);
  }, [journeyState.procedimentosSessao]);
  const { aguardarMapa: aguardarMapaRascunho } = useMapaRascunhoAutosave({
    consulta: consultaDasFotos,
    itemId: itemDoProcedimentoAtivo,
    mapaState: mapaAplicacaoState,
    roleUserId: roleUserId || null,
    avisarErro: avisarErroFoto,
    invalidCatIds: listaPidsRetorno,
  });
  const itemDoRetornoAtivo = React.useMemo(() => {
    const itens = consultaAtualServidor?.itens || [];
    return (
      itens.find((i) => String(i.agendaTipoProcedimentoCodigo || '').toLowerCase() === 'retorno')?.id ||
      mapearItensDaSessao(journeyState.procedimentosSessao, itens)[0] ||
      itens[0]?.id ||
      null
    );
  }, [consultaAtualServidor?.itens, journeyState.procedimentosSessao]);
  const { aguardarMapa: aguardarMapaRetorno } = useMapaRascunhoAutosave({
    consulta: consultaDasFotos,
    itemId: itemDoRetornoAtivo,
    mapaState: mapaRetornoState,
    roleUserId: roleUserId || null,
    avisarErro: avisarErroFoto,
    invalidCatIds: listaPidsRetorno,
  });
  const removerFotoAvaliacao = React.useCallback(
    (idx) => {
      fotoRemovida(cameraState.evaluationCapturedPhotos[idx]);
      cameraState.removeEvaluationPhoto(idx);
    },
    [fotoRemovida, cameraState],
  );
  const removerFotoProcedimento = React.useCallback(
    (idx) => {
      fotoRemovida(cameraState.procedureCapturedPhotos[idx]);
      cameraState.removeProcedurePhoto(idx);
    },
    [fotoRemovida, cameraState],
  );
  /**
   * F1: o editor chama `await onAnnotatedCaptureSaved({ index, blob, newUrl })`. A foto na lista só é trocada depois
   * de o servidor aceitar o arquivo (`{ estado: 'salva', arquivoAtualizadoEm }`) ou de a anotação ficar pendente
   * (`{ estado: 'pendente' }`); se o PUT falhar, a Promise rejeita e nada muda na lista (o editor avisa).
   */
  const salvarFotoProcedimentoAnotada = React.useCallback(
    async ({ index, newUrl, blob }) => {
      const r = await fotoAnotada(cameraState.procedureCapturedPhotos[index], blob, 'procedimento');
      cameraState.replaceProcedureCapturedPhotoAt(index, {
        url: newUrl,
        blob,
        meta: r?.arquivoAtualizadoEm ? { arquivoAtualizadoEm: r.arquivoAtualizadoEm } : undefined,
      });
      journeyState.setImageSrc(newUrl);
      journeyState.setPaths([]);
      return r;
    },
    [fotoAnotada, cameraState, journeyState],
  );


  /** F1: URL de reserva do arquivo no servidor para o editor carregar a foto (`?v=` pela versão que a foto conhece). */
  const urlArquivoReservaDaFoto = React.useCallback(
    (photo) => urlDeReservaDaFoto(pacienteAtual?.id, photo?.meta?.fotoId, photo?.meta?.arquivoAtualizadoEm),
    [pacienteAtual?.id],
  );

  const irParaTermosFaltantes = React.useCallback(
    ({ termoId, termoIds, nomeProcedimento }) => {
      const ids = Array.isArray(termoIds) ? termoIds.map(String).filter(Boolean) : [];
      if (ids.length) journeyState.setTermosPendentesIds(ids);
      setTermoFocoId(termoId || ids[0] || null);
      setTermoBloqueio((prev) => ({
        ...prev,
        open: false,
        nomeProcedimento: nomeProcedimento || prev.nomeProcedimento,
      }));
      if (activeView === 'consulta') trocarModuloPeloUsuario('termos');
    },
    [activeView, journeyState, trocarModuloPeloUsuario]
  );

  const handleIrParaTermosGate = React.useCallback(
    (focoId) => {
      irParaTermosFaltantes({
        termoId: typeof focoId === 'string' ? focoId : idsFilaExigida(termosExecucaoBloqueio.resolucao)[0],
        termoIds: idsFilaExigida(termosExecucaoBloqueio.resolucao),
        nomeProcedimento: journeyState.nomeProcedimento,
      });
      if (activeView !== 'consulta') {
        setCurrentStep(3);
      }
    },
    [activeView, irParaTermosFaltantes, journeyState.nomeProcedimento, setCurrentStep, termosExecucaoBloqueio.resolucao],
  );

  const handleSelectCapturedPhoto = (idx) => {
    const photo = cameraState.evaluationCapturedPhotos[idx];
    if (!photo?.url) return;

    cameraState.setEvaluationSelectedPhotoIndex(idx);
    journeyState.setImageSrc(photo.url);
    journeyState.setPaths([]);
    journeyState.setEvaluationAnnotatedPhotoUrl(null);
  };

  /** Preserva foto limpa original e dados vetoriais de marcação/procedimentos */
  const handleAnnotatedCaptureSaved = ({
    index,
    newUrl,
    blob,
    cleanBlob,
    cleanUrl,
    procedimentosMapeados,
    pontos,
    isAnnotated,
    destinoAvaliacao,
    mapaId,
    planejamentoId,
    planejamentoItemId,
    fotoId,
    isAvulso,
  }) => {
    if (destinoAvaliacao) {
      journeyState.setDestinoAvaliacao(destinoAvaliacao);
    }
    const targetIdx = Number.isInteger(index) && index >= 0 ? index : 0;
    const prevPh = (cameraState.evaluationCapturedPhotos || [])[targetIdx] || {};
    const resolvedCleanBlob = cleanBlob || prevPh?.cleanBlob || prevPh?.blob || blob || null;
    const resolvedCleanUrl = cleanUrl || prevPh?.cleanUrl || prevPh?.url || newUrl || null;
    const resolvedMapaId = mapaId || prevPh?.mapaId || null;
    const resolvedPlanId =
      destinoAvaliacao === 'avulso'
        ? null
        : (planejamentoId ||
          prevPh?.planejamentoId ||
          journeyState.journeyPlanejamentoCtx?.id ||
          journeyState.journeyPlanejamentoCtx?.planejamentoId ||
          null);
    const resolvedPlanItemId = destinoAvaliacao === 'avulso' ? null : (planejamentoItemId || prevPh?.planejamentoItemId || null);

    if (resolvedMapaId) {
      ultimoMapaAvaliacaoRef.current = {
        mapaId: resolvedMapaId,
        planejamentoId: resolvedPlanId,
        planejamentoItemId: resolvedPlanItemId,
      };
    }

    cameraState.replaceEvaluationCapturedPhotoAt(targetIdx, {
      ...prevPh,
      url: resolvedCleanUrl,
      blob: resolvedCleanBlob,
      cleanBlob: resolvedCleanBlob,
      cleanUrl: resolvedCleanUrl,
      fotoId: fotoId || prevPh?.fotoId || prevPh?.meta?.fotoId || null,
      isAvulso: Boolean(isAvulso ?? (destinoAvaliacao === 'avulso')),
      destinoAvaliacao: destinoAvaliacao || prevPh?.destinoAvaliacao || null,
      meta: { ...(prevPh?.meta || {}), ...(fotoId ? { fotoId } : {}) },
      pontos: pontos || prevPh?.pontos || [],
      mapaOverlay: {
        pontos: pontos || prevPh?.pontos || [],
        marcacoes: pontos || prevPh?.pontos || [],
        procedimentos: procedimentosMapeados || prevPh?.procedimentosMapeados || [],
        planejamentoId: resolvedPlanId,
        planejamentoItemId: resolvedPlanItemId,
      },
      procedimentosMapeados: procedimentosMapeados || prevPh?.procedimentosMapeados || [],
      isAnnotated: isAnnotated ?? true,
      mapaId: resolvedMapaId,
      planejamentoId: resolvedPlanId,
      planejamentoItemId: resolvedPlanItemId,
    });
    cameraState.setAnamnesePhotoUrl(resolvedCleanUrl);
    cameraState.setAnamnesePhotoBlob(resolvedCleanBlob);
    journeyState.setImageSrc(resolvedCleanUrl);
    journeyState.setPaths([]);
    if (Array.isArray(procedimentosMapeados) && procedimentosMapeados.length > 0) {
      const procsValidos = procedimentosMapeados
        .filter((p) => isRealUuid(p.catalogoProcedimentoSaudeId || p.catalogoId || p.nomeProcedimentoCatalogoId))
        .map((p) => ({
          ...p,
          catalogoProcedimentoSaudeId: p.catalogoProcedimentoSaudeId || p.catalogoId || p.nomeProcedimentoCatalogoId || null,
        }));
      journeyState.setProcedimentosAvaliados(procsValidos);

      if (destinoAvaliacao === 'plano' || resolvedPlanId) {
        const itemMap = {};
        const itensEnriquecidos = [];
        procedimentosMapeados.forEach((p) => {
          const cid = String(p.catalogoProcedimentoSaudeId || p.catalogoId || p.nomeProcedimentoCatalogoId || '').trim();
          const piId = p.planejamentoItemId ? String(p.planejamentoItemId).trim() : null;
          if (cid && piId) {
            itemMap[cid] = piId;
            itensEnriquecidos.push({
              ...p,
              id: piId,
              planejamentoItemId: piId,
              catalogoNome: p.nomeProcedimento || p.nome || '',
              nome: p.nomeProcedimento || p.nome || '',
            });
          }
        });
        if (Object.keys(itemMap).length > 0) {
          journeyState.setJourneyPlanejamentoCtx((prev) => ({
            planejamentoId: resolvedPlanId || prev?.planejamentoId || null,
            titulo: prev?.titulo || 'Plano de Tratamento',
            itemIdByCatalogo: { ...(prev?.itemIdByCatalogo || {}), ...itemMap },
            procedimentosComPontos: prev?.procedimentosComPontos || [],
            itens: [...(prev?.itens || []), ...itensEnriquecidos],
          }));

          journeyState.setProcedimentosSessao((prev) => {
            if (!Array.isArray(prev) || prev.length === 0) return prev;
            return prev.map((linha) => {
              const cid = String(linha?.catalogoProcedimentoSaudeId || linha?.nomeProcedimentoCatalogoId || linha?.catalogoId || '').trim();
              if (cid && itemMap[cid] && (!linha?.planejamentoItemId || destinoAvaliacao === 'plano') && (destinoAvaliacao === 'plano' || !linha?.isAvulso)) {
                return {
                  ...linha,
                  planejamentoItemId: itemMap[cid],
                  ...(destinoAvaliacao === 'plano' ? { isAvulso: false } : {}),
                };
              }
              return linha;
            });
          });
        }
      }
    }

    if (pacienteAtual?.id && (destinoAvaliacao === 'plano' || resolvedPlanId)) {
      void recarregarPlanosDoPaciente(pacienteAtual.id);
    }
  };

  const procedimentosIniciaisAvaliacao = React.useMemo(() => {
    const activePhoto =
      photoAnnotationIndex != null
        ? (cameraState.evaluationCapturedPhotos || [])[photoAnnotationIndex]
        : null;
    const procsFoto = activePhoto?.procedimentosMapeados || activePhoto?.mapaOverlay?.procedimentos;
    if (Array.isArray(procsFoto) && procsFoto.length > 0) {
      return procsFoto.map((p) => ({
        id: p.id || p.catalogoProcedimentoSaudeId || p.catalogoId,
        catalogoProcedimentoSaudeId: p.catalogoProcedimentoSaudeId || p.catalogoId || null,
        nome: p.nomeProcedimento || p.catalogoNome || p.nome || 'Procedimento',
        corHex: p.corHex || p.cor || null,
        unidadeMedida: p.unidadeMedida || 'un',
        planejamentoItemId: p.planejamentoItemId || null,
      }));
    }

    if (Array.isArray(journeyState.procedimentosSessao) && journeyState.procedimentosSessao.length > 0) {
      const validos = journeyState.procedimentosSessao
        .filter((p) => {
          if (p?.nomeSoDeTela === true) return false;
          const cid = p?.catalogoProcedimentoSaudeId || p?.catalogoId || p?.nomeProcedimentoCatalogoId;
          const n = String(p?.procedimentoNome || p?.nomeProcedimento || p?.nome || p?.catalogoNome || '').trim();
          if (!cid && ehRotuloDeTela(n)) return false;
          return n && n.toLowerCase() !== 'procedimento';
        })
        .map((p) => ({
          ...p,
          id: p.id || p.catalogoProcedimentoSaudeId || p.catalogoId,
          catalogoProcedimentoSaudeId: p.catalogoProcedimentoSaudeId || p.catalogoId || null,
          nome: p.procedimentoNome || p.nomeProcedimento || p.nome || p.catalogoNome || 'Procedimento',
          corHex: p.corHex || p.cor || null,
          unidadeMedida: p.unidadeMedida || 'un',
          planejamentoItemId: p.planejamentoItemId || null,
        }));
      if (validos.length > 0) return validos;
    }
    const nomeProc = String(journeyState.nomeProcedimento || '').trim();
    if (journeyState.nomeProcedimentoCatalogoId && nomeProc && nomeProc.toLowerCase() !== 'procedimento') {
      return [
        {
          id: journeyState.nomeProcedimentoCatalogoId,
          catalogoProcedimentoSaudeId: journeyState.nomeProcedimentoCatalogoId,
          nome: nomeProc,
          planejamentoItemId: journeyState.planejamentoItemId || null,
        },
      ];
    }
    return [];
  }, [
    photoAnnotationIndex,
    cameraState.evaluationCapturedPhotos,
    journeyState.procedimentosSessao,
    journeyState.nomeProcedimentoCatalogoId,
    journeyState.nomeProcedimento,
    journeyState.planejamentoItemId,
  ]);

  const planoContextoAvaliacao = journeyState.journeyPlanejamentoCtx || null;

  const handleConfirmProcedurePhoto = () => {
    const skipMapeamentoCapture =
      activeView === 'consulta' && consultaModule === 'avaliacao';

    if (currentStep === 2 && mapeamentoCaptureVistaRef.current && !skipMapeamentoCapture) {
      const vista = mapeamentoCaptureVistaRef.current;
      const blob = cameraState.photoPreviewBlob;
      if (blob) {
        setPendingMapeamentoCapture({ vista, blob });
      }
      mapeamentoCaptureVistaRef.current = null;
      cameraState.closePhotoModal();
      return;
    }

    if (
      (execucaoBloqueadaPorTermos || termosValidando) &&
      ((activeView === 'consulta' && consultaModule === 'procedimento') ||
        (activeView === 'jornada' && currentStep === 4))
    ) {
      cameraState.setCameraError("Há termo pendente: a foto não será guardada. Assine o termo ou toque em Cancelar para descartar.");
      return;
    }

    if (currentStep === 4 && mapaAplicacaoCaptureVistaRef.current) {
      const vista = mapaAplicacaoCaptureVistaRef.current;
      const blob = cameraState.photoPreviewBlob;
      if (blob) {
        setPendingMapaAplicacaoCapture({ vista, blob });
      }
      mapaAplicacaoCaptureVistaRef.current = null;
      cameraState.closePhotoModal();
      return;
    }

    const isConsultaProcedimento =
      activeView === 'consulta' && consultaModule === 'procedimento';
    if (isConsultaProcedimento && mapaAplicacaoCaptureVistaRef.current) {
      const vista = mapaAplicacaoCaptureVistaRef.current;
      const blob = cameraState.photoPreviewBlob;
      if (blob) {
        setPendingMapaAplicacaoCapture({ vista, blob });
      }
      mapaAplicacaoCaptureVistaRef.current = null;
      cameraState.closePhotoModal();
      return;
    }

    const isConsultaRetorno = activeView === 'consulta' && consultaModule === 'retorno';
    if (isConsultaRetorno && mapaRetornoCaptureVistaRef.current) {
      const vista = mapaRetornoCaptureVistaRef.current;
      const blob = cameraState.photoPreviewBlob;
      if (blob) {
        setPendingMapaRetornoCapture({ vista, blob });
      }
      mapaRetornoCaptureVistaRef.current = null;
      cameraState.closePhotoModal();
      return;
    }

    const previewUrl = cameraState.photoPreviewUrl;
    cameraState.confirmPhoto();

    if (previewUrl) {
      journeyState.setImageSrc(previewUrl);
      journeyState.setPaths([]);
      journeyState.setEvaluationAnnotatedPhotoUrl(null);
    }
  };

  const handlePrepareMapeamentoCapture = React.useCallback((vistaCodigo) => {
    mapeamentoCaptureVistaRef.current = vistaCodigo;
  }, []);

  const handlePrepareMapaAplicacaoCapture = React.useCallback((vistaCodigo) => {
    mapaAplicacaoCaptureVistaRef.current = vistaCodigo;
  }, []);

  const handlePrepareMapaRetornoCapture = React.useCallback((vistaCodigo) => {
    mapaRetornoCaptureVistaRef.current = vistaCodigo;
  }, []);

  const resolvePlanejamentoItemId = React.useCallback(
    (catalogoId) => {
      const cat = catalogoId != null ? String(catalogoId).trim() : '';
      if (!cat) return null;
      const ctx = journeyState.journeyPlanejamentoCtx;
      return ctx?.itemIdByCatalogo?.[cat] ?? null;
    },
    [journeyState.journeyPlanejamentoCtx],
  );

  const recarregarPlanosDoPaciente = React.useCallback(
    async (pacienteId) => {
      const pid = pacienteId || pacienteAtual?.id;
      if (!pid) return;
      try {
        const rawPlanos = await planejamentosApi.listarPorPaciente(pid);
        const planosRaw = normalizeListaPlanos(rawPlanos);
        const planos = enriquecerPlanosComCatalogo(planosRaw, catalogoProcedimentosOptions);
        const planosAtivos = planos.filter((p) => {
          const st = String(p.statusCodigo || '').toLowerCase();
          return st === 'ativo' || st === 'em_andamento' || st === 'aberto';
        });
        if (planosAtivos.length > 0) {
          const todosItens = [];
          const itemMap = {};
          planosAtivos.forEach((plano) => {
            (plano.itens || []).forEach((it) => {
              const catId = it.catalogoId || it.catalogoProcedimentoSaudeId;
              if (catId && it.id) {
                itemMap[String(catId)] = String(it.id);
                todosItens.push({
                  ...it,
                  planejamentoItemId: it.id,
                  planoId: plano.id,
                  planoTitulo: plano.observacao || 'Plano de Tratamento',
                  catalogoNome: it.catalogoNome || it.nomeProcedimento || it.nome || '',
                  nomeProcedimento: it.nomeProcedimento || it.catalogoNome || it.nome || '',
                  nome: it.nome || it.nomeProcedimento || it.catalogoNome || '',
                });
              }
            });
          });
          journeyState.setJourneyPlanejamentoCtx((prev) => ({
            planejamentoId: planosAtivos[0]?.id || null,
            titulo: planosAtivos[0]?.observacao || 'Plano de Tratamento',
            itemIdByCatalogo: itemMap,
            procedimentosComPontos: prev?.procedimentosComPontos || [],
            itens: todosItens,
          }));
        } else {
          journeyState.setJourneyPlanejamentoCtx(null);
        }
      } catch (err) {
        console.warn('[recarregarPlanosDoPaciente] Erro ao carregar planos do paciente:', err);
      }
    },
    [pacienteAtual?.id, catalogoProcedimentosOptions, journeyState.setJourneyPlanejamentoCtx],
  );

  React.useEffect(() => {
    if (activeView === 'consulta' && pacienteAtual?.id) {
      void recarregarPlanosDoPaciente(pacienteAtual.id);
    }
  }, [activeView, consultaModule, pacienteAtual?.id, recarregarPlanosDoPaciente]);

  const [fotosAvaliacaoPlano, setFotosAvaliacaoPlano] = React.useState([]);

  React.useEffect(() => {
    let cancel = false;
    const pid = pacienteAtual?.id;
    const isProc =
      (activeView === 'consulta' && (consultaModule === 'procedimento' || consultaModule === 'avaliacao' || consultaModule === 'hub')) ||
      (activeView === 'jornada' && currentStep >= 4);

    if (isProc && pid) {
      pacientesGaleriaApi
        .list(pid)
        .then((resp) => {
          if (cancel) return;
          const itens = Array.isArray(resp) ? resp : resp?.itens || resp?.fotos || [];
          const currentAtendId = consultaServidor.atual?.id || atendimentoIdConsultaRef.current;

          const filtradas = itens
            .filter((f) => ehFotoReferenciaAvaliacao(f, currentAtendId))
            .map((f) => ({
              ...f,
              id: f.id || f.fotoId,
              fotoId: f.fotoId || f.id,
              url: f.url,
              cleanUrl: f.cleanUrl || f.url,
              pontos: f.pontos || f.mapaOverlay?.pontos || [],
              mapaOverlay: f.mapaOverlay || (f.pontos ? { pontos: f.pontos } : null),
            }));

          // Deduplicação inteligente de fotos de avaliação por mapaId_angulo ou url/id
          const deduplicadasMap = new Map();
          for (const f of filtradas) {
            const mapaId = f.mapaOverlay?.mapaId || f.mapaOverlay?.id || f.mapaId;
            const angulo = f.anguloFotoCodigo || f.angulo || f.mapaOverlay?.anguloFotoCodigo || 'frontal';
            const chave = mapaId ? `mapa_${mapaId}_${angulo}` : `foto_${f.fotoId || f.id || f.url}`;
            deduplicadasMap.set(chave, f);
          }
          setFotosAvaliacaoPlano(Array.from(deduplicadasMap.values()));
        })
        .catch((err) => {
          if (!cancel) {
            console.warn('[AppRefactored] Erro ao carregar fotos de avaliação da galeria:', err);
          }
        });
    } else {
      setFotosAvaliacaoPlano([]);
    }
    return () => {
      cancel = true;
    };
  }, [activeView, consultaModule, currentStep, pacienteAtual?.id, consultaServidor.atual?.id]);

  const fotosAvaliacaoParaProcedimento = React.useMemo(() => {
    const daSessao = cameraState.evaluationCapturedPhotos || [];
    if (daSessao.length > 0) return daSessao;
    return fotosAvaliacaoPlano;
  }, [cameraState.evaluationCapturedPhotos, fotosAvaliacaoPlano]);

  const openProcedurePhotoAnnotation = React.useCallback(
    (idx) => {
      const list = cameraState.procedureCapturedPhotos || [];
      const ph = list[idx];
      if (!ph?.url) return;
      setPhotoAnnotationScope('procedure');
      setPhotoAnnotationIndex(idx);
      journeyState.setImageSrc(ph.url);
      journeyState.setPaths([]);
      journeyState.setEvaluationAnnotatedPhotoUrl(null);
    },
    [cameraState.procedureCapturedPhotos, journeyState]
  );

  const openEvaluationPhotoAnnotationFromSummary = React.useCallback(
    (idx) => {
      const list = cameraState.evaluationCapturedPhotos || [];
      const ph = list[idx];
      if (!ph?.url) return;
      setPhotoAnnotationScope('evaluation');
      setPhotoAnnotationIndex(idx);
      cameraState.setEvaluationSelectedPhotoIndex(idx);
      journeyState.setImageSrc(ph.url);
      journeyState.setPaths([]);
      journeyState.setEvaluationAnnotatedPhotoUrl(null);
    },
    [cameraState.evaluationCapturedPhotos, cameraState, journeyState]
  );

  const openEvaluationPhotoAnnotationForConsulta = React.useCallback(
    (idx) => {
      journeyState.setShowPointNumbers(false);
      openEvaluationPhotoAnnotationFromSummary(idx);
    },
    [journeyState, openEvaluationPhotoAnnotationFromSummary]
  );

  // ── Guard de alterações não salvas no Horário de Atendimento ───────────────
  const [isDirtyHorarios, setIsDirtyHorarios] = React.useState(false);
  const [isDirtyFicha, setIsDirtyFicha] = React.useState(false);
  // Guarda só na tela de Configurações; POP (voltar/avançar) ou navegação com state.guarda (irParaTela com guarda).
  const [isDirtyEquipe, setIsDirtyEquipe] = React.useState(false);
  const guardaConfigAtiva = (isDirtyHorarios || isDirtyFicha) && activeView === 'configuracoes';
  React.useEffect(() => {
    if (!guardaConfigAtiva) return;
    travar('config');
    return () => liberar('config');
  }, [guardaConfigAtiva]);
  const guardaEquipeAtiva = isDirtyEquipe && activeView === 'gestao-equipe';
  React.useEffect(() => {
    if (!guardaEquipeAtiva) return;
    travar('equipe');
    return () => liberar('equipe');
  }, [guardaEquipeAtiva]);
  const bloqueio = useBlocker(({ currentLocation, nextLocation, historyAction }) =>
    ((isDirtyHorarios || isDirtyFicha) && activeView === 'configuracoes' &&
    (nextLocation.state?.guarda === true || historyAction === 'POP')) ||
    (isDirtyEquipe && activeView === 'gestao-equipe' && currentLocation.pathname !== nextLocation.pathname &&
      nextLocation.state?.semGuarda !== true));

  React.useEffect(() => {
    if (activeView !== 'consulta' || !journeyState.isAgendaRetorno) return;
    if (consultaModule === 'procedimento') {
      setConsultaModule('retorno');
    }
  }, [activeView, consultaModule, journeyState.isAgendaRetorno]);

  // Troca de seção (ou volta ao hub com null) empilha no histórico, com a guarda de alteração não salva.
  const irParaSecao = React.useCallback((id) => {
    const destino = caminhos.configuracoes(id ?? undefined);
    // Mesmo endereço: troca a entrada em vez de empilhar repetida (a guarda continua valendo).
    navigate(destino, { state: { guarda: true }, replace: destino === location.pathname });
  }, [navigate, location.pathname]);

  const onOpenClinicaSettings = React.useCallback(() => {
    if (!canSeeConfig) return;
    navigate(caminhos.configuracoes('clinica'));
  }, [canSeeConfig, navigate]);

  const onOpenPerfilSettings = React.useCallback(() => {
    navigate(caminhos.configuracoes('perfil'));
  }, [navigate]);

  React.useEffect(() => {
    const needsJourneyTermos =
      activeView === 'jornada' || (activeView === 'consulta' && consultaModule === 'termos');
    // @deprecated — activeView === 'jornada' legado; consulta + termos é o caminho novo.
    if (!needsJourneyTermos) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const raw = await termosApi.list();
        if (cancelled) return;
        const list = normalizeTermosList(raw).filter(isTermoAtivoRow);
        const first = list[0];
        setJourneyTermoTitulo(first ? String(first.titulo ?? first.title ?? '').trim() : '');
        setJourneyTermoConteudo(first ? String(first.conteudo ?? first.content ?? '').trim() : '');
      } catch {
        if (!cancelled) {
          setJourneyTermoTitulo('');
          setJourneyTermoConteudo('');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeView, consultaModule]);

  React.useEffect(() => {
    if (!authSessionReady) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const perfilRes = await fetch(resolveApiUrl('/api/v1/perfil'), {
          credentials: 'include',
          headers: { ...(await authHeadersForFetch({ needsOrg: false })) },
        });
        if (cancelled) return;
        if (perfilRes.ok) {
          const p = await perfilRes.json().catch(() => ({}));
          setPerfilInfo({
            nomeCompleto: String(p?.nomeCompleto ?? p?.nome_completo ?? '').trim(),
            apelido: String(p?.apelido ?? '').trim(),
            fotoUrl: String(p?.fotoUrl ?? p?.foto_url ?? '').trim(),
            cpf: String(p?.cpf ?? '').trim(),
            crm: String(p?.crm ?? '').trim(),
            telefone: String(p?.telefone ?? '').trim(),
          });
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authSessionReady, orgId]);

  const recarregarClinicaInfo = React.useCallback(async () => {
    if (orgId !== clinicaOrgIdRef.current) return;
    const generation = ++recarregarClinicaGenerationRef.current;
    const isCurrent = () => generation === recarregarClinicaGenerationRef.current
      && orgId === clinicaOrgIdRef.current;
    if (!orgId || !authSessionReady) return;
    try {
      const headers = await authHeadersForFetch({ needsOrg: true });
      if (!isCurrent()) return;
      const clinicaRes = await fetch(resolveApiUrl('/api/v1/clinica'), {
        credentials: 'include',
        headers: { ...headers, 'X-Org-Id': orgId },
      });
      if (!clinicaRes.ok) throw new Error('Não foi possível carregar a clínica');
      {
        const c = await clinicaRes.json();
        if (!isCurrent()) return;
        if (c?.id && String(c.id) !== String(orgId)) throw new Error('Organização divergente');
        const nomeClinica = c?.nome || c?.nomeFantasia || c?.nome_fantasia || '';
        const logoRaw = c?.logoUrl ?? c?.logo_url;
        const logoUrl = typeof logoRaw === 'string' ? logoRaw.trim() : '';

        let endCompleto = String(c?.enderecoLogradouro ?? c?.endereco ?? c?.logradouro ?? '').trim();
        if (c?.enderecoNumero) endCompleto += `, ${c.enderecoNumero}`;
        if (c?.enderecoCidade) endCompleto += ` - ${c.enderecoCidade}`;
        if (c?.enderecoEstado) endCompleto += `/${c.enderecoEstado}`;

        setClinicaInfo((prev) => ({
          ...prev,
          orgId,
          ...(nomeClinica ? { nome: String(nomeClinica).trim() } : {}),
          ...(logoUrl ? { logoUrl } : {}),
          endereco: endCompleto,
          telefone: String(c?.telefone ?? c?.celular ?? '').trim(),
          cnpj: String(c?.cnpj ?? '').trim(),
          slug: String(c?.slug ?? '').trim(),
          anamnesePadraoId: c?.anamnesePadraoId ?? null,
        }));
      }
    } catch {
      /* ignore */
    }
  }, [orgId, authSessionReady]);

  React.useEffect(() => {
    void recarregarClinicaInfo();
    return () => { recarregarClinicaGenerationRef.current += 1; };
  }, [recarregarClinicaInfo]);

  const handleDisponibilidadeInvalidate = React.useCallback((options) => {
    if (options?.scope === 'all') void recarregarClinicaInfo();
    return agendaSchedule.invalidateDisponibilidade(options);
  }, [agendaSchedule, recarregarClinicaInfo]);

  React.useEffect(() => {
    if (!isLoggedIn) {
      setPerfilInfo({ nomeCompleto: '', apelido: '', fotoUrl: '' });
    }
  }, [isLoggedIn]);

  const updatePatientByCpf = (cpfKey, updater) => {
    const key = String(cpfKey || '').trim();
    if (!key) return;
    setPatients((prev) =>
      prev.map((p) => {
        const patientCpf = String(p?.cpf || '').trim();
        if (patientCpf !== key) return p;
        return typeof updater === 'function' ? updater(p) : { ...p, ...updater };
      })
    );
  };

  const entrarNaConsulta = (patient, options = {}) => {
    const cpf = patient.cpf != null && String(patient.cpf).trim() !== '' ? patient.cpf : null;
    const cpfKey = cpf != null ? String(cpf).trim() : '';
    const todayIso = hojeDaClinica(fusoClinica);
    const isSameDayResume =
      !options.forceNewSession &&
      consultaModule !== null &&
      cpfKey !== '' &&
      cpfKey === String(selectedPatientCpf || '').trim() &&
      journeyProcedureDateIso === todayIso;
    const wantsRetorno =
      options.isAgendaRetorno === true ||
      String(options.tipoProcedimentoCodigo || '').toLowerCase() === 'retorno';

    cameraState.closePhotoModal();

    if (!isSameDayResume) {
      const hasLote = Array.isArray(options.lote) && options.lote.length > 0;
      if (hasLote) {
        const seenAg = new Set();
        const seenCat = new Set();
        const loteValido = options.lote.filter((p) => {
          // Item do servidor (itemId) nunca é descartado: todos os itens entram na tela.
          if (p?.itemId != null && String(p.itemId).trim() !== '') return true;
          const nome = String(p?.procedimentoNome || p?.nomeProcedimento || p?.nome || '').trim();
          const isPlaceholder = !nome || /^Procedimento\s*\d*$/i.test(nome);
          const cid = p?.catalogoProcedimentoSaudeId || p?.catalogoId;
          const cidKey = cid != null && String(cid).trim() !== '' ? String(cid).trim() : null;
          const agKey = p?.agendaId != null && String(p.agendaId).trim() !== '' ? String(p.agendaId).trim() : null;
          if (!cidKey && (isPlaceholder || !nome)) return false;
          if (agKey && seenAg.has(agKey)) return false;
          if (cidKey && seenCat.has(cidKey)) return false;
          if (agKey) seenAg.add(agKey);
          if (cidKey) seenCat.add(cidKey);
          return true;
        });
        const loteNormalizado = criarLoteProcedimentosSessao(loteValido);
        setProcedimentosLote(loteNormalizado);
        journeyState.setProcedimentosSessao(loteNormalizado);
        journeyState.setActiveProcedureIndex(0);
      } else if (!options.fromAgendaSlot) {
        setProcedimentosLote([]);
        journeyState.setProcedimentosSessao([]);
        journeyState.setActiveProcedureIndex(0);
      }
      // Limpa IDs de procedimentos da sessão anterior para evitar duplicações no prontuário
      setLoteProcedimentosFeitosIds([]);
      journeyState.setObservacoesExecucao('');
      clearTermosJornadaState(journeyState);
      limparResolucoesTermos();

      /* Evita ERR_FILE_NOT_FOUND em blob: após reset — canvas ainda apontava para URLs revogadas. */
      revokeBlobUrlIfAny(journeyState.evaluationAnnotatedPhotoUrl);
      journeyState.setEvaluationAnnotatedPhotoUrl(null);
      revokeBlobUrlIfAny(journeyState.imageSrc);
      journeyState.setImageSrc(null);
      journeyState.setPaths([]);

      cameraState.resetEvaluationPhotos();
      cameraState.resetProcedureCapturedPhotos();

      /* ProcedureCameraWidget usa anamnesePhotoUrl na miniatura — mesmo blob das fotos confirmadas. */
      revokeBlobUrlIfAny(cameraState.anamnesePhotoUrl);
      cameraState.setAnamnesePhotoUrl(null);
      cameraState.setAnamnesePhotoBlob(null);
      cameraState.setAnamnesePhotoMeta(null);

      if (cpfKey) {
        setPatients((prev) =>
          prev.map((p) => {
            if (String(p?.cpf || '').trim() !== cpfKey) return p;
            const photos = Array.isArray(p.evaluationCapturedPhotos) ? p.evaluationCapturedPhotos : [];
            photos.forEach((ph) => revokeBlobUrlIfAny(ph?.url));
            revokeBlobUrlIfAny(p.evaluationAnnotatedPhotoUrl);
            return {
              ...p,
              evaluationCapturedPhotos: [],
              evaluationSelectedPhotoIndex: null,
              evaluationAnnotatedPhotoUrl: null,
            };
          })
        );
      }
    }

    const hidratarJourneyPlanejamentoCtx = (opts, { merge } = { merge: true }) => {
      const map = itemIdByCatalogoFromAttendanceOptions(opts);
      if (!merge) {
        journeyState.setJourneyPlanejamentoCtx(
          Object.keys(map).length > 0
            ? { planejamentoId: null, itemIdByCatalogo: map, procedimentosComPontos: [] }
            : null
        );
        return;
      }
      if (Object.keys(map).length === 0) return;
      journeyState.setJourneyPlanejamentoCtx((prev) => ({
        planejamentoId: prev?.planejamentoId ?? null,
        itemIdByCatalogo: { ...(prev?.itemIdByCatalogo || {}), ...map },
        procedimentosComPontos: Array.isArray(prev?.procedimentosComPontos)
          ? prev.procedimentosComPontos
          : [],
      }));
    };

    if (
      patient?.id != null &&
      String(prevJourneyPacienteIdRef.current ?? '') !== String(patient.id)
    ) {
      iniciandoConsultaPacienteRef.current = String(patient.id);
    }
    setSelectedPatientCpf(cpf);
    if (!isSameDayResume) {
      setJourneyProcedureDateIso(todayIso);
      const nomeAgenda =
        (options.procedimentoNome != null && String(options.procedimentoNome).trim() !== '')
          ? String(options.procedimentoNome).trim()
          : (options.lote?.[0]?.procedimentoNome ? String(options.lote[0].procedimentoNome).trim() : '');
      const catAgenda =
        (options.catalogoProcedimentoSaudeId != null && String(options.catalogoProcedimentoSaudeId).trim() !== '')
          ? String(options.catalogoProcedimentoSaudeId).trim()
          : (options.lote?.[0]?.catalogoProcedimentoSaudeId ? String(options.lote[0].catalogoProcedimentoSaudeId).trim() : null);
      journeyState.setNomeProcedimentoCatalogoId(catAgenda);
      // B-42 F3: linha de agenda sem catálogo leva a marca de nome só de tela; o nome da agenda não a tira.
      journeyState.setProcedimentosSessao(marcarNomesDeTela);
      journeyState.setNomeProcedimento(nomeAgenda, { manterMarca: true });
      journeyState.setAgendaId(options.agendaId ?? null);
      journeyState.setAttendanceStartTime(inicioAoEntrarNaConsulta({
        retomadaNoMesmoDia: false,
        retorno: wantsRetorno,
        consultaDoServidor: options.consultaDoServidor,
        agoraIso: getGuaranteedIso(),
      }));
      journeyState.setTipoAtendimento(wantsRetorno ? 'retorno' : 'consulta');
      const origemIdResolvidoPre =
        options.procedimentoFeitoOrigemId ??
        options.consultaDoServidor?.procedimentoFeitoOrigemId ??
        options.lote?.[0]?.procedimentoFeitoOrigemId ??
        null;
      journeyState.setProcedimentoFeitoOrigemId(
        origemIdResolvidoPre != null ? String(origemIdResolvidoPre) : null,
      );
      hidratarJourneyPlanejamentoCtx(options, { merge: false });
      if (wantsRetorno) {
        journeyState.setRetornoAvaliacao({ satisfacao: null, simetria: '', dor: null });
        journeyState.setHouveRetoque(false);
      }
    } else {
      const nomeAgenda = options.procedimentoNome != null ? String(options.procedimentoNome).trim() : '';
      const catAgenda =
        options.catalogoProcedimentoSaudeId != null && String(options.catalogoProcedimentoSaudeId).trim() !== ''
          ? String(options.catalogoProcedimentoSaudeId).trim()
          : null;
      if (options.agendaId != null) journeyState.setAgendaId(options.agendaId ?? null);
      if (catAgenda) journeyState.setNomeProcedimentoCatalogoId(catAgenda);
      journeyState.setProcedimentosSessao(marcarNomesDeTela);
      if (nomeAgenda) journeyState.setNomeProcedimento(nomeAgenda, { manterMarca: true });
      hidratarJourneyPlanejamentoCtx(options, { merge: true });
      if (wantsRetorno) {
        if (Array.isArray(options.loteDaAgenda) && options.loteDaAgenda.length > 0) {
          setProcedimentosLote(options.loteDaAgenda);
          journeyState.setProcedimentosSessao(options.loteDaAgenda);
          journeyState.setActiveProcedureIndex(0);
        }
        journeyState.setAttendanceStartTime(inicioAoEntrarNaConsulta({
          retomadaNoMesmoDia: true,
          retorno: true,
          consultaDoServidor: options.consultaDoServidor,
          agoraIso: getGuaranteedIso(),
        }));
        journeyState.setTipoAtendimento('retorno');
        const origemIdResolvidoRet =
          options.procedimentoFeitoOrigemId ??
          options.consultaDoServidor?.procedimentoFeitoOrigemId ??
          options.lote?.[0]?.procedimentoFeitoOrigemId ??
          null;
        journeyState.setProcedimentoFeitoOrigemId(
          origemIdResolvidoRet != null ? String(origemIdResolvidoRet) : null,
        );
        journeyState.setRetornoAvaliacao({ satisfacao: null, simetria: '', dor: null });
        journeyState.setHouveRetoque(false);
      }
    }
    if (patient?.id) {
      void recarregarPlanosDoPaciente(patient.id);
    }
    const mod = wantsRetorno
      ? (options.initialModule ?? 'hub')
      : (options.initialModule ?? LEGACY_STEP_TO_MODULE[options.initialStep] ?? 'hub');
    setConsultaModule(mod);
    navigate(caminhos.consulta(), { replace: activeView === 'consulta', flushSync: true });
    setAlertasClinicosRefreshKey((n) => n + 1);
  };

  /**
   * C1: abre (ou retoma) a consulta no servidor antes de mudar a tela; se o servidor recusar, nada muda.
   * `options.consultaDoServidor` (barra do topo e "Voltar à consulta") entra numa consulta que já existe, sem gravar.
   * `options.loteDaAgenda` só vale depois que o servidor aceitou.
   */
  const abrindoConsultaRef = React.useRef(false);
  const handleStartAttendance = async (patient, options = {}) => {
    if (!patient) return;
    if (options.consultaDoServidor) {
      consultaServidor.adotar(options.consultaDoServidor);
      entrarNaConsulta(patient, options);
      return;
    }
    // Clique duplo em Iniciar: um segundo abrir duplicaria o pedido do primeiro.
    if (abrindoConsultaRef.current) {
      toast.info('Aguarde: ainda estamos abrindo o atendimento anterior.');
      return;
    }
    abrindoConsultaRef.current = true;
    const wantsRetorno =
      options.isAgendaRetorno === true ||
      String(options.tipoProcedimentoCodigo || '').toLowerCase() === 'retorno';
    const lote = Array.isArray(options.loteDaAgenda) ? options.loteDaAgenda
      : Array.isArray(options.lote) ? options.lote : [];
    const agendaIds = [...new Set([...lote.map((l) => l?.agendaId), options.agendaId].filter(Boolean).map(String))];
    const catalogo = options.catalogoProcedimentoSaudeId != null && String(options.catalogoProcedimentoSaudeId).trim() !== ''
      ? String(options.catalogoProcedimentoSaudeId).trim()
      : null;
    const modulo = wantsRetorno
      ? (options.initialModule ?? 'hub')
      : (options.initialModule ?? LEGACY_STEP_TO_MODULE[options.initialStep] ?? 'hub');
    let dto;
    try {
      dto = await consultaServidor.abrir({
        pacienteId: patient.id,
        agendaIds,
        agendaClicadaId: options.agendaId ?? null,
        catalogoProcedimentoSaudeId: catalogo ?? null,
        planejamentoItemId: options.planejamentoItemId ?? options.lote?.[0]?.planejamentoItemId ?? null,
        nomeLivre: catalogo ? null : (String(options.procedimentoNome || '').trim() || null),
        tipoProcedimentoCodigo: wantsRetorno ? 'retorno' : null,
        procedimentoFeitoOrigemId: options.procedimentoFeitoOrigemId ?? null,
        modulo,
      });
    } catch (err) {
      toast.error(getApiErrorToastMessage(err, 'Não foi possível iniciar o atendimento.'));
      return;
    } finally {
      abrindoConsultaRef.current = false;
    }
    const { loteDaAgenda, lote: loteOriginal, ...restoSemLote } = options;
    let loteAplicado = null;
    if (Array.isArray(loteDaAgenda)) {
      const seenAg = new Set();
      const seenCat = new Set();
      loteAplicado = criarLoteProcedimentosSessao(
        loteDaAgenda.filter((p) => {
          const agKey = p?.agendaId != null && String(p.agendaId).trim() !== '' ? String(p.agendaId).trim() : null;
          const cid = p?.catalogoProcedimentoSaudeId || p?.catalogoId;
          const cidKey = cid != null && String(cid).trim() !== '' ? String(cid).trim() : null;
          if (agKey && seenAg.has(agKey)) return false;
          if (cidKey && seenCat.has(cidKey)) return false;
          if (agKey) seenAg.add(agKey);
          if (cidKey) seenCat.add(cidKey);
          return true;
        }),
      );
      setProcedimentosLote(loteAplicado);
      journeyState.setProcedimentosSessao(loteAplicado);
      journeyState.setActiveProcedureIndex(0);
    }
    const opcoesEntrar = Array.isArray(loteDaAgenda)
      ? {
          ...restoSemLote,
          ...(loteAplicado && loteAplicado.length > 0 ? { lote: loteAplicado } : {}),
          consultaDoServidor: dto,
        }
      : {
          ...restoSemLote,
          ...(loteOriginal !== undefined ? { lote: loteOriginal } : {}),
          consultaDoServidor: dto,
        };
    entrarNaConsulta(patient, opcoesEntrar);
    const anterior = dto.consultaAnteriorFechada;
    if (anterior) {
      toast.info(
        `A consulta anterior de ${anterior.profissionalNome || 'outra profissional'} com ${anterior.pacienteNome || patient.nome || 'o paciente'} foi fechada. Tudo o que foi registrado continua salvo.`,
      );
    }
  };

  const handleIniciarRetornoAvulso = React.useCallback(() => {
    if (!pacienteAtual?.id) return;
    setRetornoAvulsoPickerOpen(true);
  }, [pacienteAtual?.id]);

  const handleRetornoAvulsoPaiEscolhido = React.useCallback(
    (procedimentosOrigem) => {
      if (!pacienteAtual?.id || !roleUserId) return;
      setRetornoAvulsoPickerOpen(false);
      if (consultaDeOutroPaciente) {
        toast.error(AVISO_CONSULTA_DE_OUTRO_PACIENTE);
        return;
      }

      const items = Array.isArray(procedimentosOrigem)
        ? procedimentosOrigem
        : [procedimentosOrigem].filter(Boolean);
      if (!items.length) return;

      const primeiro = items[0];
      const primeiroId = String(primeiro?.id || primeiro || '').trim();
      if (!primeiroId) return;

      const loteValido = items.map((it, idx) => {
        const itId = String(it?.id || it || '').trim();
        const nome = it?.nome || it?.catalogoNome || `Retorno ${idx + 1}`;
        const catId = it?.catalogoProcedimentoSaudeId || it?.catalogoId || null;
        const planItemId = it?.planejamentoItemId ? String(it.planejamentoItemId).trim() : null;
        const planoId = it?.planoId ? String(it.planoId).trim() : null;
        return {
          id: null,
          procedimentoFeitoOrigemId: itId,
          catalogoProcedimentoSaudeId: catId,
          catalogoId: catId,
          planejamentoItemId: planItemId,
          planoId,
          nome,
          tipoProcedimentoCodigo: 'retorno',
        };
      });

      const loteDaAgenda = criarLoteProcedimentosSessao(loteValido);

      handleStartAttendance(pacienteAtual, {
        agendaId: null,
        isAgendaRetorno: true,
        tipoProcedimentoCodigo: 'retorno',
        procedimentoFeitoOrigemId: primeiroId,
        planoId: primeiro?.planoId || null,
        fromAgendaSlot: false,
        initialModule: 'retorno',
        loteDaAgenda,
      });
    },
    [consultaDeOutroPaciente, handleStartAttendance, pacienteAtual, roleUserId, toast],
  );

  // O CPF nunca vai no endereço: acha o id do paciente pelo CPF.
  const caminhoPerfilPorCpf = React.useCallback((cpf, aba) => {
    const alvo = String(cpf || '').replace(/\D/g, '');
    const achado = alvo && [...patients, ...(patientListItems || []), pacienteAtual].find(
      (p) => p?.id != null && String(p.cpf || '').replace(/\D/g, '') === alvo);
    return achado ? caminhos.paciente(achado.id, aba) : caminhos.pacientes();
  }, [patients, patientListItems, pacienteAtual]);

  const onSairConsulta = React.useCallback(() => {
    retornoAntecipadoRef.current = null;
    const sCpf = String(selectedPatientCpf || pacienteAtual?.cpf || '').trim();
    navigate(caminhoPerfilPorCpf(sCpf, 'avulsos'), { flushSync: true, replace: true });
    setConsultaModule(null);

    refreshPatientsAndPagedList();

    if (sCpf) {
      setSelectedPatientCpf(sCpf);
    }
  }, [
    navigate,
    caminhoPerfilPorCpf,
    journeyState,
    selectedPatientCpf,
    pacienteAtual?.cpf,
    setSelectedPatientCpf,
    refreshPatientsAndPagedList,
  ]);

  const emConsultaNaTela = activeView === 'consulta' && consultaModule != null;
  React.useEffect(() => {
    if (activeView !== 'consulta' && consultaModule == null) {
      iniciandoConsultaPacienteRef.current = null;
    }
  }, [activeView, consultaModule]);
  React.useEffect(() => {
    onCanalAvisos?.({ orgId: orgId || null, ativo: canalAvisosAtivo, emConsulta: emConsultaNaTela });
  }, [onCanalAvisos, orgId, canalAvisosAtivo, emConsultaNaTela]);
  React.useEffect(() => {
    if (!emConsultaNaTela) return;
    travar('consulta');
    const soltar = segurarEntreAbas(CONSULTA_ENTRE_ABAS);
    return () => { liberar('consulta'); soltar(); };
  }, [emConsultaNaTela]);
  // F7: saiu da consulta com o encerrar esperando outro aparelho: cancela a espera (idempotente com o do hook).
  React.useEffect(() => {
    if (!emConsultaNaTela) cancelarEsperaEncerrar();
  }, [emConsultaNaTela, cancelarEsperaEncerrar]);
  React.useEffect(() => {
    aoConsultaCanceladaRef.current = ({ pacienteNome, profissionalNome }) => {
      if (emConsultaNaTela) onSairConsulta();
      toast.info(
        `Sua consulta com ${pacienteNome || 'o paciente'} foi fechada porque ${profissionalNome || 'outra profissional'} iniciou um atendimento. Tudo o que foi registrado continua salvo.`,
      );
    };
  }, [emConsultaNaTela, onSairConsulta, toast]);
  // Encerrada por abandono (sem resposta ao aviso de 4 h): o que não chegou ao servidor se perde, na tela ou fora dela. Com a tela na consulta,
  // volta ao perfil e avisa quantas alterações deste aparelho não chegaram; fora da tela, descarta sem aviso.
  React.useEffect(() => {
    aoConsultaAbandonadaRef.current = ({ pendentes, descartarPendentes }) => {
      if (emConsultaNaTela) {
        onSairConsulta();
        toast.warning(textoDaConsultaAbandonada(pendentes));
      }
      descartarPendentes();
    };
  }, [emConsultaNaTela, onSairConsulta, toast]);

  /**
   * Entra numa consulta que já existe no servidor (atalho e "Voltar à consulta"): detalhe, paciente e a mesma entrada
   * de sempre. Abandonada conta como fechada: recarrega a barra e não entra ("Iniciar" começa uma nova).
   */
  const entrarNaConsultaDoServidor = async (resumo) => {
    const dto = await consultaServidor.detalhe(resumo.id);
    if (!dto?.id || consultaFechada(dto)) {
      consultaServidor.recarregarMinhas();
      toast.error(dto?.status === 'abandonado'
        ? TEXTO_ABANDONADA_USE_INICIAR
        : 'Não foi possível abrir a consulta. Ela pode ter sido encerrada.');
      return false;
    }
    const cpf = String(dto.pacienteCpf || '').trim();
    let paciente = patients.find((p) => String(p?.id || '') === String(dto.pacienteId))
      ?? (cpf ? patients.find((p) => String(p?.cpf || '').trim() === cpf) : null);
    if (!paciente) {
      const p = await pacientesApi.get(dto.pacienteId);
      paciente = mapBackendPatient(p, { fuso: fusoClinica, hojeIso: hojeDaClinica(fusoClinica) });
      if (!paciente) {
        toast.error('Paciente da consulta não foi encontrado.');
        return false;
      }
      const chave = String(paciente.cpf || '').trim();
      setPatients((prev) => (prev.some((x) => String(x?.cpf || '').trim() === chave) ? prev : [...prev, paciente]));
    }
    await handleStartAttendance(paciente, opcoesParaEntrar(dto));
    return true;
  };

  const entrarNaConsultaDoServidorRef = useRef(entrarNaConsultaDoServidor);
  React.useEffect(() => {
    entrarNaConsultaDoServidorRef.current = entrarNaConsultaDoServidor;
  });
  const { minhas: minhasConsultas, minhasCarregadas } = consultaServidor;

  /** Devolve a Promise (o atalho trava até ela fechar); `false` ou exceção vira aviso e a Promise ainda assim fecha. */
  const handleAtalhoEntrar = async (resumo) => {
    try {
      return await entrarNaConsultaDoServidor(resumo);
    } catch (err) {
      toast.error(getApiErrorToastMessage(err, 'Não foi possível abrir a consulta.'));
      return false;
    }
  };

  /** "Voltar à consulta" (quem abriu): entra na consulta que já existe, sem chamar o abrir nem religar agendas. */
  const handleVoltarConsulta = React.useCallback((atendimentoId) => {
    if (!atendimentoId) return;
    entrarNaConsultaDoServidorRef.current({ id: atendimentoId }).catch((err) => {
      toast.error(getApiErrorToastMessage(err, 'Não foi possível abrir a consulta.'));
    });
  }, [toast]);

  /**
   * B-42 F2: entre os cards de hoje do paciente com agenda ativa e não iniciada: o em andamento, senão o passado
   * mais recente, senão o próximo; o lote leva só as linhas desse card. Nenhum → `{}` (sem agenda).
   */
  const handleAtalhoEscolherPaciente = (paciente) => {
    const card = cardDoAtalho(
      kpiState.entradasHoje,
      paciente?.id,
      nowComparableDateTimeClinica(fusoClinica, getGuaranteedNow().getTime()),
    );
    const primeira = card?.primeira ?? null;
    if (!primeira) {
      handleAgendaStartAttendance(paciente, {});
      return;
    }
    const lote = loteDasLinhas(card.linhas);
    handleAgendaStartAttendance(paciente, {
      procedimentoNome: primeira.procedimentoNome,
      agendaId: primeira.agendaId || primeira.id,
      catalogoProcedimentoSaudeId: primeira.catalogoProcedimentoSaudeId || '',
      data: primeira.data,
      horaInicio: primeira.horaInicio,
      fromAgendaSlot: true,
      tipoProcedimentoCodigo: primeira.tipoProcedimentoCodigo ?? primeira.rawSlot?.tipoProcedimentoCodigo ?? '',
      procedimentoFeitoOrigemId: primeira.procedimentoFeitoOrigemId ?? primeira.rawSlot?.procedimentoFeitoOrigemId ?? null,
      isAgendaRetorno:
        String(primeira.tipoProcedimentoCodigo ?? primeira.rawSlot?.tipoProcedimentoCodigo ?? '').toLowerCase() === 'retorno',
      planejamentoItemId: primeira.planejamentoItemId ?? null,
      lote,
    });
  };

  const requestEncerrarConsulta = React.useCallback(() => {
    setEncerrarConsultaOpen(true);
  }, []);

  const cancelEncerrarConsulta = React.useCallback(() => {
    setEncerrarConsultaOpen(false);
  }, []);

  const autoSaveAnamneseSilently = React.useCallback(async () => {
    // Lê pacienteAtual e roleUserId via closure, mas le o REF em runtime (não via closure)
    // para garantir que sempre vemos o ID mais recente, mesmo em closures capturadas anteriormente.
    // Com consulta na tela, queixa/expectativas vão ao servidor no blur (onCampoAvaliacaoBlur) e o
    // preenchimento nasce lá; aqui não há POST/PATCH.
    if (consultaEncerraNoServidor || consultaDeOutroPaciente) return;
    const pacienteId = pacienteAtual?.id;
    const uid = roleUserId;
    if (!pacienteId || !uid) return;
    if (!journeyState.queixa?.trim() && !journeyState.expectativas?.trim()) return;

    // Se já existe uma promise de save em andamento (ex: onBlur disparou e encerramento chama simultaneamente),
    // aguardamos ela terminar antes de decidir se precisamos criar ou atualizar.
    if (autoSaveAnamnesePromiseRef.current) {
      try {
        await autoSaveAnamnesePromiseRef.current;
      } catch {
        // Ignora — vamos tentar salvar de novo abaixo se necessário
      }
    }

    // Após aguardar qualquer promise anterior, verificamos novamente o ref.
    // Se o onBlur já criou o registro e populou o ref, basta fazer PATCH.
    // Lemos o ref AGORA (runtime), não via closure capturada.
    const existingId = anamnesePreenchimentoIdRef.current;

    const observacoes = [
      journeyState.queixa?.trim() ? `Queixa: ${journeyState.queixa.trim()}` : '',
      journeyState.expectativas?.trim() ? `. Expectativas: ${journeyState.expectativas.trim()}` : '',
    ].join('').trim();

    const savePromise = (async () => {
      try {
        if (existingId) {
          // Registro já existe — só atualiza
          await anamneseApi.atualizarObservacoesAnamnese(pacienteId, existingId, observacoes);
        } else {
          // Ainda não existe — cria
          const fichaId =
            journeyState.step2AnamneseDraft?.fichaSelecionadaId ||
            journeyState.step2AnamneseDraft?.fichaDropdownNovo ||
            '';
          let anamneseId = fichaId;
          if (!anamneseId) {
            const fichaBasica = await anamneseApi.getFichaBasica();
            anamneseId = fichaBasica?.id ?? fichaBasica?.anamneseId;
          }
          if (!anamneseId) return;

          const created = await anamneseApi.createPaciente(pacienteId, uid, {
            anamneseId,
            observacoes,
            respostas: [],
          });
          const pid = created?.id ?? created?.preenchimentoId;
          if (pid != null && pid !== '') {
            anamnesePreenchimentoIdRef.current = String(pid);
          }
        }
      } catch (err) {
        console.warn('[AutoSave] Falha ao salvar anamnese no encerramento/blur:', err?.message);
        throw err;
      }
    })();

    autoSaveAnamnesePromiseRef.current = savePromise;
    try {
      await savePromise;
    } finally {
      if (autoSaveAnamnesePromiseRef.current === savePromise) {
        autoSaveAnamnesePromiseRef.current = null;
      }
    }
  }, [
    consultaEncerraNoServidor,
    consultaDeOutroPaciente,
    journeyState.queixa,
    journeyState.expectativas,
    journeyState.step2AnamneseDraft,
    pacienteAtual?.id,
    roleUserId,
  ]);

  const autoSaveProcedimentoSilently = React.useCallback(async (observacoes) => {
    const obs = String(observacoes || '').trim();
    if (!obs || !loteProcedimentosFeitosIds?.length) return;
    try {
      for (const pid of loteProcedimentosFeitosIds.filter(Boolean)) {
        await procedimentosApi.atualizarObservacao(pid, obs);
      }
    } catch (err) {
      console.warn('[AutoSave] Falha ao salvar observações no encerramento:', err?.message);
    }
  }, [loteProcedimentosFeitosIds]);


  const closeIniciarTolModal = React.useCallback(() => {
    setIniciarTolModal(null);
    setIniciarTolAdiantarSubmitting(false);
  }, []);

  const handleAgendaStartAttendance = (patient, options = {}) => {
    if (!patient) return;
    const agendaId = options?.agendaId;
    const fromSlot = options?.fromAgendaSlot === true;
    const dataRaw = options?.data;
    const horaRaw = options?.horaInicio;
    // C1: o lote só é aplicado depois que o servidor aceitar o abrir (handleStartAttendance).
    let loteDaAgenda = [];
    if (Array.isArray(options?.lote) && options.lote.length > 0) {
      const loteValido = options.lote.filter((p) => {
        const nome = String(p.procedimentoNome || p.nomeProcedimento || p.nome || '').trim();
        const isPlaceholder = !nome || /^Procedimento\s*\d*$/i.test(nome);
        const cid = p.catalogoProcedimentoSaudeId || p.catalogoId;
        return Boolean((cid && String(cid).trim()) || (!isPlaceholder && nome));
      });
      loteDaAgenda = criarLoteProcedimentosSessao(loteValido);
    } else if (fromSlot && agendaId && dataRaw) {
      // B-42 F2: sem lote do card, só a agenda clicada (nunca o dia inteiro do paciente).
      loteDaAgenda = criarLoteProcedimentosSessao(loteDasLinhas([options]));
    }
    const opt = { ...(options || {}), loteDaAgenda };
    const proceedDirect = () => {
      handleStartAttendance(patient, opt);
    };

    if (
      !fromSlot ||
      !agendaId ||
      dataRaw == null ||
      String(dataRaw).trim() === '' ||
      horaRaw == null ||
      String(horaRaw).trim() === ''
    ) {
      proceedDirect();
      return;
    }

    if (toDateKey(dataRaw) !== toDateKey(agendaSchedule.todayIso)) {
      proceedDirect();
      return;
    }

    const avaliacao = avaliarInicioAgendamento({
      dataIso: dataRaw,
      hora: horaRaw,
      fuso: fusoClinica,
      agoraMs: getGuaranteedNow().getTime(),
    });
    if (avaliacao.acao === 'invalido') {
      toast.error('Horário do agendamento inválido.');
      return;
    }
    if (avaliacao.acao === 'direto') {
      proceedDirect();
      return;
    }

    const { acao, ...textos } = avaliacao;
    setIniciarTolModal({
      variant: acao,
      patient,
      options: opt,
      ...textos,
    });
  };

  const handleIniciarTolAdvanceNow = async () => {
    const m = iniciarTolModal;
    if (!m || m.variant !== 'early' || !m.options?.agendaId) return;
    setIniciarTolAdiantarSubmitting(true);
    try {
      // Preserva o horário agendado oficial (ex: 19:00) sem alterar a horaInicio na tb_agenda
      closeIniciarTolModal();
      handleStartAttendance(m.patient, m.options);
    } catch {
      toast.error('Não foi possível iniciar o atendimento.');
      closeIniciarTolModal();
    } finally {
      setIniciarTolAdiantarSubmitting(false);
    }
  };

  const onCancelJourney = React.useCallback(() => {
    setCurrentStep(1);
    navigate(caminhos.pacientes());
  }, [setCurrentStep, navigate]);

  const handleCreatePatientFromPatients = () => {
    navigate(caminhos.pacienteNovo());
  };

  const patientNavigationScope = React.useRef(orgId);
  const patientNavigationRequest = React.useRef(0);
  patientNavigationScope.current = orgId;
  const handleOpenPatientFromEquipe = React.useCallback(async (selected) => {
    if (!canSeePacientes || !selected) return;
    const request = ++patientNavigationRequest.current;
    try {
      let patient = [...patients, ...(patientListItems || [])].find((item) =>
        (selected.id && String(item.id) === String(selected.id)) ||
        (selected.cpf && String(item.cpf).replace(/\D/g, '') === String(selected.cpf).replace(/\D/g, '')));
      if (!patient && selected.id) {
        patient = mapBackendPatient(await pacientesApi.get(selected.id), { fuso: fusoClinica });
        if (patientNavigationScope.current !== orgId || patientNavigationRequest.current !== request) return;
        if (patient?.cpf) setPatients((previous) => [...previous.filter((item) => String(item.id) !== String(patient.id)), patient]);
      }
      const cpf = String(patient?.cpf || selected.cpf || '').trim();
      if (!cpf) throw new Error('Não foi possível identificar o paciente.');
      if (patientNavigationScope.current !== orgId || patientNavigationRequest.current !== request) return;
      captureProfileNavSnapshot?.(cpf);
      setSelectedPatientCpf(cpf);
      // Saindo de outra tela, passa pela guarda de alteração não salva (#350: goToViewWithGuard).
      navigate(patient?.id != null ? caminhos.paciente(patient.id, 'avulsos') : caminhos.pacientes(), { state: { guarda: true } });
    } catch (error) {
      if (patientNavigationScope.current === orgId && patientNavigationRequest.current === request) toast.error(getApiErrorToastMessage(error, 'Não foi possível abrir o histórico do paciente.'));
    }
  }, [canSeePacientes, patients, patientListItems, orgId, fusoClinica, setPatients, captureProfileNavSnapshot, setSelectedPatientCpf, navigate, toast]);
  const handleGlobalPatientSelect = React.useCallback(
    (patient) => {
      const cpf = String(patient?.cpf || '').trim();
      if (!cpf) return;
      captureProfileNavSnapshot?.(cpf);
      setSelectedPatientCpf(cpf);
      navigate(patient?.id != null ? caminhos.paciente(patient.id) : caminhoPerfilPorCpf(cpf), { state: { guarda: true } });
    },
    [
      navigate,
      caminhoPerfilPorCpf,
      captureProfileNavSnapshot,
      setSelectedPatientCpf,
    ],
  );

  const handleGlobalNovoPaciente = React.useCallback(() => {
    navigate(caminhos.pacienteNovo(), { state: { guarda: true } });
  }, [navigate]);

  const handleGlobalAgendamento = React.useCallback(() => {
    agendaSchedule.openCreateModal(agendaSchedule.selectedDay);
  }, [agendaSchedule]);

  const handleAgendarComProfissional = React.useCallback(
    (pessoa, opts = {}) => {
      if (!pessoa) {
        navigate(caminhos.agenda());
        return;
      }
      const roleUserId = String(pessoa?.roleUserId || pessoa?.id || '').trim();
      agendaSchedule.openCreateModal(agendaSchedule.selectedDay, {
        profissionalRoleUserId: roleUserId,
        onAgendaSaved: opts.onAgendaSaved,
      });
    },
    [agendaSchedule, navigate]
  );

  const handleOpenNotificacoes = React.useCallback(() => {
    irParaTela('notificacoes', { guarda: true });
  }, [irParaTela]);

  const handleVoltarNotificacoes = React.useCallback(() => {
    if (location.key === 'default') navigate(caminhos.pacientes(), { state: { guarda: true } });
    else navigate(-1);
  }, [location.key, navigate]);

  const handleNotificacoesChanged = React.useCallback(() => {
    setNotifVersion((v) => v + 1);
  }, []);

  const handleNavigateToCatalogo = React.useCallback(() => {
    if (!canSeeConfig) return;
    irParaTela('configuracoes', { guarda: true, secao: 'procedimentos' });
  }, [canSeeConfig, irParaTela]);

  const handleNavigateToMetodosAssinatura = React.useCallback(() => {
    if (!canSeeConfig) return;
    irParaTela('configuracoes', { guarda: true, secao: 'metodos-assinatura' });
  }, [canSeeConfig, irParaTela]);

  const handleNavigateToAgenda = React.useCallback(() => {
    irParaTela('agenda', { guarda: true });
  }, [irParaTela]);

  const handleUpdatePatientProfile = (cpfKey, patch) => {
    updatePatientByCpf(cpfKey, (prev) => ({ ...prev, ...patch }));
  };

  const handleAddGalleryFiles = async (cpfKey, fileList) => {
    const files = Array.from(fileList || []).slice(0, 30);
    if (files.length === 0) return;

    const toDataUrl = (file) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
        reader.readAsDataURL(file);
      });

    const uploaded = [];
    for (const file of files) {
      try {
        const url = await toDataUrl(file);
        uploaded.push({
          url,
          meta: {
            source: 'upload',
            fileName: file.name,
            capturedAt: new Date().toISOString(),
          },
        });
      } catch {
        // ignore invalid file
      }
    }

    if (uploaded.length === 0) return;

    updatePatientByCpf(cpfKey, (prev) => {
      const current = Array.isArray(prev?.evaluationCapturedPhotos)
        ? prev.evaluationCapturedPhotos
        : [];
      const merged = [...current, ...uploaded].slice(0, 30);
      return {
        ...prev,
        evaluationCapturedPhotos: merged,
        evaluationSelectedPhotoIndex:
          merged.length > 0 ? Math.min(merged.length - 1, 29) : null,
      };
    });
  };

  const handleDeleteGalleryPhoto = (cpfKey, index) => {
    updatePatientByCpf(cpfKey, (prev) => {
      const photos = Array.isArray(prev?.evaluationCapturedPhotos)
        ? prev.evaluationCapturedPhotos
        : [];
      if (index < 0 || index >= photos.length) return prev;
      const next = photos.filter((_, i) => i !== index);

      let nextSelected = prev?.evaluationSelectedPhotoIndex;
      if (!next.length) nextSelected = null;
      else if (nextSelected === index) nextSelected = Math.min(index, next.length - 1);
      else if (nextSelected > index) nextSelected = nextSelected - 1;

      return {
        ...prev,
        evaluationCapturedPhotos: next,
        evaluationSelectedPhotoIndex: nextSelected,
      };
    });
  };

  const upsertPatientLocal = ({ ensureSelected = false } = {}) => {
    const selectedTrim = String(selectedPatientCpf || '').trim();
    if (!selectedTrim && !pacienteAtual) return;
    const existingPatient =
      pacienteAtual ||
      patients.find((p) => String(p?.cpf || '').trim() === selectedTrim);
    if (!existingPatient) return;

    const matchKey = String(existingPatient.cpf || '').trim() || selectedTrim;

    const patientPayload = {
      ...existingPatient,
      anamnese: {
        queixa: journeyState.queixa || '',
        expectativas: journeyState.expectativas || '',
        updatedAt: new Date().toISOString(),
      },
      termoLido: Boolean(journeyState.termoLido),
      termoAssinado: Boolean(journeyState.termoAssinado),
      termoAssinaturaDataUrl: journeyState.termoAssinaturaDataUrl || '',
      profissionalAssinaturaDataUrl: journeyState.profissionalAssinaturaDataUrl || '',
      orientacoes: orientacoesOk,
    };

    setPatients((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      const idx = list.findIndex((p) => {
        const itemCpf = String(p?.cpf || '').trim();
        return matchKey ? itemCpf === matchKey : false;
      });

      if (idx >= 0) {
        const copy = [...list];
        const existing = copy[idx];
        copy[idx] = { ...existing, ...patientPayload };
        return copy;
      }

      return [...list, patientPayload];
    });

    if (ensureSelected && matchKey) {
      setSelectedPatientCpf(matchKey);
    }
  };

  const salvarAnamneseAntesDeAvancar = React.useCallback(async () => {
    if (!pacienteAtual) {
      toast.error('Selecione um paciente na aba Pacientes antes de continuar a jornada.');
      return false;
    }
    if (consultaDeOutroPaciente) {
      toast.error(AVISO_CONSULTA_DE_OUTRO_PACIENTE);
      return false;
    }
    if (!(await aguardarFilaDaAvaliacao())) return false;
    upsertPatientLocal({ ensureSelected: true });
    if (anamneseRef.current?.isPerfilDirty?.()) {
      if (!roleUserId) {
        toast.error('Selecione o profissional responsável antes de salvar o perfil clínico.');
        return false;
      }
      const perfilResult = await anamneseRef.current.savePerfilClinico();
      if (!perfilResult?.ok) {
        toast.error(
          getApiErrorToastMessage(
            perfilResult?.error,
            'Erro ao salvar o perfil clínico. Verifique a conexão e tente novamente.',
          ),
        );
        return false;
      }
    }

    const validacaoObrigatorias = anamneseRef.current?.validateObrigatorias?.();
    if (validacaoObrigatorias && !validacaoObrigatorias.ok) {
      toast.error('Preencha todas as perguntas obrigatórias da ficha.');
      return false;
    }

    const { queixa, expectativas } = journeyState;
    const skipQueixaExpectativas =
      !queixaVisivel || anamneseRef.current?.skipQueixaExpectativas?.() === true;
    if (!skipQueixaExpectativas) {
    if (!queixa.trim() || !expectativas.trim()) {
        const e2 = {};
        if (!queixa.trim()) e2.queixa = true;
        if (!expectativas.trim()) e2.expectativas = true;
        journeyState.setStep2Errors(e2);
        toast.error('Para prosseguir, preencha a queixa principal e as expectativas.');
        return false;
      }
    }
    journeyState.setStep2Errors({});

    upsertPatientLocal({ ensureSelected: true });

    const anamneseData = anamneseRef.current?.getAnamneseData?.();
    const temFicha =
      Boolean(anamneseData?.anamneseId) && (anamneseData?.respostas?.length ?? 0) > 0;
    const temObservacoes = Boolean(queixa.trim() || expectativas.trim());

    if (temFicha || temObservacoes) {
      const paciente =
        pacienteAtual ||
        patients.find((p) => {
          const pCpf = String(p?.cpf || '').trim();
          const sCpf = String(selectedPatientCpf || '').trim();
          return sCpf && pCpf === sCpf;
        });
      const rid = roleUserId;
      if (!rid) {
        console.warn('roleUserId ausente: faça login novamente para vincular o profissional.');
      }

      let anamneseId = anamneseData?.anamneseId;

      if (!temFicha && temObservacoes) {
        try {
          const fichaBasica = await anamneseApi.getFichaBasica();
          anamneseId = fichaBasica?.id ?? fichaBasica?.anamneseId;
        } catch (err) {
          console.warn('Erro ao obter ficha básica:', err.message);
          anamneseId = undefined;
        }
      }

      if (paciente?.id && rid && anamneseId) {
        const q = queixa.trim();
        const e = expectativas.trim();
        let observacoes;
        if (q && e) observacoes = `Queixa: ${q}. Expectativas: ${e}`;
        else if (q) observacoes = `Queixa: ${q}`;
        else if (e) observacoes = `Expectativas: ${e}`;

        // Se o autoSave (onBlur ou encerramento) já criou um rascunho, aguardamos
        // qualquer promise pendente e depois fazemos PUT (atualização completa) em vez de
        // POST (novo registro). Isso evita duplicatas quando o profissional preenche,
        // sai do campo (onBlur cria) e depois clica em "Próximo" / "Salvar Anamnese".
        if (autoSaveAnamnesePromiseRef.current) {
          try {
            await autoSaveAnamnesePromiseRef.current;
          } catch {
            // ignora falha do onBlur; o bloco abaixo tentará de novo
          }
        }

        const existingId = anamnesePreenchimentoIdRef.current;

        try {
          if (existingId) {
            // Registro já existe — atualiza com as respostas completas da ficha
            await anamneseApi.editPaciente(paciente.id, existingId, rid, {
              anamneseId,
              ...(observacoes ? { observacoes } : {}),
              respostas: anamneseData?.respostas || [],
              vinculosReacao: anamneseData?.vinculosReacao || [],
            });
            // ID permanece o mesmo; não precisa atualizar o ref
          } else {
            // Sem rascunho prévio — cria novo registro
            const created = await anamneseApi.createPaciente(paciente.id, rid, {
              anamneseId,
              ...(observacoes ? { observacoes } : {}),
              respostas: anamneseData?.respostas || [],
              vinculosReacao: anamneseData?.vinculosReacao || [],
            });
            const pid = created?.id ?? created?.preenchimentoId;
            if (pid != null && pid !== '') {
              anamnesePreenchimentoIdRef.current = String(pid);
            }
          }
        } catch (err) {
          toast.error(getApiErrorToastMessage(err, 'Erro ao salvar a anamnese.'));
          return false;
        }
      }
    }

    setAlertasClinicosRefreshKey((n) => n + 1);
    return true;
  }, [
    aguardarFilaDaAvaliacao,
    consultaDeOutroPaciente,
    journeyState,
    pacienteAtual,
    patients,
    queixaVisivel,
    roleUserId,
    selectedPatientCpf,
    toast,
    upsertPatientLocal,
  ]);

  const handleNextStep = async () => {
    if (currentStep === 5 && isFinishing) return;

    if (currentStep === 1) {
      setStep1Busy(true);
      try {
        const ok = await salvarAnamneseAntesDeAvancar();
        if (!ok) return;
      } finally {
        setStep1Busy(false);
      }
    }

    if (currentStep === 3) {
      const catalogoIds = catalogoIdsConsulta;
      const aindaSemPf = catalogoIds.filter(
        (id) => !pfIdNestaSessaoParaCatalogo(id, journeyState.procedimentosSessao),
      );
      if (pacienteAtual?.id && aindaSemPf.length > 0) {
        try {
          const resolucao = await termosApi.resolver({
            pacienteId: pacienteAtual.id,
            catalogoIds: aindaSemPf,
            planejamentoItemIds: planejamentoItemIdsDaSessao(aindaSemPf, journeyState.procedimentosSessao),
            atendimentoId: atendimentoIdConsultaRef.current || undefined,
          });
          const faltantesAindaSemPf = faltantesDoItem(resolucao, termosDaConsultaRef.current);
          if (faltantesAindaSemPf.length > 0) {
            setTermoBloqueio({
              open: true,
              nomeProcedimento: journeyState.nomeProcedimento || 'procedimento',
              faltantes: faltantesAindaSemPf,
            });
            registrarResolucaoTermos(aindaSemPf[0] || null, resolucao);
            return;
          }
        } catch {
          /* rede: o gate do backend ainda bloqueia iniciar */
        }
      }
      journeyState.setTermoAssinado(true);
      journeyState.setStep4Errors({});
      upsertPatientLocal({ ensureSelected: true });
    }

    if (currentStep === 4) {
      const nomeP = String(journeyState.nomeProcedimento || '').trim();
      const catId =
        journeyState.nomeProcedimentoCatalogoId != null &&
          String(journeyState.nomeProcedimentoCatalogoId).trim() !== ''
          ? String(journeyState.nomeProcedimentoCatalogoId).trim()
          : null;
      if (!nomeP || !catId) {
        journeyState.setStep4Errors({
          nomeProcedimento: !nomeP,
          catalogoId: !catId,
        });
        toast.error('Selecione o procedimento no catálogo para continuar.');
        return;
      }
      if (catId) {
        const todosCats = (journeyState.procedimentosSessao || [])
          .map((p) => p.nomeProcedimentoCatalogoId || p.catalogoProcedimentoSaudeId || p.catalogoId)
          .filter(Boolean);
        if (catId && !todosCats.includes(catId)) todosCats.push(catId);
        const ok = await validarTermosDoCatalogo(todosCats.length > 0 ? todosCats : catId, nomeP);
        if (!ok) return;
      }
      journeyState.setStep4Errors({});
      upsertPatientLocal({ ensureSelected: true });
    }

    if (currentStep === 5) {
      if (!orientacoesOk) {
        journeyState.setStep5Errors({ orientacoes: true });
        toast.error('Marque ao menos uma orientação pós-procedimento em cada procedimento para continuar.');
        return;
      }

      journeyState.setStep5Errors({});
      upsertPatientLocal({ ensureSelected: true });
    }

    if (currentStep < 5) {
      setCurrentStep(currentStep + 1);
    } else {
      await finishJourney();
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      if (currentStep === 3 || currentStep === 4) journeyState.setStep4Errors({});
      if (currentStep === 5) journeyState.setStep5Errors({});
      setCurrentStep(currentStep - 1);
    }
  };

  const resolvePacienteAtendimento = React.useCallback(() => {
    const sCpf = String(selectedPatientCpf || pacienteAtual?.cpf || '').trim();
    return sCpf ? patients.find((p) => String(p?.cpf || '').trim() === sCpf) : null;
  }, [selectedPatientCpf, pacienteAtual?.cpf, patients]);



  const uploadEvaluationCapturedPhotos = React.useCallback(
    async ({ paciente, procIdOpt, dataRefSessao, tipoFotoCodigo = 'AVALIACAO', agendaId = null }) => {
      const ridUpload = roleUserId;
      const ridOk = ridUpload && /^[0-9a-f-]{36}$/i.test(String(ridUpload));
      const fotosAvaliacao = (cameraState.evaluationCapturedPhotos || []).filter(
        (f) => !f.uploaded && !f.fotoId && !f.meta?.fotoId && f.destinoAvaliacao !== 'plano' && !f.planejamentoId
      );
      const tipo = String(tipoFotoCodigo || 'AVALIACAO').trim().toUpperCase();
      const legendaCategoria =
        tipo === 'DEPOIS' ? GALERIA_CATEGORIA.DEPOIS : GALERIA_CATEGORIA.AVALIACAO;
      const targetAgendaId = agendaId || journeyState.agendaId || null;
      if (fotosAvaliacao.length > 0 && paciente?.id && ridOk) {
        const results = await mapSettledComConcorrencia(
          fotosAvaliacao,
          MAX_CONCURRENT_PHOTO_UPLOADS,
          async (foto) => {
            try {
              let fileToUpload = foto.cleanBlob || foto.blob;
              if (!fileToUpload && (foto.cleanUrl || foto.url)) {
                const resp = await fetch(foto.cleanUrl || foto.url);
                const blob = await resp.blob();
                fileToUpload = new File([blob], 'foto-avaliacao.jpg', {
                  type: blob.type || 'image/jpeg',
                });
              }
              if (!fileToUpload) return false;
              const webp = await convertToWebP(
                fileToUpload,
                CONSULTA_PHOTO_WEBP_QUALITY,
                CONSULTA_PHOTO_MAX_SIDE_PX,
              );
              const isAvulso = Boolean(
                foto.destinoAvaliacao === 'avulso' ||
                journeyState.destinoAvaliacao === 'avulso' ||
                journeyState.isAvulso ||
                (!foto.planejamentoId && !journeyState.journeyPlanejamentoCtx?.planejamentoId)
              );
              const uploadOpts = {
                roleUserId: ridUpload,
                procedimentoFeitoId: procIdOpt,
                legenda: formatGaleriaLegendaForUpload(legendaCategoria, '', { isAvulso }),
                dataReferencia: dataRefSessao,
                tipoFotoCodigo: tipo,
              };
              if (targetAgendaId) uploadOpts.agendaId = targetAgendaId;
              const targetMapaId = foto.mapaId || ultimoMapaAvaliacaoRef.current?.mapaId || null;
              if (targetMapaId) uploadOpts.mapaId = targetMapaId;
              await pacientesGaleriaApi.upload(paciente.id, webp, uploadOpts);
              return true;
            } catch (e) {
              console.warn('Erro ao salvar foto de avaliação na galeria:', e);
              return false;
            }
          },
        );
        const sentPhotos = new Set(
          fotosAvaliacao.filter((_, idx) => results[idx].status === 'fulfilled' && results[idx].value === true)
        );
        const attempted = results.length;
        const succeeded = sentPhotos.size;
        if (succeeded > 0) {
          cameraState.setEvaluationCapturedPhotos((prev) => (prev || []).filter((p) => !sentPhotos.has(p)));
        }
        if (succeeded < attempted) {
          // A foto que não subiu não fica guardada (o resetJourney descarta): a pessoa precisa enviar de novo.
          toast.error(textoDasFotosNaoEnviadas(attempted - succeeded, 'resultado'));
        }
      } else if (fotosAvaliacao.length > 0 && paciente?.id && !ridOk) {
        console.warn(
          'Fotos de avaliação não enviadas: selecione o profissional (roleUserId) na barra de contexto.'
        );
      }
    },
    [cameraState, roleUserId, toast, journeyState.agendaId]
  );

  const handleConcluirAvaliacao = React.useCallback(async () => {
    // Apenas retorna ao hub para manter as fotos no estado e visíveis na UI.
    // O salvamento real de evaluationCapturedPhotos ocorre apenas em encerrarAtendimento.
    if (!(await aguardarFilaDaAvaliacao())) return;
    trocarModuloPeloUsuario('hub');
  }, [trocarModuloPeloUsuario, aguardarFilaDaAvaliacao]);

  const handleSelectProcedimentoDoPlano = React.useCallback(
    async (item, plano) => {
      if (!item) return;
      if (consultaDeOutroPaciente) {
        toast.error(AVISO_CONSULTA_DE_OUTRO_PACIENTE);
        return;
      }
      const pedeRetorno = Boolean(
        item.isRetorno ||
        item.tipoProcedimentoCodigo === 'retorno' ||
        item.tipo === 'retorno'
      );
      const catId = String(item.catalogoProcedimentoSaudeId || item.catalogoId || '').trim() || null;
      const nome = item.catalogoNome || 'Procedimento';
      const rawPlanoItemId = item.id || item.planejamentoItemId || null;
      const planoItemId = rawPlanoItemId ? String(rawPlanoItemId).replace(/_retorno$/, '').trim() : null;
      const agendaId = item.sessaoAtiva?.agendaId || null;
      const planoId = plano?.id || item.planejamentoId || null;
      const origemDoItem = item.procedimentoFeitoOrigemId || item.origemId || null;

      // NDg + P15: no servidor a sessão inteira vira o item do plano (PUT /itens/plano); a tela só muda depois
      // da resposta, e tipo/origem do retorno vêm dela.
      let dto = null;
      if (planoItemId) {
        try {
          dto = await substituirPeloPlanoNoServidor({
            planejamentoItemId: planoItemId,
            agendaId,
            nomeLivre: null,
            tipoProcedimentoCodigo: pedeRetorno ? 'retorno' : null,
            procedimentoFeitoOrigemId: pedeRetorno && origemDoItem ? String(origemDoItem) : null,
          });
        } catch (err) {
          toast.error(getApiErrorToastMessage(err, 'Não foi possível trocar o procedimento da consulta.'));
          return;
        }
      }
      const isRetorno = dto ? String(dto.tipoProcedimentoCodigo || '').toLowerCase() === 'retorno' : pedeRetorno;
      const origemRetornoId = dto ? dto.procedimentoFeitoOrigemId : origemDoItem;

      if (catId) journeyState.setNomeProcedimentoCatalogoId(catId);
      if (nome) journeyState.setNomeProcedimento(nome);
      if (agendaId) journeyState.setAgendaId(agendaId);
      if (planoItemId) {
        journeyState.setJourneyPlanejamentoCtx((prev) => ({
          planejamentoId: planoId || prev?.planejamentoId || null,
          itemIdByCatalogo: { ...(prev?.itemIdByCatalogo || {}), ...(catId ? { [String(catId)]: String(planoItemId) } : {}) },
          procedimentosComPontos: prev?.procedimentosComPontos || [],
        }));
      }

      // Garante que a sessão e lote iniciais carreguem o item do planejamento vinculado com fábrica e corHex canônico
      const itemIdServidor = dto?.itens?.[0]?.id != null ? String(dto.itens[0].id) : null;
      const itemInicial = criarItemProcedimentoSessao({
        ...(itemIdServidor ? { itemId: itemIdServidor } : {}),
        agendaId,
        procedimentoNome: nome,
        nomeProcedimento: nome,
        catalogoProcedimentoSaudeId: catId,
        catalogoId: catId,
        planejamentoItemId: planoItemId,
        isAgendaRetorno: isRetorno,
      }, 0);
      journeyState.setProcedimentosSessao([itemInicial]);
      setProcedimentosLote([itemInicial]);
      journeyState.setActiveProcedureIndex(0);

      if (isRetorno) {
        journeyState.setTipoAtendimento('retorno');
        if (origemRetornoId) journeyState.setProcedimentoFeitoOrigemId(String(origemRetornoId));
        toast.success(`Retorno Clínico de "${nome}" selecionado para o atendimento.`);
        trocarModuloPeloUsuario('retorno');
      } else {
        toast.success(`Procedimento "${nome}" selecionado para o atendimento.`);
        trocarModuloPeloUsuario('hub');
      }
    },
    [journeyState, toast, substituirPeloPlanoNoServidor, trocarModuloPeloUsuario, consultaDeOutroPaciente],
  );

  const handleConcluirAnamnese = React.useCallback(async () => {
    setStep1Busy(true);
    try {
      const ok = await salvarAnamneseAntesDeAvancar();
      if (ok) {
        toast.success('Anamnese salva com sucesso.');
        if (pacienteAtual?.id) {
          mergePatientById?.(pacienteAtual.id, {
            anamnesePendente: false,
            anamneseDesatualizada: false,
          });
        }
        refreshPatientsAndPagedList();
        await anamneseRef.current?.transicionarParaDocumento?.();
      }
    } finally {
      setStep1Busy(false);
    }
  }, [salvarAnamneseAntesDeAvancar, toast, refreshPatientsAndPagedList, mergePatientById, pacienteAtual?.id]);

  /**
   * Intercepta o "Voltar para o Hub" quando o módulo de Anamnese está ativo.
   * Verifica se há dados não salvos (queixa, expectativas, respostas da ficha ou perfil clínico)
   * e exibe o modal de aviso. Para outros módulos, navega imediatamente — eles têm seus
   * próprios botões de conclusão explícita (Avaliação, Termos, Procedimento).
   * NÃO interfere com o fluxo de cancelar atendimento (resetJourney) nem com o encerramento.
   */
  const handleBackToHub = React.useCallback(async () => {
    if (consultaModule === 'anamnese') {
      // F4: com a consulta no servidor, "não salvo" é o que difere do servidor (ou está na fila), não "tem texto".
      // Sem consulta no servidor, vale o critério antigo (tem texto).
      const temConsultaNoServidor = Boolean(consultaServidor.atual) && typeof consultaServidor.avaliacaoTemNaoSalvo === 'function';
      const hasQueixa = temConsultaNoServidor
        ? consultaServidor.avaliacaoTemNaoSalvo()
        : Boolean(journeyState.queixa?.trim());
      const hasExpectativas = temConsultaNoServidor ? false : Boolean(journeyState.expectativas?.trim());
      const refDirty = typeof anamneseRef?.current?.isDirty === 'function'
        ? anamneseRef.current.isDirty()
        : false;
      const perfilDirty = typeof anamneseRef?.current?.isPerfilDirty === 'function'
        ? anamneseRef.current.isPerfilDirty()
        : false;
      if (hasQueixa || hasExpectativas || refDirty || perfilDirty) {
        setUnsavedWarningOpen(true);
        return;
      }
    }
    if (consultaModule === 'planejamento') {
      if (planosTabRef.current?.flushPendingObservacoes) {
        try {
          await planosTabRef.current.flushPendingObservacoes();
        } catch (e) {
          console.warn('Erro ao descarregar pendências do plano:', e);
        }
      }
      if (pacienteAtual?.id) {
        void recarregarPlanosDoPaciente(pacienteAtual.id);
      }
    }
    trocarModuloPeloUsuario('hub');
  }, [consultaModule, journeyState.queixa, journeyState.expectativas, anamneseRef, planosTabRef, pacienteAtual?.id, recarregarPlanosDoPaciente, trocarModuloPeloUsuario, consultaServidor]);

  const resetJourney = React.useCallback(() => {
    setPhotoAnnotationScope(null);
    setPhotoAnnotationIndex(null);
    setCurrentStep(1);
    journeyState.setQueixa('');
    journeyState.setExpectativas('');
    journeyState.setObservacoesAvaliacao('');
    journeyState.setStep2AnamneseDraft({
      pacienteId: null,
      fichaSelecionadaId: '',
      fichaDropdownNovo: '',
      respostas: {},
      preenchimentoAnterior: null,
      modoVisualizacao: false,
    });
    journeyState.setRespostasAnamnese({});
    journeyState.setStep2PerfilClinicoDraft(null);
    journeyState.setImageSrc(null);
    journeyState.setPaths([]);
    journeyState.setTermoLido(false);
    journeyState.setTermoAssinado(false);
    journeyState.setTermoAssinaturaDataUrl('');
    journeyState.setProfissionalAssinaturaDataUrl('');
    journeyState.setObservacoesExecucao('');
    journeyState.setNomeProcedimento('');
    journeyState.setNomeProcedimentoCatalogoId(null);
    journeyState.setTipoAtendimento('consulta');
    journeyState.setProcedimentoFeitoOrigemId(null);
    journeyState.setRetornoAvaliacao({ satisfacao: null, simetria: '', dor: null });
    journeyState.setHouveRetoque(false);
    journeyState.setAgendaId(null);
    journeyState.setStep2Errors({});
    journeyState.setStep4Errors({});
    journeyState.setStep5Errors({});
    anamnesePreenchimentoIdRef.current = null;
    retornoFinalizadoRef.current = null;
    retornoAntecipadoRef.current = null;
    clearTermosJornadaState(journeyState);
    limparResolucoesTermos();
    setLoteProcedimentosFeitosIds([]);
    setAssinaturasRealizadasIds([]);
    patientState.setSelectedPatientCpf(null);
    setJourneyProcedureDateIso(hojeDaClinica(fusoClinica));
    setQueixaVisivel(true);
    mapeamentoCaptureVistaRef.current = null;
    setPendingMapeamentoCapture(null);
    mapaAplicacaoCaptureVistaRef.current = null;
    setPendingMapaAplicacaoCapture(null);
    mapaRetornoCaptureVistaRef.current = null;
    setPendingMapaRetornoCapture(null);
    journeyState.setJourneyPlanejamentoCtx(null);
    journeyState.setProcedimentosAvaliados([]);
    journeyState.setDestinoAvaliacao(null);
    journeyState.setProcedimentosSessao([]);
    setProcedimentosLote([]);
    journeyState.setActiveProcedureIndex(0);
    mapaAplicacaoState.resetMapa();
    mapaRetornoState.resetMapa();
    cameraState.resetProcedureCapturedPhotos();
    cameraState.resetEvaluationPhotos();
    resetRetornoResultadoPhotos();
  }, [
    limparResolucoesTermos,
    cameraState,
    resetRetornoResultadoPhotos,
    journeyState,
    patientState,
    setAssinaturasRealizadasIds,
    setJourneyProcedureDateIso,
    setPendingMapeamentoCapture,
    setPhotoAnnotationIndex,
    setPhotoAnnotationScope,
    setProcedimentosLote,
    setQueixaVisivel,
    mapaAplicacaoState,
    mapaRetornoState,
    fusoClinica,
  ]);

  const finalizarAtendimentoNavegacao = React.useCallback(
    async (
      sCpf,
      {
        successMessage = 'Jornada finalizada com sucesso.',
        refreshFalhaNaoBloqueia = false,
        toastTipo = 'success',
        abaDestino = 'avulsos',
      } = {},
    ) => {
      try {
        await agendaSchedule.refreshDashboard();
      } catch (e) {
        /* Pós-persistência o encerramento não pode ser abortado por falha de refresh:
           sem o reset o usuário voltaria ao modo retorno e duplicaria o procedimento. */
        if (!refreshFalhaNaoBloqueia) throw e;
        console.warn('refreshDashboard falhou após concluir retorno (seguindo com a saída):', e);
      }
      refreshPatientsAndPagedList();
      if (toastTipo === 'info') toast.info(successMessage);
      else toast.success(successMessage);
      navigate(caminhoPerfilPorCpf(sCpf, abaDestino), { flushSync: true, replace: true });
      setConsultaModule(null);
      resetJourney();
      if (sCpf) {
        setSelectedPatientCpf(sCpf);
      }
    },
    [
      agendaSchedule,
      refreshPatientsAndPagedList,
      resetJourney,
      navigate,
      caminhoPerfilPorCpf,
      setSelectedPatientCpf,
      toast,
    ]
  );

  const concluirPlanoPeloModal = React.useCallback(
    async (planoIdArg) => {
      const pid = String(planoIdArg || planoConcluidoModal.planejamentoId || '').trim();
      if (!pid) {
        throw new Error(
          'Não foi possível identificar o plano ativo. Use "Analisar plano uma última vez" para concluir pela aba Planos.',
        );
      }
      try {
        await planejamentosApi.alterarStatus(pid, { codigo: 'concluido' });
        refreshPatientsAndPagedList();
      } catch (err) {
        const detalhe = String(getApiErrorDetail(err) || err?.message || '');
        if (err?.status === 422 && /TRANSICAO_INVALIDA|conclu[ií]do/i.test(detalhe)) {
          toast.info('Este plano já havia sido concluído.');
          refreshPatientsAndPagedList();
          return;
        }
        throw new Error(detalhe || 'Não foi possível concluir o plano.');
      }
    },
    [planoConcluidoModal.planejamentoId, refreshPatientsAndPagedList, toast],
  );

  /**
   * ND18: consulta encerrada em outro aparelho (aviso ou rebusca com `encerrado`) sai como o encerrar de hoje,
   * sem as perguntas e sem o modal de plano concluído, mas com o aviso INFO "Consulta encerrada em outro aparelho"
   * (F6a): a aba que NÃO encerrou não diz "Jornada finalizada com sucesso.". A aba que encerrou (`encerradasAquiRef`
   * do hook) nunca chega aqui e segue pelo caminho próprio do encerrar, com o toast de sucesso.
   */
  React.useEffect(() => {
    aoConsultaEncerradaRef.current = ({ pacienteCpf }) => {
      if (!emConsultaNaTela || finishJourneyLockRef.current) return;
      const sCpf = String(pacienteCpf || selectedPatientCpf || pacienteAtual?.cpf || '').trim();
      finalizarAtendimentoNavegacao(sCpf, {
        refreshFalhaNaoBloqueia: true,
        successMessage: 'Consulta encerrada em outro aparelho',
        toastTipo: 'info',
      }).catch((e) => {
        console.warn('[consulta] Falha ao sair da consulta encerrada em outro aparelho:', e);
      });
    };
  }, [emConsultaNaTela, finalizarAtendimentoNavegacao, pacienteAtual?.cpf, selectedPatientCpf]);

  /**
   * Cria PF: com agendaId válido → POST /iniciar (grava agenda_id + promoção);
   * sem agendaId → registrarManual (avulso, intocado).
   */
  const criarProcedimentoFeitoVinculado = React.useCallback(
    async (paciente, opts = {}) => {
      if (!paciente?.id || !roleUserId) return null;

      try {
        const agendaIdRaw = opts.agendaId != null ? String(opts.agendaId).trim() : '';
        const agendaIdValido =
          agendaIdRaw && UUID_REGEX_PROC.test(agendaIdRaw) ? agendaIdRaw : null;

        const catalogoId =
          opts.catalogoProcedimentoSaudeId != null &&
            String(opts.catalogoProcedimentoSaudeId).trim() !== ''
            ? String(opts.catalogoProcedimentoSaudeId).trim()
            : null;

        const nome = opts.nome != null ? String(opts.nome).trim() : '';
        const observacao =
          opts.observacao != null && String(opts.observacao).trim() !== ''
            ? String(opts.observacao).trim()
            : null;
        const planejamentoItemId =
          opts.planejamentoItemId != null && String(opts.planejamentoItemId).trim() !== ''
            ? String(opts.planejamentoItemId).trim()
            : null;

        if (agendaIdValido && (catalogoId || opts.isRetoque)) {
          const body = {
            pacienteId: paciente.id,
            agendaId: agendaIdValido,
            roleUserId,
            ...(catalogoId ? { catalogoProcedimentoSaudeId: catalogoId } : {}),
            ...(opts.isRetoque != null ? { isRetoque: Boolean(opts.isRetoque) } : {}),
            ...(planejamentoItemId ? { planejamentoItemId } : {}),
          };
          const tIniciar = performance.now();
          const res = await procedimentosApi.iniciar(body);
          console.info('[termo-perf] POST iniciar', Math.round(performance.now() - tIniciar), 'ms');
          const pid = res?.id ?? res?.procedimentoId ?? res?.procedimentoFeitoId;
          const idStr = pid != null && pid !== '' ? String(pid) : null;
          if (idStr) {
            await vincularAssinaturasAoProcedimento(idStr, catalogoId);
            persistirPfSessao(catalogoId, idStr);
            appendLotePfId(idStr);
          }
          return idStr;
        }

        if (!nome) return null;
        const tManual = performance.now();
        const res = await procedimentosApi.registrarManual(paciente.id, {
          nome,
          roleUserId,
          observacao,
          catalogoProcedimentoSaudeId: catalogoId,
          ...(agendaIdValido ? { agendaId: agendaIdValido } : {}),
          ...(planejamentoItemId ? { planejamentoItemId } : {}),
        });
        console.info('[termo-perf] POST registrarManual', Math.round(performance.now() - tManual), 'ms');
        const pid = res?.id ?? res?.procedimentoId ?? res?.procedimentoFeitoId;
        const idStr = pid != null && pid !== '' ? String(pid) : null;
        if (idStr) {
          await vincularAssinaturasAoProcedimento(idStr, catalogoId);
          persistirPfSessao(catalogoId, idStr);
          appendLotePfId(idStr);
        }
        return idStr;
      } catch (e) {
        const parsed = parseTermosBloqueioError(e);
        if (parsed) {
          setTermoBloqueio({
            open: true,
            nomeProcedimento: parsed.nomeProcedimento || opts.nome || 'procedimento',
            faltantes: parsed.faltantes,
          });
          registrarResolucaoTermos(
            opts.catalogoProcedimentoSaudeId != null ? String(opts.catalogoProcedimentoSaudeId).trim() : null,
            { faltantes: parsed.faltantes || [] },
          );
        }
        throw e;
      }
    },
    [roleUserId, vincularAssinaturasAoProcedimento, persistirPfSessao, appendLotePfId, registrarResolucaoTermos],
  );

  const getOrCreateProcedimentoFeitoId = React.useCallback(
    async (paciente, opts = {}) => {
      const catalogoId =
        opts.catalogoId != null && String(opts.catalogoId).trim() !== ''
          ? String(opts.catalogoId).trim()
          : null;
      if (catalogoId) {
        const existingByCat = pfIdNestaSessaoParaCatalogo(catalogoId, journeyState.procedimentosSessao);
        if (existingByCat) return existingByCat;
      } else if (journeyState.isAgendaRetorno && loteProcedimentosFeitosIds[0]) {
        return String(loteProcedimentosFeitosIds[0]);
      }

      if (!opts.allowCreate) return null;
      if (!paciente?.id || !roleUserId) return null;

      const rawAgendaId = opts.agendaId || journeyState.agendaId;
      const agendaIdValido =
        rawAgendaId && UUID_REGEX_PROC.test(String(rawAgendaId))
          ? String(rawAgendaId)
          : null;
      if (!agendaIdValido) return null;

      const rawItemId =
        opts.planejamentoItemId ||
        (!opts.isAvulso && catalogoId ? resolvePlanejamentoItemId(catalogoId) : null) ||
        (!opts.isAvulso ? journeyState.procedimentosSessao?.[0]?.planejamentoItemId : null);
      const planejamentoItemId = rawItemId
        ? String(rawItemId).replace(/_retorno$/, '').trim()
        : null;

      const body = {
        pacienteId: paciente.id,
        agendaId: agendaIdValido,
        roleUserId,
        ...(catalogoId ? { catalogoProcedimentoSaudeId: catalogoId } : {}),
        ...(opts.isRetoque != null ? { isRetoque: Boolean(opts.isRetoque) } : {}),
        ...(opts.procedimentoFeitoOrigemId ? { procedimentoFeitoOrigemId: opts.procedimentoFeitoOrigemId } : {}),
      };
      if (planejamentoItemId) body.planejamentoItemId = planejamentoItemId;

      try {
        const tIniciar = performance.now();
        const res = await procedimentosApi.iniciar(body);
        console.info('[termo-perf] POST iniciar', Math.round(performance.now() - tIniciar), 'ms');
        const pid = res?.id ?? res?.procedimentoId ?? res?.procedimentoFeitoId;
        if (pid != null && pid !== '') {
          const idStr = String(pid);
          await vincularAssinaturasAoProcedimento(idStr);
          persistirPfSessao(catalogoId, idStr);
          appendLotePfId(idStr);
          return idStr;
        }
      } catch (e) {
        const parsed = parseTermosBloqueioError(e);
        if (parsed) {
          setTermoBloqueio({
            open: true,
            nomeProcedimento: parsed.nomeProcedimento || 'procedimento',
            faltantes: parsed.faltantes,
          });
          registrarResolucaoTermos(null, { faltantes: parsed.faltantes || [] });
          throw e;
        }
        console.warn('iniciar procedimento falhou:', e);
      }
      return null;
    },
    [journeyState, resolvePlanejamentoItemId, roleUserId, loteProcedimentosFeitosIds, vincularAssinaturasAoProcedimento, persistirPfSessao, appendLotePfId, registrarResolucaoTermos],
  );

  const iniciarProcedimentoRetorno = React.useCallback(
    async (paciente, { isRetoque, procItem = null, procIndex = 0, sharedAgendaId = null, onAgendaCreated = null } = {}) => {
      const existing = loteProcedimentosFeitosIds[procIndex];
      if (existing) return String(existing);

      const currentProc =
        procItem ||
        journeyState.procedimentosSessao?.[procIndex] ||
        journeyState.procedimentosSessao?.[journeyState.activeProcedureIndex || 0];
      const catalogoId =
        currentProc?.catalogoProcedimentoSaudeId ||
        currentProc?.catalogoId ||
        journeyState.nomeProcedimentoCatalogoId ||
        null;
      const rawPlanejamentoItemId =
        currentProc?.planejamentoItemId ||
        (catalogoId ? resolvePlanejamentoItemId(catalogoId) : null) ||
        journeyState.planejamentoItemId ||
        null;
      const cleanPlanejamentoItemId = rawPlanejamentoItemId
        ? String(rawPlanejamentoItemId).replace(/_retorno$/, '').trim()
        : null;

      let currentAgendaId = sharedAgendaId || journeyState.agendaId || agendaPrincipalRetorno;

      if (!currentAgendaId) {
        const startTimeIso = journeyState.getAttendanceStartTime(consultaAtualServidor?.iniciadoEm);
        const createdSlot = await registrarAgendaAvulsa({
          journeyState,
          paciente,
          roleUserId,
          novosIdsValidos: [],
          attendanceStartTimeIso: startTimeIso,
          planejamentoItemId: cleanPlanejamentoItemId,
          fuso: fusoClinica,
        }).catch((err) => {
          console.warn('[iniciarProcedimentoRetorno] Erro ao registrar agenda avulsa:', err);
          return null;
        });
        if (createdSlot?.id) {
          currentAgendaId = String(createdSlot.id);
          journeyState.setAgendaId(currentAgendaId);
          onAgendaCreated?.(currentAgendaId);
        }
      }

      const origemId =
        currentProc?.procedimentoFeitoOrigemId ||
        journeyState.procedimentoFeitoOrigemId ||
        null;

      return getOrCreateProcedimentoFeitoId(paciente, {
        allowCreate: true,
        isRetoque,
        catalogoId,
        agendaId: currentAgendaId,
        planejamentoItemId: cleanPlanejamentoItemId,
        procedimentoFeitoOrigemId: origemId,
      });
    },
    [
      agendaPrincipalRetorno,
      getOrCreateProcedimentoFeitoId,
      journeyState,
      loteProcedimentosFeitosIds,
      consultaAtualServidor?.iniciadoEm,
      resolvePlanejamentoItemId,
      roleUserId,
      fusoClinica,
    ],
  );

  const uploadProcedureCapturedPhotos = React.useCallback(
    async (paciente, pidsArray, dataRefSessao, explicitFotos = null, agendaIdOpt = null) => {
      const ids = Array.isArray(pidsArray) ? pidsArray : [pidsArray].filter(Boolean);
      if (!ids.length) return;

      const ridUpload = roleUserId;
      const ridOk = ridUpload && /^[0-9a-f-]{36}$/i.test(String(ridUpload));
      const fotosProcedimento = explicitFotos || cameraState.procedureCapturedPhotos || [];
      const targetAgendaId = agendaIdOpt || journeyState.agendaId || null;
      if (fotosProcedimento.length > 0 && paciente?.id && ridOk) {
        const results = await mapSettledComConcorrencia(
          fotosProcedimento,
          MAX_CONCURRENT_PHOTO_UPLOADS,
          async (foto) => {
            try {
              let fileToUpload = foto.blob;
              if (!fileToUpload && foto.url) {
                const resp = await fetch(foto.url);
                const blob = await resp.blob();
                fileToUpload = new File([blob], 'foto-procedimento.jpg', {
                  type: blob.type || 'image/jpeg',
                });
              }
              if (!fileToUpload) return false;
              const webp = await convertToWebP(
                fileToUpload,
                CONSULTA_PHOTO_WEBP_QUALITY,
                CONSULTA_PHOTO_MAX_SIDE_PX,
              );
              const pidPrincipal = ids[0];
              try {
                const categoria = String(foto.meta?.categoria || GALERIA_CATEGORIA.DEPOIS).toLowerCase();
                const tipoFotoCodigo =
                  categoria === 'antes' || categoria === GALERIA_CATEGORIA.ANTES
                    ? 'ANTES'
                    : categoria === 'pos_imediato' || categoria === GALERIA_CATEGORIA.POS_IMEDIATO
                      ? 'POS_IMEDIATO'
                      : categoria === 'depois' || categoria === GALERIA_CATEGORIA.DEPOIS
                        ? 'DEPOIS'
                        : categoria === 'mapa' || categoria === GALERIA_CATEGORIA.MAPA
                          ? 'MAPA'
                          : categoria === 'produto_etiqueta' ||
                              categoria === GALERIA_CATEGORIA.PRODUTO_ETIQUETA ||
                              categoria === 'outro' ||
                              categoria === GALERIA_CATEGORIA.OUTRO
                            ? 'PRODUTO_ETIQUETA'
                            : 'POS_IMEDIATO';
                const legendaTexto =
                  categoria === 'depois' || categoria === GALERIA_CATEGORIA.DEPOIS
                    ? 'Resultado do retorno'
                    : journeyState.nomeProcedimento.trim() || 'Foto do procedimento';
                const uploadOpts = {
                  roleUserId: ridUpload,
                  procedimentoFeitoId: pidPrincipal,
                  legenda: formatGaleriaLegendaForUpload(categoria, legendaTexto),
                  dataReferencia: dataRefSessao,
                };
                if (targetAgendaId) uploadOpts.agendaId = targetAgendaId;
                if (tipoFotoCodigo) uploadOpts.tipoFotoCodigo = tipoFotoCodigo;
                await pacientesGaleriaApi.upload(paciente.id, webp, uploadOpts);
                return true;
              } catch (e) {
                console.warn('Erro ao salvar foto para procedimento:', pidPrincipal, e);
                return false;
              }
            } catch (e) {
              console.warn('Erro ao preparar foto:', e);
              return false;
            }
          },
        );
        const sentPhotos = new Set(
          fotosProcedimento.filter((_, idx) => results[idx].status === 'fulfilled' && results[idx].value === true)
        );
        const attempted = results.length;
        const succeeded = sentPhotos.size;
        if (succeeded > 0) {
          // Filtro por referência: se fotosProcedimento veio de um fotosSnapshot de outra aba do lote,
          // os objetos não existem no buffer ao vivo (de outra aba) e o filter é um no-op seguro.
          cameraState.setProcedureCapturedPhotos((prev) => (prev || []).filter((p) => !sentPhotos.has(p)));
        }
        if (succeeded < attempted) {
          // A foto que não subiu não fica guardada (o resetJourney descarta): a pessoa precisa enviar de novo.
          toast.error(textoDasFotosNaoEnviadas(attempted - succeeded, 'procedimento'));
        }
      } else if (fotosProcedimento.length > 0 && paciente?.id && !ridOk) {
        console.warn(
          'Fotos do procedimento não enviadas: selecione o profissional (roleUserId) na barra de contexto.'
        );
      }
    },
    [cameraState, journeyState.agendaId, journeyState.nomeProcedimento, roleUserId, toast]
  );

  const handleConcluirRetorno = React.useCallback(async () => {
    if (consultaDeOutroPaciente) {
      toast.error(AVISO_CONSULTA_DE_OUTRO_PACIENTE);
      return;
    }
    if (finishJourneyLockRef.current) return;
    finishJourneyLockRef.current = true;
    setIsSalvandoRetorno(true);
    try {
      const paciente = resolvePacienteAtendimento();
      if (!paciente?.id) {
        toast.error('Paciente não encontrado.');
        return;
      }
      /* Capturado antes do resetJourney (que zera selectedPatientCpf). */
      const sCpf = String(selectedPatientCpf || pacienteAtual?.cpf || '').trim();
      // B-42 rodada 4: o retorno desta consulta já foi finalizado e só o encerrar falhou: este clique só encerra
      // (nada é criado, enviado nem finalizado de novo). Outra consulta acompanhada, ou nenhuma, não usa a ref.
      const atendimentoAcompanhadoId = consultaDasFotos?.id ?? null;
      const jaFinalizado =
        atendimentoAcompanhadoId != null && retornoFinalizadoRef.current?.atendimentoId === atendimentoAcompanhadoId
          ? retornoFinalizadoRef.current
          : null;
      let dtoFinalizar;
      if (jaFinalizado) {
        dtoFinalizar = jaFinalizado.dtoFinalizar;
      } else {
        // Item 1 (B-42): com alteração da consulta que ainda não chegou ao servidor, o Retorno não segue (nada é
        // criado, enviado ou finalizado) e fica na tela; a fila continua tentando.
        try {
          await confirmarEnviosDaConsulta();
        } catch (e) {
          if (e?.codigo !== CODIGO_ENVIO_PENDENTE) throw e;
          toast.error(e.message);
          return;
        }

        const procs = (Array.isArray(journeyState.procedimentosSessao) && journeyState.procedimentosSessao.length > 0)
          ? journeyState.procedimentosSessao
          : [null];

        const listaPids = [];
        let sharedAgendaId = journeyState.agendaId || agendaPrincipalRetorno || null;
        for (let i = 0; i < procs.length; i++) {
          const pItem = procs[i];
          const pid = await iniciarProcedimentoRetorno(paciente, {
            isRetoque: journeyState.houveRetoque,
            procItem: pItem,
            procIndex: i,
            sharedAgendaId,
            onAgendaCreated: (id) => {
              sharedAgendaId = id;
            },
          });
          if (pid) listaPids.push(pid);
        }

        if (!listaPids.length) {
          toast.error('Não foi possível iniciar o retorno.');
          return;
        }

        const rawItem =
          journeyState.procedimentosSessao?.[0]?.planejamentoItemId ||
          (journeyState.nomeProcedimentoCatalogoId ? resolvePlanejamentoItemId(journeyState.nomeProcedimentoCatalogoId) : null) ||
          journeyState.planejamentoItemId ||
          null;
        const cleanPlanejamentoItemId = rawItem
          ? String(rawItem).replace(/_retorno$/, '').trim()
          : null;
        const isPlanoRetorno = Boolean(
          cleanPlanejamentoItemId ||
          journeyState.journeyPlanejamentoCtx?.planoId ||
          journeyState.procedimentosSessao?.[0]?.planejamentoItemId
        );

        const snapshot = mapaRetornoState.getSnapshotForPersist();
        const hasMarkings = Object.values(snapshot.pontosPorVista || {}).some(
          (lista) => Array.isArray(lista) && lista.length > 0,
        );
        if (hasMarkings) {
          let catalogoId = null;
          const origemId = journeyState.procedimentoFeitoOrigemId;
          if (origemId) {
            try {
              const procListRaw = await procedimentosApi.byPaciente(paciente.id);
              const procList = Array.isArray(procListRaw)
                ? procListRaw
                : procListRaw?.content ?? [];
              const pai = procList.find((p) => String(p.id) === String(origemId));
              catalogoId = pai?.catalogoProcedimentoSaudeId ?? null;
            } catch (e) {
              console.warn('Falha ao resolver catálogo do procedimento pai:', e);
            }
          }
          if (!catalogoId) {
            catalogoId =
              journeyState.nomeProcedimentoCatalogoId ??
              journeyState.procedimentosSessao?.[0]?.catalogoProcedimentoSaudeId ??
              null;
          }

          let resultado;
          try {
            resultado = await persistirMapaAplicacao({
              pacienteId: paciente.id,
              roleUserId,
              agendaId: sharedAgendaId,
              procedimentoFeitoId: listaPids[0],
              procedimentoFeitoIds: listaPids,
              catalogoProcedimentoSaudeId: catalogoId,
              planejamentoItemId: cleanPlanejamentoItemId,
              procedimentosSessao: journeyState.procedimentosSessao,
              snapshot,
              tipoMapaCodigo: 'retorno',
              fuso: fusoClinica,
            });
          } catch (mapErr) {
            console.error('Erro ao salvar mapa de retorno:', mapErr);
            toast.error('Não foi possível salvar o mapa de retorno. Tente concluir novamente.');
            return;
          }
          if (!resultado?.ok) {
            toast.error('Não foi possível salvar o mapa de retorno. Tente concluir novamente.');
            return;
          }
          mapaRetornoState.clearAllDirty();
        }
        journeyState.setObservacoesExecucao(
          formatRetornoAvaliacaoTexto(journeyState.retornoAvaliacao),
        );
        const ridUpload = roleUserId;
        const ridOk = Boolean(ridUpload && /^[0-9a-f-]{36}$/i.test(String(ridUpload)));
        if (retornoResultadoPhotos.length > 0 && paciente?.id && ridOk) {
          const targetAgendaId = sharedAgendaId || journeyState.agendaId || agendaPrincipalRetorno || null;
          const targetAgendaIdOk = targetAgendaId && /^[0-9a-f-]{36}$/i.test(String(targetAgendaId));
          const results = await mapSettledComConcorrencia(
            retornoResultadoPhotos,
            MAX_CONCURRENT_PHOTO_UPLOADS,
            async (foto) => {
              try {
                let fileToUpload = foto.cleanBlob || foto.blob;
                if (!fileToUpload && (foto.cleanUrl || foto.url)) {
                  const resp = await fetch(foto.cleanUrl || foto.url);
                  const blob = await resp.blob();
                  fileToUpload = new File([blob], 'foto-resultado-retorno.jpg', {
                    type: blob.type || 'image/jpeg',
                  });
                }
                if (!fileToUpload) return false;
                const webp = await convertToWebP(
                  fileToUpload,
                  CONSULTA_PHOTO_WEBP_QUALITY,
                  CONSULTA_PHOTO_MAX_SIDE_PX,
                );
                const uploadOpts = {
                  roleUserId: ridUpload,
                  procedimentoFeitoId: listaPids[0],
                  legenda: formatGaleriaLegendaForUpload(
                    GALERIA_CATEGORIA.DEPOIS,
                    'Resultado do retorno',
                    { isAvulso: !isPlanoRetorno }
                  ),
                  dataReferencia: hojeDaClinica(fusoClinica),
                  tipoFotoCodigo: 'DEPOIS',
                };
                if (cleanPlanejamentoItemId) {
                  uploadOpts.planejamentoItemId = cleanPlanejamentoItemId;
                }
                if (targetAgendaIdOk) uploadOpts.agendaId = String(targetAgendaId);
                await pacientesGaleriaApi.upload(paciente.id, webp, uploadOpts);
                return true;
              } catch (e) {
                console.error('Falha no upload da foto do resultado do retorno:', e);
                return false;
              }
            },
          );
          const sentPhotos = new Set(
            retornoResultadoPhotos.filter((_, idx) => results[idx].status === 'fulfilled' && results[idx].value === true)
          );
          const attempted = results.length;
          const succeeded = sentPhotos.size;
          if (succeeded > 0) {
            setRetornoResultadoPhotos((prev) => (prev || []).filter((p) => !sentPhotos.has(p)));
          }
          if (succeeded < attempted) {
            toast.error(textoDasFotosNaoEnviadas(attempted - succeeded, 'resultado'));
          }
        }
        await uploadProcedureCapturedPhotos(
          paciente,
          listaPids,
          hojeDaClinica(fusoClinica),
          null,
          sharedAgendaId,
        );

        const dtosFinalizar = [];
        for (const p of listaPids) {
          const dto = await procedimentosApi.finalizar(p);
          dtosFinalizar.push(dto);
        }
        dtoFinalizar = dtosFinalizar[0];
        retornoFinalizadoRef.current = { atendimentoId: atendimentoAcompanhadoId, pids: listaPids, dtosFinalizar, dtoFinalizar };
      }
      if (consultaEncerraNoServidor) {
        // Y13: o retorno já foi gravado como hoje; a consulta só fecha. A falha aqui não desfaz o retorno.
        try {
          await encerrarConsultaNoServidor({ modo: 'SOMENTE_FECHAR' });
        } catch (e) {
          // B-42 rodada 4: o retorno ficou gravado, mas a consulta não fechou. Sem "sucesso" e sem sair: a tela fica
          // e o próximo clique só encerra (retornoFinalizadoRef).
          // F7: espera cancelada (saiu da consulta): silencioso, sem toast e sem navegar.
          if (e?.codigo === CODIGO_ESPERA_CANCELADA) return;
          console.error('Erro ao concluir retorno:', e);
          toast.error(textoRetornoSemEncerrar(e, getApiErrorDetail(e)));
          return;
        }
      }
      const dtosParaChecar = Array.isArray(retornoFinalizadoRef.current?.dtosFinalizar)
        ? retornoFinalizadoRef.current.dtosFinalizar
        : [dtoFinalizar];
      if (loteConcluiuPlano(dtosParaChecar)) {
        const planejamentoId = await resolverPlanejamentoIdParaConclusao(
          paciente,
          dtosParaChecar,
          journeyState.journeyPlanejamentoCtx,
        );
        const escolha = await askPlanoConcluidoClinica(paciente, {
          planejamentoId,
          initialStep: 'decisao',
        });
        if (escolha === 'aceitar') {
          setConsultaModule(null);
          abrirAgendaRetornoClinica(paciente);
          resetJourney();
          return;
        }
        if (escolha === 'analisar') {
          await finalizarAtendimentoNavegacao(sCpf, {
            successMessage: 'Retorno registrado. Revise o plano e clique em "Concluir plano" ao finalizar.',
            toastTipo: 'info',
            abaDestino: 'planos',
            refreshFalhaNaoBloqueia: true,
          });
          return;
        }
      }
      await finalizarAtendimentoNavegacao(sCpf, {
        successMessage: 'Retorno registrado com sucesso.',
        refreshFalhaNaoBloqueia: true,
      });
    } catch (error) {
      const parsed = parseTermosBloqueioError(error);
      if (parsed) {
        setTermoBloqueio({
          open: true,
          nomeProcedimento: parsed.nomeProcedimento || 'procedimento',
          faltantes: parsed.faltantes,
        });
        registrarResolucaoTermos(null, { faltantes: parsed.faltantes || [] });
        return;
      }
      console.error('Erro ao concluir retorno:', error);
      toast.error(error?.message || 'Erro ao concluir retorno.');
    } finally {
      finishJourneyLockRef.current = false;
      setIsSalvandoRetorno(false);
    }
  }, [
    agendaPrincipalRetorno,
    registrarResolucaoTermos,
    finalizarAtendimentoNavegacao,
    iniciarProcedimentoRetorno,
    mapaRetornoState,
    pacienteAtual?.cpf,
    resolvePacienteAtendimento,
    roleUserId,
    selectedPatientCpf,
    retornoResultadoPhotos,
    uploadEvaluationCapturedPhotos,
    uploadProcedureCapturedPhotos,
    journeyState,
    toast,
    askPlanoConcluidoClinica,
    resolverPlanejamentoIdParaConclusao,
    abrirAgendaRetornoClinica,
    resetJourney,
    fusoClinica,
    consultaEncerraNoServidor,
    consultaDeOutroPaciente,
    consultaDasFotos?.id,
    confirmarEnviosDaConsulta,
    encerrarConsultaNoServidor,
  ]);

  const ensurePfInFlightRef = useRef(null);
  const ensureProcedimentoFeitoForMapa = React.useCallback(
    async (paciente) => {
      if (ensurePfInFlightRef.current) {
        return ensurePfInFlightRef.current;
      }

      const run = (async () => {
        if (journeyState.isAgendaRetorno) {
          return loteProcedimentosFeitosIds[0] ? String(loteProcedimentosFeitosIds[0]) : null;
        }

        const catalogoId =
          journeyState.nomeProcedimentoCatalogoId != null &&
            String(journeyState.nomeProcedimentoCatalogoId).trim() !== ''
            ? String(journeyState.nomeProcedimentoCatalogoId).trim()
            : null;
        const nome = String(journeyState.nomeProcedimento || '').trim();

        if (!nome || !paciente?.id || !roleUserId) return null;
        if (!catalogoId) return null;

        const created = await getOrCreateProcedimentoFeitoId(paciente, {
          allowCreate: true,
          catalogoId,
        });
        if (created) return created;

        const agendaIdValido =
          journeyState.agendaId && UUID_REGEX_PROC.test(String(journeyState.agendaId))
            ? journeyState.agendaId
            : null;
        const planejamentoItemId = resolvePlanejamentoItemId(catalogoId);
        const idStr = await criarProcedimentoFeitoVinculado(paciente, {
          nome,
          roleUserId,
          observacao: String(journeyState.observacoesExecucao || '').trim() || null,
          agendaId: agendaIdValido,
          catalogoProcedimentoSaudeId: catalogoId,
          ...(planejamentoItemId ? { planejamentoItemId } : {}),
        });
        if (idStr) {
          persistirPfSessao(catalogoId, idStr);
          appendLotePfId(idStr);
          return idStr;
        }
        return null;
      })();

      ensurePfInFlightRef.current = run;
      try {
        return await run;
      } finally {
        if (ensurePfInFlightRef.current === run) {
          ensurePfInFlightRef.current = null;
        }
      }
    },
    [
      criarProcedimentoFeitoVinculado,
      getOrCreateProcedimentoFeitoId,
      journeyState.agendaId,
      journeyState.isAgendaRetorno,
      journeyState.nomeProcedimento,
      journeyState.nomeProcedimentoCatalogoId,
      journeyState.observacoesExecucao,
      resolvePlanejamentoItemId,
      roleUserId,
      persistirPfSessao,
      appendLotePfId,
      loteProcedimentosFeitosIds,
    ],
  );

  /**
   * Perguntas depois do encerrar ("Salvar como padrão?" e "Catálogo"), com as condições de hoje. Usada pelo encerrar
   * no servidor (nomes de `perguntasDaSessao`; orientações por item, decisão 6).
   * "Salvar como padrão?" é UMA pergunta por item com orientações definidas (`orientacoesPorItem`), comparando a lista
   * do item com o modelo do nome dele. NÃO DETERMINADO: a decisão 6 pede a chave `catalogoProcedimentoSaudeId`, mas
   * o modelo do perfil (`/perfil/orientacoes-template`) é por `procedimentoNome`; a chave usada é o nome do item.
   */
  const perguntarPadraoECatalogo = React.useCallback(
    async ({ nomesUnicos, orientacoesPorItem = [], jaVinculadoAoCatalogo }) => {
      for (const { nome: snapshotNome, orientacoes: orientacoesPayload } of orientacoesPorItem) {
        let tplSig = '';
        try {
          const tplRaw = await perfilApi.getOrientacoesTemplate(snapshotNome);
          const tplList = normalizeOrientacoesTemplateResponse(tplRaw);
          tplSig = orientacoesTemplateSignature(
            tplList.map((x) => ({ descricao: x.descricao, ordem: x.ordem }))
          );
        } catch (e) {
          if (e?.status !== 404 && e?.status !== 400) {
            console.warn('getOrientacoesTemplate:', e);
          }
        }
        const curSig = orientacoesTemplateSignature(orientacoesPayload);
        if (orientacoesPayload.length === 0 || (tplSig !== '' && tplSig === curSig)) continue;
        const saveTpl = await askFinishJourneyConfirm({
          title: 'Salvar como padrão?',
          message: `Salvar estas orientações como padrão para "${snapshotNome}"?`,
        });
        if (saveTpl) {
          try {
            await perfilApi.salvarOrientacoesTemplate(snapshotNome, orientacoesPayload);
          } catch {
            toast.error(`Não foi possível salvar o template de orientações para ${snapshotNome}.`);
          }
        }
      }

      let catalogNames = [];
      try {
        const cats = await catalogosApi.list();
        const arr = Array.isArray(cats) ? cats : cats?.content || [];
        catalogNames = (Array.isArray(arr) ? arr : [])
          .map((c) => String(c?.nomeProcedimento || '').trim().toLowerCase())
          .filter(Boolean);
      } catch (e) {
        console.warn('catalogos list:', e);
      }

      for (const snapshotNome of nomesUnicos) {
        if (!snapshotNome || ['procedimento', 'retorno'].includes(snapshotNome.toLowerCase())) {
          continue;
        }
        if (jaVinculadoAoCatalogo(snapshotNome)) {
          continue;
        }
        const hit = catalogNames.includes(snapshotNome.toLowerCase());
        if (!hit) {
          const add = await askFinishJourneyConfirm({
            title: 'Catálogo',
            message: `O procedimento "${snapshotNome}" não está no catálogo. Deseja cadastrá-lo?`,
          });
          if (add) {
            try {
              await catalogosApi.criar({ nomeProcedimento: snapshotNome });
              toast.success(`"${snapshotNome}" adicionado ao catálogo.`);
              catalogNames.push(snapshotNome.toLowerCase());
            } catch {
              toast.error(`Não foi possível cadastrar "${snapshotNome}" no catálogo.`);
            }
          }
        }
      }
    },
    [askFinishJourneyConfirm, toast]
  );

  const { setAttendanceStartTime } = journeyState;
  /**
   * Etapa 3: encerra a consulta numa transação no servidor (POST /atendimentos/{id}/encerrar) e, no sucesso, faz o
   * que o encerrar de hoje faz depois de gravar: as perguntas (nomes de todos os itens da consulta, P5; orientações
   * devolvidas), o modal de plano concluído e a saída. Consulta sem procedimento devolvido não pergunta nada.
   */
  const encerrarPeloServidor = React.useCallback(
    async ({ pularGateTermos }) => {
      const sCpf = String(selectedPatientCpf || pacienteAtual?.cpf || '').trim();
      const paciente = resolvePacienteAtendimento();

      const { validIso: returnIsoPre } = evaluateProximoRetornoStep5(
        journeyProcedureDateIso,
        journeyState.proximoRetornoDisplay,
        hojeDaClinica(fusoClinica)
      );

      const rawItem =
        journeyState.procedimentosSessao?.[0]?.planejamentoItemId ||
        (journeyState.nomeProcedimentoCatalogoId ? resolvePlanejamentoItemId(journeyState.nomeProcedimentoCatalogoId) : null) ||
        journeyState.planejamentoItemId ||
        null;
      const itemPlanoId = rawItem ? String(rawItem).replace(/_retorno$/, '').trim() : null;

      // RAMO COM PLANO: cria ANTES de encerrar (B-09). Falha => aborta, nada foi gravado ainda.
      if (returnIsoPre && paciente && roleUserId && itemPlanoId) {
        const ja = retornoAntecipadoRef.current;
        if (!(ja && ja.dataIso === returnIsoPre && ja.itemId === itemPlanoId)) {
          const criado = await registrarRetornoFuturo({
            paciente,
            roleUserId,
            dataRetornoIso: returnIsoPre,
            procedimentoOrigemId: null,
            planejamentoItemId: itemPlanoId,
          });
          if (!criado?.id) {
            toast.error(
              'Não foi possível agendar o retorno na data escolhida. Ajuste a data ou resolva o conflito na agenda antes de encerrar.'
            );
            return;
          }
          retornoAntecipadoRef.current = { dataIso: returnIsoPre, itemId: itemPlanoId, agendaId: criado.id };
        }
      }

      let resultado;
      try {
        resultado = await encerrarConsultaNoServidor({
          modo: 'COMPLETO',
          pularGateTermos: Boolean(pularGateTermos),
          // FF1 b: o id do item ativo é resolvido pelo hook depois de esvaziar a fila (o item pode nascer nela).
          indiceItemAtivo: journeyState.activeProcedureIndex ?? 0,
          // F5b: as orientações já estão em cada item (PATCH); o corpo do encerrar não as leva.
        });
      } catch (e) {
        const parsed = parseTermosBloqueioError(e);
        if (parsed) {
          setTermoBloqueio({
            open: true,
            nomeProcedimento: parsed.nomeProcedimento || 'procedimento',
            faltantes: parsed.faltantes,
          });
          registrarResolucaoTermos(null, { faltantes: parsed.faltantes || [] });
        }
        throw e;
      }
      const procedimentos = Array.isArray(resultado?.procedimentos) ? resultado.procedimentos : [];
      // F1: o servidor decide por item; o que ficou sem registro (sem termo assinado) é avisado, nunca silencioso.
      const itensSemRegistro = Array.isArray(resultado?.itensSemRegistro) ? resultado.itensSemRegistro : [];
      if (itensSemRegistro.length > 0) {
        const nomes = itensSemRegistro
          .map((it) => String(it?.procedimentoNome || '').trim())
          .filter(Boolean)
          .join(', ');
        toast.warning(
          `${itensSemRegistro.length} procedimento(s) não registrado(s): sem termo assinado${nomes ? ` (${nomes})` : ''}.`,
        );
      } else if (procedimentos.length === 0) {
        toast.warning('Nenhum procedimento foi registrado nesta consulta.');
      }
      if (procedimentos.length > 0) {
        // P5: com ao menos 1 procedimento devolvido, os nomes vêm de todos os itens da consulta (como hoje).
        const { nomesUnicos, jaVinculadoAoCatalogo } = perguntasDaSessao({
          procedimentosSessao: journeyState.procedimentosSessao,
          nomeProcedimento: journeyState.nomeProcedimento,
          nomeProcedimentoCatalogoId: journeyState.nomeProcedimentoCatalogoId,
        });
        // Decisão 6: por item, com a lista que o servidor gravou no procedimento desse item.
        const orientacoesPorItem = orientacoesPorItemParaPadrao(journeyState.procedimentosSessao, procedimentos);
        await perguntarPadraoECatalogo({ nomesUnicos, orientacoesPorItem, jaVinculadoAoCatalogo });
      }

      // RAMO SEM PLANO: depois do encerrar, com a origem real do DTO (campo certo: procedimentoFeitoId)
      if (returnIsoPre && paciente && roleUserId && !itemPlanoId) {
        const criado = await registrarRetornoFuturo({
          paciente,
          roleUserId,
          dataRetornoIso: returnIsoPre,
          procedimentoOrigemId: procedimentos[0]?.procedimentoFeitoId || null,
          planejamentoItemId: null,
        }).catch((err) => {
          console.warn('[encerrarAtendimento] Erro ao agendar retorno futuro:', err);
          return null;
        });
        if (!criado?.id) {
          toast.warning('Consulta encerrada, mas o retorno não pôde ser agendado. Agende-o pela agenda.');
        }
      }

      setAttendanceStartTime(null);

      if (loteConcluiuPlano(procedimentos)) {
        const planejamentoId = await resolverPlanejamentoIdParaConclusao(
          paciente,
          procedimentos,
          journeyState.journeyPlanejamentoCtx,
        );
        const escolha = await askPlanoConcluidoClinica(paciente, {
          planejamentoId,
          initialStep: 'decisao',
        });
        if (escolha === 'aceitar') {
          setConsultaModule(null);
          abrirAgendaRetornoClinica(paciente);
          resetJourney();
          return;
        }
        if (escolha === 'analisar') {
          await finalizarAtendimentoNavegacao(sCpf, {
            successMessage: 'Consulta finalizada. Revise o plano e clique em "Concluir plano" ao finalizar.',
            toastTipo: 'info',
            abaDestino: 'planos',
            refreshFalhaNaoBloqueia: true,
          });
          return;
        }
      }

      await finalizarAtendimentoNavegacao(sCpf, { refreshFalhaNaoBloqueia: true });
    },
    [
      registrarResolucaoTermos,
      abrirAgendaRetornoClinica,
      askPlanoConcluidoClinica,
      resolverPlanejamentoIdParaConclusao,
      encerrarConsultaNoServidor,
      finalizarAtendimentoNavegacao,
      fusoClinica,
      journeyProcedureDateIso,
      journeyState.activeProcedureIndex,
      journeyState.nomeProcedimento,
      journeyState.nomeProcedimentoCatalogoId,
      journeyState.procedimentosSessao,
      journeyState.proximoRetornoDisplay,
      pacienteAtual?.cpf,
      perguntarPadraoECatalogo,
      resetJourney,
      resolvePacienteAtendimento,
      roleUserId,
      selectedPatientCpf,
      setAttendanceStartTime,
      toast,
    ],
  );

  const encerrarAtendimento = React.useCallback(async (opts = {}) => {
    if (finishJourneyLockRef.current) return;
    finishJourneyLockRef.current = true;
    setIsFinishing(true);
    try {
      // Etapa 3: o encerrar é só pelo servidor. Sem a consulta no servidor, nada é gravado.
      if (!consultaEncerraNoServidor) {
        toast.error('Consulta não encontrada no servidor. Recarregue a página.');
        return;
      }
      const pularGateTermos = Boolean(opts.pularGateTermos);
      const pfDoCatalogoAtivo = pfIdNestaSessaoParaCatalogo(
        journeyState.nomeProcedimentoCatalogoId,
        journeyState.procedimentosSessao,
      );
      const bloqueadoPorTermos = bloqueioExecucaoTermos({
        resolucao: termosExecucaoBloqueio.resolucao,
        pfIdNestaSessao: pfDoCatalogoAtivo,
      });
      if (abortarEncerrarPorTermos({ bloqueadoPorTermos, pularGateTermos })) {
        setTermoBloqueio({
          open: true,
          nomeProcedimento: journeyState.nomeProcedimento || 'procedimento',
          faltantes: termosExecucaoBloqueio.resolucao?.faltantes || [],
        });
        toast.error('Assine os termos obrigatórios antes de finalizar o procedimento.');
        return;
      }
      await Promise.all([aguardarFotosPendentes(), aguardarMapaRascunho(), aguardarMapaRetorno()]);

      await encerrarPeloServidor({ pularGateTermos });
    } catch (error) {
      // F7: espera cancelada (saiu da consulta/trocou de paciente): silencioso, sem toast; segue como falha.
      if (error?.codigo === CODIGO_ESPERA_CANCELADA) throw error;
      console.error('Erro ao encerrar atendimento:', error);
      // Envio pendente: a mensagem exata (o getApiErrorToastMessage poderia trocá-la por "Sem conexão...").
      toast.error(
        error?.codigo === CODIGO_ENVIO_PENDENTE
          ? error.message
          : getApiErrorToastMessage(error, 'Erro ao encerrar atendimento.'),
      );
      throw error;
    } finally {
      finishJourneyLockRef.current = false;
      setIsFinishing(false);
    }
  }, [
    aguardarFotosPendentes,
    aguardarMapaRascunho,
    aguardarMapaRetorno,
    consultaEncerraNoServidor,
    encerrarPeloServidor,
    journeyState.nomeProcedimento,
    journeyState.nomeProcedimentoCatalogoId,
    journeyState.procedimentosSessao,
    setIsFinishing,
    termosExecucaoBloqueio.resolucao,
    toast,
  ]);

  const finishJourney = async () => {
    // Agora o finishJourney (chamado por outros botões de finalizar antigos) apenas delega para encerrarAtendimento
    await encerrarAtendimento();
  };

  const confirmEncerrarConsulta = React.useCallback(async (decision) => {
    // F1: o erro do 'finalizar' nunca é engolido; o encerrarAtendimento já avisa (sem toast duplicado aqui).
    let erroJaAvisado = false;
    try {
      setFinishingMode(decision);

      // Se existe uma promise de onBlur em andamento, esperamos ela terminar.
      // Isso garante que o anamnesePreenchimentoIdRef seja populado antes de decidirmos
      // se precisamos criar ou apenas atualizar o registro de anamnese.
      if (autoSaveAnamnesePromiseRef.current) {
        try {
          await autoSaveAnamnesePromiseRef.current;
        } catch {
          // Ignora falha do onBlur — o autoSaveAnamneseSilently abaixo tentará novamente
        }
      }

      // Sem consulta no servidor: se o onBlur já criou (ref preenchido), faz PATCH; senão cria agora.
      // Com consulta: os textos já foram no blur e o encerrar do servidor esvazia a fila; não grava aqui.
      if (!consultaEncerraNoServidor) {
        await autoSaveAnamneseSilently();
      }

      if (decision === 'finalizar') {
        try {
          if (consultaModule === 'retorno') {
            await handleConcluirRetorno();
          } else {
            await encerrarAtendimento({ pularGateTermos: true });
          }
        } catch (err) {
          erroJaAvisado = true;
          throw err;
        }
      } else {
        // "Apenas Sair": espera as fotos, o mapa e a fila; a consulta continua aberta no servidor (sem rota de
        // consulta). Não cria procedimento nem mexe em agenda.
        const [fotosNaoEnviadas] = await Promise.all([aguardarFotosPendentes(), aguardarMapaRascunho(), aguardarMapaRetorno()]);
        const { esvaziou: filaEsvaziou, tiposPendentes } = await guardarConsultaAntesDeSair();
        toast.success(textoDoApenasSair({ filaEsvaziou, tiposPendentes, fotosNaoEnviadas }));
        setConsultaModule(null);
        onSairConsulta();
      }
      setEncerrarConsultaOpen(false);
    } catch (e) {
      console.error('Erro ao encerrar consulta a partir do hub:', e);
      if (e?.codigo === CODIGO_ESPERA_CANCELADA) {
        // F7: espera cancelada (saiu da consulta): silencioso.
      } else if (decision !== 'finalizar') {
        toast.error(getApiErrorToastMessage(e, 'Não foi possível salvar o rascunho.'));
      } else if (!erroJaAvisado) {
        toast.error(getApiErrorToastMessage(e, 'Erro ao encerrar atendimento.'));
      }
    } finally {
      setFinishingMode(null);
    }
  }, [
    autoSaveAnamneseSilently,
    consultaEncerraNoServidor,
    handleConcluirRetorno,
    journeyState.isAgendaRetorno,
    journeyState.tipoAtendimento,
    journeyState.procedimentoFeitoOrigemId,
    journeyState.tipoProcedimentoCodigo,
    journeyState.observacoesExecucao,
    onSairConsulta,
    encerrarAtendimento,
    guardarConsultaAntesDeSair,
    aguardarFotosPendentes,
    aguardarMapaRascunho,
    aguardarMapaRetorno,
    consultaModule,
    toast,
  ]);

  const persistAnnotatedPhotoToGallery = React.useCallback(
    async (blob, opts = {}) => {
      if (!blob || !(blob instanceof Blob)) return { ok: false, skipped: true };
      const pid = pacienteAtual?.id;
      if (!pid) return { ok: false, skipped: true, reason: 'no_server_id' };
      const rid = roleUserId;
      if (!rid || !/^[0-9a-f-]{36}$/i.test(String(rid))) {
        toast.warning(
          'Selecione o profissional na barra de contexto para enviar a foto desenhada à galeria no servidor.'
        );
        return { ok: false, skipped: true };
      }

      try {
        const webp = await convertToWebP(blob, 0.85, 1920);
        const dataRefSessao = opts.dataReferencia || toLocalISODate(new Date());
        const isAvulso = Boolean(
          opts.isAvulso ||
          opts.destinoAvaliacao === 'avulso' ||
          journeyState.destinoAvaliacao === 'avulso' ||
          journeyState.isAvulso
        );
        const uploadOpts = {
          roleUserId: rid,
          dataReferencia: dataRefSessao,
          tipoFotoCodigo: opts.tipoFotoCodigo || 'AVALIACAO',
          legenda: formatGaleriaLegendaForUpload(GALERIA_CATEGORIA.AVALIACAO, '', { isAvulso }),
        };
        const targetAgendaId = opts.agendaId || journeyState.agendaId || null;
        if (targetAgendaId) uploadOpts.agendaId = targetAgendaId;
        const targetMapaId = opts.mapaId || ultimoMapaAvaliacaoRef.current?.mapaId || null;
        if (targetMapaId) uploadOpts.mapaId = targetMapaId;
        const targetAtendimentoId = opts.atendimentoId || consultaServidor.atual?.id || atendimentoIdConsultaRef.current || null;
        if (targetAtendimentoId) uploadOpts.atendimentoId = targetAtendimentoId;

        const res = await pacientesGaleriaApi.upload(pid, webp, uploadOpts);

        if (opts.index != null) {
          const currentPh = (cameraState.evaluationCapturedPhotos || [])[opts.index] || {};
          const entrada = montarEntradaFotoPersistida({
            res,
            opts,
            metaAtual: currentPh.meta,
          });
          cameraState.replaceEvaluationCapturedPhotoAt(opts.index, entrada);
        }

        if (pid) {
          void recarregarPlanosDoPaciente(pid);
        }
        return { ok: true, data: res };
      } catch (err) {
        console.warn('[persistAnnotatedPhotoToGallery] Falha ao persistir na galeria:', err);
        pendingAnnotatedGalleryBlobsRef.current.push(blob);
        return { ok: false, error: err };
      }
    },
    [pacienteAtual?.id, roleUserId, toast, journeyState.agendaId, recarregarPlanosDoPaciente, cameraState]
  );
  // @deprecated — substituído por activeView:'consulta'. Remover na v2 após confirmar que nenhum call site usa 'jornada'.
  const isJornadaView = activeView === 'jornada';
  const isConsultaView = activeView === 'consulta';
  /** Jornada e Consulta não montam o GlobalHeader: a identidade continua na Sidebar. */
  const identidadeNoHeader = !isJornadaView && !isConsultaView;
  const alertasClinicosConsulta = useAlertasClinicos(pacienteAtual?.id, {
    refreshKey: alertasClinicosRefreshKey,
    sexoPaciente: pacienteAtual?.sexo,
    onAlergiasResumo: (texto) => {
      mergePatientById?.(pacienteAtual?.id, (prev) => ({ ...prev, alergias: texto }));
    },
  });
  const handleSolicitacaoRespondida = () => {
    setAlertasClinicosRefreshKey((n) => n + 1);
    anamneseRef.current?.recarregarAposSolicitacao?.();
  };
  const { abrirSolicitacao, modaisSolicitacao } = useSolicitarAnamneseConsulta({
    paciente: {
      pacienteId: pacienteAtual?.id,
      nome: pacienteAtual?.nomeCompleto || pacienteAtual?.nome,
      cpf: pacienteAtual?.cpf,
      telefone: pacienteAtual?.telefone || pacienteAtual?.celular,
    },
    clinicaSlug: clinicaInfo?.slug,
    toast,
    onEnvioGerado: (d) => anamneseRef.current?.registrarEnvioSolicitacao?.(d),
    onEnvioLimpo: () => anamneseRef.current?.registrarEnvioSolicitacao?.(null),
    onRespondido: handleSolicitacaoRespondida,
  });
  const isAgendaView = activeView === 'agenda';
  const isPaginaPublica =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/c/');
  const isAnamnesePublica =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/anamnese');
  const isAssinaturaPublica =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/assinar');

  // Link aberto pelo paciente não tem sessão: precisa sair antes dos portões de acesso.
  if (isPaginaPublica) {
    return <ConfirmacaoPublicaPage />;
  }
  if (isAnamnesePublica) {
    return <AnamnesePage />;
  }
  if (isAssinaturaPublica) {
    return <PublicSignatureFlow />;
  }

  if (!authReady) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb]">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-[#00a88e] border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-[#00a88e] font-bold">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isLoggedIn) {
    return <LoginForm {...authState} handleLogin={entrar} />;
  }

  if (
    isLoggedIn &&
    authUser &&
    authReady &&
    (postLoginGate === null || postLoginGate === 'checking')
  ) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-[#00a88e] border-t-transparent" />
          <p className="font-bold text-[#00a88e]">Preparando sessão…</p>
        </div>
      </div>
    );
  }

  if (isLoggedIn && authReady && postLoginGate === 'profile') {
    return (
      <CompletarPerfil
        email={authUser?.email}
        onComplete={() => {
          // Re-dispara o effect de descoberta (deps incluem orgDiscoveryNonce).
          // /me já terá nomeCompleto → não volta a profile; evita hardcode cadastrar-clinica.
          setPostLoginGate('checking');
          setOrgDiscoveryNonce((n) => n + 1);
        }}
      />
    );
  }

  if (isLoggedIn && authReady && postLoginGate === 'cadastrar-clinica') {
    return (
      <CadastrarClinica
        onComplete={(organizacaoId) => {
          if (organizacaoId) setOrgId(String(organizacaoId));
          setPostLoginGate('ready');
        }}
      />
    );
  }

  if (isLoggedIn && authReady && postLoginGate === 'clinic') {
    return (
      <SelecionarClinica
        setOrgId={setOrgId}
        onComplete={() => {
          setPostLoginGate('ready');
        }}
      />
    );
  }

  // Sem o /me da clínica (permissões + fuso) nenhuma tela autenticada monta: nada decide "hoje" sem fuso.
  const estadoGate = isLoggedIn && authReady && postLoginGate === 'ready'
    ? estadoGateContexto({ orgId, contextStatus })
    : null;
  if (estadoGate) {
    return (
      <ContextoClinicaTela
        estado={estadoGate}
        onTentarDeNovo={() => {
          if (estadoGate === 'semClinica') {
            setPostLoginGate('checking');
            setOrgDiscoveryNonce((n) => n + 1);
          } else {
            recarregarContextoOrg();
          }
        }}
        onSair={sairManual}
      />
    );
  }

  // Redirecionamentos de rota (declarativos; depois de todos os hooks e dos portões).
  if (rota.entrar && !saidaManual.existe()) return <Navigate to={caminhos.pacientes()} replace />;
  if (activeView === 'consulta' && consultaModule == null) return <Navigate to={caminhos.pacientes()} replace />;
  if (activeView === 'configuracoes' && !canSeeConfig && configSection !== 'perfil') return <Navigate to={caminhos.pacientes()} replace />;
  if (activeView === 'gestao-equipe' && !canSeeConfigEquipe && !openingSelfProfile) {
    return <Navigate to={caminhos.pacientes()} replace />;
  }
  if (activeView === 'auditoria' && !canSeeConfigAuditoria) return <Navigate to={caminhos.pacientes()} replace />;
  if (rota.redirecionar) return <Navigate to={rota.redirecionar} replace />;

  const renderGlobalPageSlot = () => {
    switch (activeView) {
      case 'pacientes':
        return <PageSlot icon={Users} title="Pacientes" />;
      case 'agenda':
        return <PageSlot icon={CalendarDays} title="Agenda" />;
      case 'gestao-equipe':
        return <PageSlot icon={UserCog} title="Gestão de Equipe" />;
      case 'auditoria':
        return <PageSlot icon={History} title="Histórico / Auditoria" />;
      case 'configuracoes':
        return <PageSlot icon={Settings} title="Configurações" />;
      case 'notificacoes':
        return <PageSlot icon={Bell} title="Notificações" />;
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-dvh md:h-screen flex-col md:flex-row font-sans overflow-x-hidden bg-app-canvas text-app-ink md:overflow-hidden">
      {/* Guard de alterações não salvas no Horário de Atendimento */}
      <UnsavedChangesModal
        isOpen={bloqueio.state === 'blocked'}
        onContinue={() => bloqueio.reset?.()}
        onDiscard={() => {
          setIsDirtyFicha(false);
          setIsDirtyHorarios(false);
          setIsDirtyEquipe(false);
          bloqueio.proceed?.();
        }}
        message={
          isDirtyFicha && isDirtyHorarios
            ? 'Você tem alterações não salvas na ficha e no horário de atendimento. Deseja sair sem salvar?'
            : isDirtyFicha
              ? 'Você tem alterações não salvas na ficha de anamnese. Deseja sair sem salvar?'
              : isDirtyEquipe
                ? 'Você tem alterações não salvas na Gestão de equipe.'
                : undefined
        }
      />

      {/* Navegação lateral, presente em todas as telas autenticadas. */}
      <Sidebar
        activeView={activeView}
        irParaTela={(v) => irParaTela(v, { guarda: true })}
        handleLogout={sairManual}
        authUser={authUser}
        onRailWidthPxChange={setSidebarRailWidthPx}
        clinicaNome={clinicaInfo.nome}
        clinicaLogoUrl={clinicaInfo.logoUrl}
        perfilNomeCompleto={perfilInfo.nomeCompleto}
        perfilApelido={perfilInfo.apelido}
        perfilFotoUrl={perfilInfo.fotoUrl}
        onOpenClinicaSettings={onOpenClinicaSettings}
        onOpenPerfilSettings={onOpenPerfilSettings}
        identidadeNoHeader={identidadeNoHeader}
        pendenciasEquipe={pendenciasEquipe}
      />

      {/* Main Content */}
      <main
        className={`flex flex-1 flex-col h-full min-h-0 ${isJornadaView || isConsultaView
          ? 'overflow-hidden pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-0'
          : isAgendaView
            ? 'overflow-hidden max-lg:overflow-y-auto pb-[var(--bottom-nav-h)]'
            : `overflow-y-auto pb-[var(--bottom-nav-h)]`
          }`}
      >
        {/* F7: aviso de alterações que não entraram; no topo do shell, em qualquer tela (consulta, pacientes, perfil). */}
        {alteracoesNaoEntraram ? (
          <div className="w-full shrink-0 px-3 pt-2 sm:px-6">
            <AlteracoesNaoEntraram
              quantidade={alteracoesNaoEntraram.quantidade}
              itens={alteracoesNaoEntraram.itens}
              onCopiar={copiarAlteracoesNaoEntraram}
              onDescartar={descartarAlteracoesNaoEntraram}
            />
          </div>
        ) : null}
        {isJornadaView && (
          <header
            className={`border-b border-app-border shadow-app-card ${isJornadaView
              ? 'sticky top-0 z-10 shrink-0 bg-[#f8fbfb] px-4 py-6 sm:px-6 md:px-10 sm:py-8'
              : `z-0 bg-white ${activeView === 'configuracoes'
                ? 'px-4 sm:px-5 md:px-8 lg:px-10 py-3 sm:py-3.5 md:py-4'
                : 'px-4 sm:px-6 md:px-10 py-6 sm:py-8'
              }`
              }`}
          >
            {/* @deprecated — substituído por activeView:'consulta'. Remover na v2 após confirmar que nenhum call site usa 'jornada'. */}
            {activeView === 'jornada' ? (
              <>
                <JourneyPatientContextHeader
                  pacienteAtual={pacienteAtual}
                  onCancelJourney={onCancelJourney}
                  getPatientInitials={getPatientInitials}
                />
                <Stepper currentStep={currentStep} />
              </>
            ) : null}
          </header>
        )}
        {/* @deprecated — substituído por isConsultaView + consultaModule. Remover na v2 após confirmar que nenhum call site usa 'jornada'. */}
        {isJornadaView ? (
          <>
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto w-full max-w-[1600px] p-3 pb-28 [-webkit-overflow-scrolling:touch] sm:p-6 md:px-8 md:pt-8 md:pb-28">
                  <div className={`rounded-[20px] border border-app-border bg-white shadow-app-card ${currentStep === 1
                    ? 'p-3 pb-4 sm:p-5 sm:pb-5 md:p-6 md:pb-6'
                    : 'p-4 pb-5 sm:p-8 sm:pb-6 md:pb-8'
                    }`}>
                    <div key={currentStep} className="animate-in fade-in slide-in-from-right-4 duration-200">
                      {currentStep === 1 && (
                        <Step2Anamnese
                          onAutoSaveAnamnese={autoSaveAnamneseSilently}
                          ref={anamneseRef}
                          queixa={journeyState.queixa}
                          setQueixa={journeyState.setQueixa}
                          expectativas={journeyState.expectativas}
                          setExpectativas={journeyState.setExpectativas}
                          pacienteId={pacienteAtual?.id || null}
                          pacienteSexo={pacienteAtual?.sexo || null}
                          pacienteNome={pacienteAtual?.nomeCompleto || pacienteAtual?.nome || ''}
                          pacienteCpf={pacienteAtual?.cpf || ''}
                          pacienteTelefone={pacienteAtual?.telefone || pacienteAtual?.celular || ''}
                          getPreenchimentoAnamneseId={() => anamnesePreenchimentoIdRef.current}
                          onPersistirAnamneseHub={salvarAnamneseAntesDeAvancar}
                          roleUserId={roleUserId}
                          step2Errors={journeyState.step2Errors}
                          setStep2Errors={journeyState.setStep2Errors}
                          savedAnamneseState={journeyState.step2AnamneseDraft}
                          onSavedAnamneseStateChange={journeyState.setStep2AnamneseDraft}
                          respostasAnamnese={journeyState.respostasAnamnese}
                          salvarRespostaAnamnese={journeyState.salvarRespostaAnamnese}
                          setRespostasAnamnese={journeyState.setRespostasAnamnese}
                          onQueixaVisibilityChange={setQueixaVisivel}
                          perfilClinicoDraft={journeyState.step2PerfilClinicoDraft ?? null}
                          onPerfilClinicoDraftChange={journeyState.setStep2PerfilClinicoDraft ?? (() => { })}
                        />
                      )}

                      {currentStep === 2 && (
                        <Step3Evaluation
                          pacienteId={pacienteAtual?.id ?? null}
                          roleUserId={roleUserId ?? null}
                          sidebarInsetPx={sidebarRailWidthPx}
                          observacoes={journeyState.observacoesAvaliacao}
                          setObservacoes={journeyState.setObservacoesAvaliacao}
                          pendingCapture={pendingMapeamentoCapture}
                          onCaptureConsumed={() => setPendingMapeamentoCapture(null)}
                          onPrepareCapture={handlePrepareMapeamentoCapture}
                          onGerarPlanoSuccess={(result) => {
                            if (result?.planejamentoId) {
                              journeyState.setJourneyPlanejamentoCtx({
                                planejamentoId: result.planejamentoId,
                                itemIdByCatalogo: result.itemIdByCatalogo ?? {},
                                procedimentosComPontos: Array.isArray(result.procedimentosComPontos)
                                  ? result.procedimentosComPontos
                                  : [],
                              });
                            }
                          }}
                          onStepComplete={(planoSnapshot) => {
                            if (planoSnapshot?.planejamentoId) {
                              journeyState.setJourneyPlanejamentoCtx({
                                planejamentoId: planoSnapshot.planejamentoId,
                                itemIdByCatalogo: planoSnapshot.itemIdByCatalogo ?? {},
                                procedimentosComPontos: Array.isArray(planoSnapshot.procedimentosComPontos)
                                  ? planoSnapshot.procedimentosComPontos
                                  : [],
                              });
                            }
                            setCurrentStep(3);
                          }}
                          profissionalLogadoNome={perfilInfo?.nomeCompleto ?? ''}
                          onAgendarPlanejamentoItem={(row, onSaved) => {
                            if (!pacienteAtual?.id || !roleUserId) return;
                            agendaSchedule.openCreateModalForPatient(
                              {
                                id: pacienteAtual.id,
                                nome: pacienteAtual.nome,
                                telefone:
                                  pacienteAtual.telefone ||
                                  pacienteAtual.phone ||
                                  pacienteAtual.telefoneNumero ||
                                  pacienteAtual.telefonePrincipal ||
                                  '',
                              },
                              {
                                catalogoProcedimentoSaudeIds: [
                                  String(row.catalogoProcedimentoSaudeId).trim(),
                                ],
                                planejamentoItemId: row.planejamentoItemId,
                                planejamentoItemIdPorCatalogo: {
                                  [String(row.catalogoProcedimentoSaudeId).trim()]:
                                    row.planejamentoItemId,
                                },
                                profissionalRoleUserId: roleUserId,
                                onAgendaSaved: onSaved,
                              }
                            );
                          }}
                        />
                      )}

                      {currentStep === 3 && (
                        <Step3Termos
                          atendimentoId={consultaServidor.atual?.id ?? null}
                          termoLido={journeyState.termoLido}
                          setTermoLido={journeyState.setTermoLido}
                          termoAssinaturaDataUrl={journeyState.termoAssinaturaDataUrl}
                          setTermoAssinaturaDataUrl={journeyState.setTermoAssinaturaDataUrl}
                          setTermoAssinado={journeyState.setTermoAssinado}
                          profissionalAssinaturaDataUrl={journeyState.profissionalAssinaturaDataUrl}
                          setProfissionalAssinaturaDataUrl={journeyState.setProfissionalAssinaturaDataUrl}
                          step4Errors={journeyState.step4Errors}
                          setStep4Errors={journeyState.setStep4Errors}
                          termosAssinados={journeyState.termosAssinados}
                          setTermosAssinados={journeyState.setTermosAssinados}
                          termosPendentesIds={journeyState.termosPendentesIds}
                          setTermosPendentesIds={journeyState.setTermosPendentesIds}
                          termoTitulo={journeyTermoTitulo || undefined}
                          termoConteudo={journeyTermoConteudo || undefined}
                          onTermoChange={(id) => journeyState.setTermoSelecionadoId(id)}
                          pacienteId={pacienteAtual?.id ?? null}
                          procedimentoFeitoId={loteProcedimentosFeitosIds[0] ?? null}
                          roleUserId={roleUserId ?? null}
                          onAssinaturaSalva={handleTermoAssinaturaSalva}
                          catalogoIds={catalogoIdsConsulta}
                          exigirFilaVinculo
                          termoFocoId={termoFocoId}
                          onAbrirMetodosAssinatura={handleNavigateToMetodosAssinatura}
                          pacienteCtx={buildPacienteCtx(pacienteAtual)}
                          clinicaCtx={{
                            nome: clinicaInfo?.nome,
                            cnpj: clinicaInfo?.cnpj,
                            endereco: clinicaInfo?.endereco,
                            telefone: clinicaInfo?.telefone,
                            clinicSlug: clinicaInfo?.slug
                          }}
                          profissionalCtx={{
                            nome: perfilInfo?.nomeCompleto,
                            cpf: perfilInfo?.cpf || perfilInfo?.crm,
                            telefone: perfilInfo?.telefone
                          }}
                          nomeProcedimento={journeyState.nomeProcedimento}
                          setNomeProcedimento={journeyState.setNomeProcedimento}
                          setNomeProcedimentoCatalogoId={journeyState.setNomeProcedimentoCatalogoId}
                          procedimentos={journeyState.procedimentosSessao}
                        />
                      )}

                      {currentStep === 4 && (
                        <Step4Procedimento
                          onAutoSaveProcedimento={autoSaveProcedimentoSilently}
                onObservacaoExecucaoBlur={onObservacaoExecucaoBlur}
                          pacienteIdForProcedures={pacienteAtual?.id || null}
                          nomeProcedimento={journeyState.nomeProcedimento}
                          setNomeProcedimento={journeyState.setNomeProcedimento}
                          setNomeProcedimentoCatalogoId={journeyState.setNomeProcedimentoCatalogoId}
                          setProcedimentoDoCatalogo={journeyState.setProcedimentoDoCatalogo}
                          procedimentosSessao={journeyState.procedimentosSessao}
                          setProcedimentosSessao={journeyState.setProcedimentosSessao}
                          onValidarTermosCatalogo={validarTermosDoCatalogo}
                          execucaoBloqueadaPorTermos={execucaoBloqueadaPorTermos}
                          termosValidando={termosValidando}
                          titulosTermosFaltantes={titulosFaltantes(termosExecucaoBloqueio.resolucao)}
                          resolucao={termosExecucaoBloqueio.resolucao}
                          consentimentosAguardandoExecucao={consentimentosAguardandoExecucao(termosExecucaoBloqueio.resolucao)}
                          onIrParaTermosGate={handleIrParaTermosGate}
                          observacoesExecucao={journeyState.observacoesExecucao}
                          setObservacoesExecucao={journeyState.setObservacoesExecucao}
                          procedureCapturedPhotos={cameraState.procedureCapturedPhotos}
                          procedurePhotoMax={cameraState.EVALUATION_PHOTO_MAX}
                          onProcedureUploadFiles={(files, cat) =>
                            cameraState.uploadProcedureFiles(files, cat)
                          }
                          onProcedureOpenCamera={
                            (execucaoBloqueadaPorTermos || termosValidando) ? undefined : cameraState.openPhotoModal
                          }
                          onClearMapaCaptureIntent={() => { mapaAplicacaoCaptureVistaRef.current = null; }}
                          onProcedureRemovePhoto={removerFotoProcedimento}
                          step4Errors={journeyState.step4Errors}
                          setStep4Errors={journeyState.setStep4Errors}
                          fotosAvaliacao={fotosAvaliacaoParaProcedimento}
                          onProcedureFotoCategoriaSync={cameraState.setProcedureFotoCategoria}
                          onProcedureAnnotatePhoto={openProcedurePhotoAnnotation}
                          urlArquivoReserva={urlArquivoReservaDaFoto}
                          mapaState={mapaAplicacaoState}
                          roleUserId={roleUserId}
                          procedimentoFeitoId={loteProcedimentosFeitosIds[0]}
                          catalogoId={journeyState.nomeProcedimentoCatalogoId}
                          planejamentoItemId={resolvePlanejamentoItemId(
                            journeyState.nomeProcedimentoCatalogoId,
                          )}
                          planejamentoId={journeyState.journeyPlanejamentoCtx?.planejamentoId ?? null}
                          journeyPlanejamentoCtx={journeyState.journeyPlanejamentoCtx}
                          procedimentosComPontos={
                            journeyState.journeyPlanejamentoCtx?.procedimentosComPontos ?? []
                          }
                          sidebarInsetPx={sidebarRailWidthPx}
                          pendingMapaCapture={pendingMapaAplicacaoCapture}
                          onMapaCaptureConsumed={() => setPendingMapaAplicacaoCapture(null)}
                          onPrepareMapaCapture={handlePrepareMapaAplicacaoCapture}
                          onEnsureProcedimento={async () => {
                            const cat = journeyState.nomeProcedimentoCatalogoId;
                            const ok = await garantirTermosAntesDeIniciar(
                              cat,
                              journeyState.nomeProcedimento
                            );
                            if (!ok) return null;
                            return ensureProcedimentoFeitoForMapa(pacienteAtual);
                          }}
                        />
                      )}

                      {currentStep === 5 && (
                        <Step5Finalization
                          key={String(journeyState.nomeProcedimento || '')}
                          procedimentosLote={journeyState.procedimentosSessao?.length > 0 ? journeyState.procedimentosSessao : procedimentosLote}
                          procedureDateIso={journeyProcedureDateIso}
                          itensOrientacoes={itensOrientacoes}
                          setOrientacoesDoItem={setOrientacoesDoItem}
                          itensSemOrientacaoMarcada={itensSemOrientacaoMarcada}
                          step5Errors={journeyState.step5Errors}
                          setStep5Errors={journeyState.setStep5Errors}
                          pacienteNome={pacienteAtual?.nomeCompleto ?? pacienteAtual?.nome ?? ''}
                          pacienteIdade={pacienteAtual?.idade ?? null}
                          pacienteCpf={pacienteAtual?.cpf ?? ''}
                          telefonePaciente={
                            pacienteAtual?.telefone ||
                            pacienteAtual?.phone ||
                            pacienteAtual?.telefoneNumero ||
                            pacienteAtual?.telefonePrincipal ||
                            ''
                          }
                          nomeProcedimento={journeyState.nomeProcedimento ?? ''}
                          observacoesProcedimento={journeyState.observacoesExecucao ?? ''}
                          queixa={journeyState.queixa ?? ''}
                          alertasAnamnese={[]}
                          alertasAlergia={[]}
                          profissionalAssinaturaDataUrl={journeyState.profissionalAssinaturaDataUrl ?? ''}
                          termoAssinaturaDataUrl={journeyState.termoAssinaturaDataUrl ?? ''}
                          profAssinaturaTimestamp={null}
                          patAssinaturaTimestamp={null}
                          termoTitulo={journeyTermoTitulo ?? ''}
                          fotosAvaliacao={fotosAvaliacaoParaProcedimento}
                          fotosProcedimento={cameraState.procedureCapturedPhotos ?? []}
                          nomeUsuario={
                            authUser?.nome || authUser?.name || authUser?.email || authUser?.username || ''
                          }
                          onAnnotateEvaluationPhoto={openEvaluationPhotoAnnotationFromSummary}
                          onAnnotateProcedurePhoto={openProcedurePhotoAnnotation}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
              {photoAnnotationScope != null &&
                photoAnnotationIndex != null &&
                (photoAnnotationScope === 'procedure'
                  ? (cameraState.procedureCapturedPhotos || [])[photoAnnotationIndex]
                  : (cameraState.evaluationCapturedPhotos || [])[photoAnnotationIndex]) ? (
                <MapeamentoFullscreenOverlay
                  open={true}
                  scope={photoAnnotationScope}
                  photos={
                    photoAnnotationScope === 'procedure'
                      ? cameraState.procedureCapturedPhotos || []
                      : cameraState.evaluationCapturedPhotos || []
                  }
                  editingIndex={photoAnnotationIndex}
                  setEditingIndex={setPhotoAnnotationIndex}
                  onSelectCapturedPhoto={(i) => {
                    if (photoAnnotationScope === 'evaluation') {
                      handleSelectCapturedPhoto(i);
                    }
                    setPhotoAnnotationIndex(i);
                  }}
                  foto={
                    (photoAnnotationScope === 'procedure'
                      ? cameraState.procedureCapturedPhotos || []
                      : cameraState.evaluationCapturedPhotos || [])[photoAnnotationIndex]
                  }
                  onSalvarFotoAnotada={
                    photoAnnotationScope === 'procedure'
                      ? salvarFotoProcedimentoAnotada
                      : handleAnnotatedCaptureSaved
                  }
                  onAnnotatedCaptureSaved={handleAnnotatedCaptureSaved}
                  persistAnnotatedPhotoToGallery={persistAnnotatedPhotoToGallery}
                  aguardarFotosPendentes={aguardarFotosPendentes}
                  obterFotoId={obterFotoIdConsulta}
                  onClose={closeJourneyPhotoAnnotation}
                  pacienteId={pacienteAtual?.id}
                  roleUserId={roleUserId}
                  atendimentoId={consultaAtualServidor?.id || consultaServidor?.atual?.id || atendimentoIdConsultaRef.current || null}
                  procedimentosIniciais={
                    photoAnnotationScope === 'procedure'
                      ? journeyState.procedimentosSessao || []
                      : procedimentosIniciaisAvaliacao
                  }
                  planoContexto={planoContextoAvaliacao}
                />
              ) : null}

              <div
                className="pointer-events-none fixed inset-x-0 bottom-0 z-[30] hidden md:block"
                style={{ paddingLeft: sidebarRailWidthPx }}
              >
                <div className="pointer-events-auto border-t border-[#e2e8f0] bg-white px-6 py-4 shadow-[0_-4px_24px_rgba(15,23,42,0.06)]">
                  <div className="mx-auto grid w-full max-w-[1600px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
                    <div className="flex justify-start">
                      <button
                        type="button"
                        onClick={prevStep}
                        disabled={currentStep === 1 || isFinishing}
                        className={`flex items-center justify-center gap-2 rounded-xl border-[2px] px-5 py-2.5 text-[13px] font-semibold outline-none transition-all ${currentStep === 1 || isFinishing
                          ? 'cursor-not-allowed border-[#e2e8f0] bg-[#f8fbfb] text-[#94a3b8]'
                          : 'border-[#e2e8f0] bg-white text-[#00a88e] hover:border-[#00a88e]/40 hover:bg-[#f0fdf9]'
                          }`}
                      >
                        <ChevronLeft className="h-4 w-4" strokeWidth={3} /> Anterior
                      </button>
                    </div>
                    <p className="text-center text-[12px] font-medium text-[#94a3b8]">
                      Etapa {currentStep} de 5
                    </p>
                    <div className="flex justify-end">
                      {currentStep < 5 ? (
                        <button
                          type="button"
                          onClick={handleNextStep}
                          disabled={isFinishing || (currentStep === 1 && step1Busy)}
                          className="flex h-11 items-center justify-center gap-2 rounded-xl border border-transparent bg-[#00a88e] px-6 text-[14px] font-semibold text-white shadow-sm outline-none transition-all hover:bg-[#00967f] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {currentStep === 1 && step1Busy ? 'Salvando…' : 'Próximo'}{' '}
                          {!(currentStep === 1 && step1Busy) && (
                            <ChevronRight className="h-4 w-4" strokeWidth={3} />
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleNextStep}
                          disabled={isFinishing || !orientacoesOk}
                          className={`flex h-11 items-center justify-center gap-2 rounded-xl border border-transparent px-6 text-[14px] font-semibold shadow-sm outline-none transition-all ${orientacoesOk &&
                            !isFinishing
                            ? 'animate-pulse bg-[#22c55e] text-white hover:bg-[#16a34a]'
                            : 'cursor-not-allowed bg-[#f1f5f9] text-[#64748b]'
                            }`}
                        >
                          {isFinishing
                            ? 'Salvando...'
                            : !orientacoesOk
                              ? 'Confirme as orientações para finalizar'
                              : 'Finalizar Atendimento ✓'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-[125] flex h-16 min-h-[4rem] items-center gap-2 border-t border-[#e2e8f0] bg-white px-3 pb-[env(safe-area-inset-bottom)] pt-1 md:hidden">
              <button
                type="button"
                onClick={prevStep}
                disabled={currentStep === 1 || isFinishing}
                className={`flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-xl border-[2px] px-4 text-[14px] font-semibold ${currentStep === 1 || isFinishing
                  ? 'cursor-not-allowed border-[#e2e8f0] bg-[#f8fbfb] text-[#94a3b8]'
                  : 'border-[#e2e8f0] bg-white text-[#00a88e] active:border-[#00a88e]/40'
                  }`}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={3} aria-hidden />
                <span>Anterior</span>
              </button>
              <p className="min-w-0 flex-1 text-center text-[11px] font-medium text-[#94a3b8]">
                Etapa {currentStep} de 5
              </p>
              <button
                type="button"
                onClick={handleNextStep}
                disabled={
                  isFinishing ||
                  (currentStep === 1 && step1Busy) ||
                  (currentStep === 5 && !orientacoesOk)
                }
                className={`flex min-h-[44px] max-w-[160px] flex-1 items-center justify-center gap-1 rounded-xl border border-transparent px-3 text-[14px] font-semibold text-white ${currentStep < 5
                  ? isFinishing || (currentStep === 1 && step1Busy)
                    ? 'cursor-not-allowed bg-[#00a88e]/50'
                    : 'bg-[#00a88e] active:bg-[#00967f]'
                  : orientacoesOk &&
                    !isFinishing
                    ? 'animate-pulse bg-[#22c55e] active:bg-[#16a34a]'
                    : 'cursor-not-allowed bg-[#f1f5f9] text-[#64748b]'
                  }`}
              >
                {currentStep < 5 ? (
                  currentStep === 1 && step1Busy ? (
                    'Salvando…'
                  ) : (
                    <>
                      Próximo <ChevronRight className="h-4 w-4" strokeWidth={3} aria-hidden />
                    </>
                  )
                ) : isFinishing ? (
                  'Salvando...'
                ) : !orientacoesOk ? (
                  'Finalizar'
                ) : (
                  'Finalizar ✓'
                )}
              </button>
            </div>
          </>
        ) : isConsultaView ? (
          <>
            <header className="sticky top-0 z-10 flex shrink-0 flex-col gap-3 border-b border-app-border bg-[#f8fbfb] px-4 py-4 shadow-app-card sm:px-6 sm:py-6 md:px-10">
              <ConsultaModuleHeader
                paciente={pacienteAtual}
                module={consultaModule}
                isRetorno={journeyState.isAgendaRetorno}
                onBack={consultaModule !== 'hub' ? handleBackToHub : undefined}
                getPatientInitials={getPatientInitials}
              />
              {/* Sempre visível: ausência de dado ≠ ausência de risco — o painel decide
                  o estado (crítico / vigente sem críticos / nenhuma anamnese preenchida). */}
              {/* key: trocar de módulo zera o detalhe aberto ("Ver tudo" não fica preso). */}
              <AlertasClinicosPanel
                key={consultaModule}
                variant="hub"
                resumo={alertasClinicosConsulta.resumo}
                isLoading={alertasClinicosConsulta.isLoading}
                onSolicitarAnamnese={
                  consultaDeOutroPaciente
                    ? () => toast.error(AVISO_CONSULTA_DE_OUTRO_PACIENTE)
                    : abrirSolicitacao
                }
              />
            </header>
            <PerfilLateralConsulta
              key={pacienteAtual?.id ?? 'sem-paciente'}
              paciente={pacienteAtual}
              bloqueadoMotivo={consultaDeOutroPaciente ? AVISO_CONSULTA_DE_OUTRO_PACIENTE : null}
              planosSomenteLeitura={consultaModule === 'planejamento'}
              avisoPlanosSomenteLeitura={AVISO_PLANOS_SO_LEITURA_NO_PAINEL}
              perfilProps={{
                getPatientInitials,
                onAgendarPaciente: (p) => agendaSchedule.openCreateModalForPatient(p),
                onAgendarPlanoItem: handleAgendarPlanoItem,
                onAgendarRetornoPlanoItem: handleAgendarRetornoPlanoItem,
                onReagendarPlanoItem: handleReagendarPlanoItem,
                onPlanoConcluido: handlePlanoConcluidoAposBaixa,
                onUpdatePatient: handleUpdatePatientProfile,
                onAddGalleryFiles: handleAddGalleryFiles,
                onDeleteGalleryPhoto: handleDeleteGalleryPhoto,
                mergePatientById,
                refreshPatients: refreshPatientsAndPagedList,
                roleUserId,
                clinicaInfo,
                perfilInfo,
                patientListBump,
              }}
            >
            <ConsultaViewShell compact={consultaModule === 'anamnese'}>
              <div key={consultaModule} className="animate-in fade-in slide-in-from-right-4 duration-200">
                {consultaModule === 'hub' ? (
                  <ConsultaHub
                    paciente={pacienteAtual}
                    isRetorno={journeyState.isAgendaRetorno}
                    onSelectModule={trocarModuloPeloUsuario}
                    onIniciarRetornoAvulso={handleIniciarRetornoAvulso}
                    onEncerrarConsulta={requestEncerrarConsulta}
                    getPatientInitials={getPatientInitials}
                    catalogoIds={catalogoIdsConsulta}
                    planejamentoItemIds={planejamentoItemIdsDaSessao(catalogoIdsConsulta, journeyState.procedimentosSessao)}
                    exigirFilaVinculo={exigirFilaTermos}
                    nomeProcedimento={journeyState.nomeProcedimento}
                    atoJaIniciado={Boolean(pfIdCatalogoAtivo)}
                    termosDaConsulta={termosDaConsulta}
                    atendimentoId={consultaServidor.atual?.id ?? null}
                    onTermosBloqueio={({ nomeProcedimento, faltantes }) => {
                      // F3: a resolução do hub pode estar velha; o que a releitura da consulta já tem ASSINADO não bloqueia.
                      const restantes = faltantesDoItem({ faltantes: faltantes || [] }, termosDaConsulta);
                      if (restantes.length === 0) {
                        trocarModuloPeloUsuario('procedimento');
                        return;
                      }
                      setTermoBloqueio({
                        open: true,
                        nomeProcedimento: nomeProcedimento || 'procedimento',
                        faltantes: restantes,
                      });
                      registrarResolucaoTermos(catalogoIdsConsulta[0] || null, { faltantes: faltantes || [] });
                    }}
                  />
                ) : null}
                {consultaModule === 'retorno' ? (
                  <ConsultaRetornoFlow
                    pacienteId={pacienteAtual?.id}
                    procedimentoFeitoOrigemId={journeyState.procedimentoFeitoOrigemId}
                    planejamentoItemId={
                      (
                        journeyState.procedimentosSessao?.[journeyState.activeProcedureIndex || 0]?.planejamentoItemId ||
                        (journeyState.nomeProcedimentoCatalogoId ? resolvePlanejamentoItemId(journeyState.nomeProcedimentoCatalogoId) : null) ||
                        journeyState.planejamentoItemId ||
                        null
                      )?.replace?.(/_retorno$/, '') || null
                    }
                    catalogoId={journeyState.nomeProcedimentoCatalogoId}
                    nomeProcedimento={journeyState.nomeProcedimento}
                    procedimentosSessao={journeyState.procedimentosSessao}
                    setProcedimentosSessao={journeyState.setProcedimentosSessao}
                    activeProcedureIndex={journeyState.activeProcedureIndex}
                    setActiveProcedureIndex={journeyState.setActiveProcedureIndex}
                    onOrigemResolved={journeyState.setProcedimentoFeitoOrigemId}
                    mapaRetornoState={mapaRetornoState}
                    retornoAvaliacao={journeyState.retornoAvaliacao}
                    setRetornoAvaliacao={journeyState.setRetornoAvaliacao}
                    houveRetoque={journeyState.houveRetoque}
                    setHouveRetoque={journeyState.setHouveRetoque}
                    evaluationCapturedPhotos={retornoResultadoPhotos}
                    evaluationPhotoMax={cameraState.EVALUATION_PHOTO_MAX}
                    onEvaluationUploadFiles={uploadRetornoResultadoFiles}
                    onEvaluationRemovePhoto={removerFotoRetornoResultado}
                    procedureCapturedPhotos={cameraState.procedureCapturedPhotos ?? []}
                    onProcedureUploadFiles={(files, cat) => cameraState.uploadProcedureFiles(files, cat)}
                    onProcedureRemovePhoto={removerFotoProcedimento}
                    onProcedureOpenCamera={(cat) => {
                      if (cat) cameraState.setProcedureFotoCategoria(cat);
                      cameraState.openPhotoModal();
                    }}
                    onConcluirRetorno={handleConcluirRetorno}
                    isConcluirBusy={isSalvandoRetorno}
                    pendingMapaCapture={pendingMapaRetornoCapture}
                    onMapaCaptureConsumed={() => setPendingMapaRetornoCapture(null)}
                    onPrepareMapaCapture={handlePrepareMapaRetornoCapture}
                  />
                ) : null}
                {consultaModule === 'anamnese' ? (
                  <>
                    {!clinicaInfo?.anamnesePadraoId ? (
                      <div className="mb-4 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[13px] font-medium text-[#92400e]">
                        Nenhuma ficha padrão de anamnese configurada. Defina em Configurações → Anamnese → Fichas.
                      </div>
                    ) : null}
                    <Step2Anamnese
                      onAutoSaveAnamnese={autoSaveAnamneseSilently}
                      ref={anamneseRef}
                      queixa={journeyState.queixa}
                      setQueixa={journeyState.setQueixa}
                      expectativas={journeyState.expectativas}
                      setExpectativas={journeyState.setExpectativas}
                      pacienteId={pacienteAtual?.id || null}
                      pacienteSexo={pacienteAtual?.sexo || null}
                      pacienteNome={pacienteAtual?.nomeCompleto || pacienteAtual?.nome || ''}
                      pacienteCpf={pacienteAtual?.cpf || ''}
                      pacienteTelefone={pacienteAtual?.telefone || pacienteAtual?.celular || ''}
                      getPreenchimentoAnamneseId={() => anamnesePreenchimentoIdRef.current}
                      onPersistirAnamneseHub={salvarAnamneseAntesDeAvancar}
                      roleUserId={roleUserId}
                      step2Errors={journeyState.step2Errors}
                      setStep2Errors={journeyState.setStep2Errors}
                      savedAnamneseState={journeyState.step2AnamneseDraft}
                      onSavedAnamneseStateChange={journeyState.setStep2AnamneseDraft}
                      respostasAnamnese={journeyState.respostasAnamnese}
                      salvarRespostaAnamnese={journeyState.salvarRespostaAnamnese}
                      setRespostasAnamnese={journeyState.setRespostasAnamnese}
                      onQueixaVisibilityChange={setQueixaVisivel}
                      perfilClinicoDraft={journeyState.step2PerfilClinicoDraft ?? null}
                      onPerfilClinicoDraftChange={journeyState.setStep2PerfilClinicoDraft ?? (() => { })}
                      consultaMode
                      esperarFilaAvaliacao={esperarFilaAvaliacao}
                      onCampoAvaliacaoBlur={onCampoAvaliacaoBlur}
                      onConcluirAnamnese={handleConcluirAnamnese}
                      isConcluirAnamneseBusy={step1Busy}
                      onSolicitarAoPaciente={abrirSolicitacao}
                      onSolicitacaoRespondida={handleSolicitacaoRespondida}
                    />
                  </>
                ) : null}
                {consultaModule === 'avaliacao' ? (
                  <ConsultaAvaliacaoFlow
                    queixa={journeyState.queixa}
                    setQueixa={journeyState.setQueixa}
                    expectativas={journeyState.expectativas}
                    setExpectativas={journeyState.setExpectativas}
                    observacoesAvaliacao={journeyState.observacoesAvaliacao}
                    setObservacoesAvaliacao={journeyState.setObservacoesAvaliacao}
                    onCampoAvaliacaoBlur={onCampoAvaliacaoBlur}
                    esperarFilaAvaliacao={esperarFilaAvaliacao}
                    evaluationCapturedPhotos={cameraState.evaluationCapturedPhotos ?? []}
                    evaluationPhotoMax={cameraState.EVALUATION_PHOTO_MAX}
                    onEvaluationUploadFiles={cameraState.uploadPhotoFiles}
                    onEvaluationRemovePhoto={removerFotoAvaliacao}
                    onAnnotatePhoto={openEvaluationPhotoAnnotationForConsulta}
                    urlArquivoReserva={urlArquivoReservaDaFoto}
                    onConcluirAvaliacao={handleConcluirAvaliacao}
                  />
                ) : null}
                {consultaModule === 'planejamento' ? (
                  <PlanosTab
                    ref={planosTabRef}
                    variant="consulta"
                    gravacaoBloqueada={consultaDeOutroPaciente}
                    pacienteId={pacienteAtual?.id ?? null}
                    roleUserId={roleUserId ?? null}
                    pacienteNome={pacienteAtual?.nome ?? ''}
                    paciente={pacienteAtual}
                    onVoltar={handleBackToHub}
                    onPlanoModificado={() => recarregarPlanosDoPaciente(pacienteAtual?.id)}
                    onSelectProcedimentoParaConsulta={handleSelectProcedimentoDoPlano}
                    onAgendarItem={(item, onSaved) =>
                      handleAgendarPlanoItem(pacienteAtual, item, onSaved)
                    }
                    onAgendarRetornoItem={(item, onSaved) =>
                      handleAgendarRetornoPlanoItem(pacienteAtual, item, onSaved)
                    }
                    onConcluirComRetorno={(plano, refresh) =>
                      handleConcluirPlanoComRetorno(pacienteAtual, plano, refresh)
                    }
                    onPlanoConcluido={() => handlePlanoConcluidoAposBaixa(pacienteAtual)}
                    procedimentosAvaliados={journeyState.procedimentosAvaliados}
                    destinoAvaliacao={journeyState.destinoAvaliacao}
                    onLimparProcedimentosAvaliados={() => {
                      journeyState.setProcedimentosAvaliados([]);
                      journeyState.setDestinoAvaliacao(null);
                    }}
                  />
                ) : null}
                {consultaModule === 'termos' ? (
                  <Step3Termos
                    atendimentoId={consultaServidor.atual?.id ?? null}
                    termosDaConsulta={termosDaConsulta}
                    gravarEstadoTermos={gravarEstadoTermos}
                    enviarAssinaturaPelaFila={enviarAssinaturaPelaFila}
                    termoLido={journeyState.termoLido}
                    setTermoLido={journeyState.setTermoLido}
                    termoAssinaturaDataUrl={journeyState.termoAssinaturaDataUrl}
                    setTermoAssinaturaDataUrl={journeyState.setTermoAssinaturaDataUrl}
                    setTermoAssinado={journeyState.setTermoAssinado}
                    profissionalAssinaturaDataUrl={journeyState.profissionalAssinaturaDataUrl}
                    setProfissionalAssinaturaDataUrl={journeyState.setProfissionalAssinaturaDataUrl}
                    step4Errors={journeyState.step4Errors}
                    setStep4Errors={journeyState.setStep4Errors}
                    termosAssinados={journeyState.termosAssinados}
                    setTermosAssinados={journeyState.setTermosAssinados}
                    termosPendentesIds={journeyState.termosPendentesIds}
                    setTermosPendentesIds={journeyState.setTermosPendentesIds}
                    termoTitulo={journeyTermoTitulo || undefined}
                    termoConteudo={journeyTermoConteudo || undefined}
                    onTermoChange={(id) => journeyState.setTermoSelecionadoId(id)}
                    pacienteId={pacienteAtual?.id ?? null}
                    procedimentoFeitoId={loteProcedimentosFeitosIds[0] ?? null}
                    roleUserId={roleUserId ?? null}
                    onAssinaturaSalva={handleTermoAssinaturaSalva}
                    catalogoIds={catalogoIdsConsulta}
                    exigirFilaVinculo={exigirFilaTermos}
                    termoFocoId={termoFocoId}
                    onAbrirMetodosAssinatura={handleNavigateToMetodosAssinatura}
                    pacienteCtx={buildPacienteCtx(pacienteAtual)}
                    clinicaCtx={{
                      nome: clinicaInfo?.nome,
                      cnpj: clinicaInfo?.cnpj,
                      endereco: clinicaInfo?.endereco,
                      telefone: clinicaInfo?.telefone,
                    }}
                    profissionalCtx={{
                      nome: perfilInfo?.nomeCompleto,
                      cpf: perfilInfo?.cpf || perfilInfo?.crm,
                      telefone: perfilInfo?.telefone,
                    }}
                    nomeProcedimento={journeyState.nomeProcedimento}
                    setNomeProcedimento={journeyState.setNomeProcedimento}
                    setNomeProcedimentoCatalogoId={journeyState.setNomeProcedimentoCatalogoId}
                    procedimentos={journeyState.procedimentosSessao}
                    onConcluir={() => {
                      const temProcedimento = Boolean(journeyState.nomeProcedimento) || (journeyState.procedimentosSessao && journeyState.procedimentosSessao.length > 0);
                      trocarModuloPeloUsuario(temProcedimento ? 'procedimento' : 'hub');
                    }}
                  />
                ) : null}
                {consultaModule === 'procedimento' && !journeyState.isAgendaRetorno ? (
                  <ConsultaProcedimentoFlow
                    pacienteIdForProcedures={pacienteAtual?.id || null}
                    nomeProcedimento={journeyState.nomeProcedimento}
                    setNomeProcedimento={journeyState.setNomeProcedimento}
                    setNomeProcedimentoCatalogoId={journeyState.setNomeProcedimentoCatalogoId}
                    setProcedimentoDoCatalogo={journeyState.setProcedimentoDoCatalogo}
                    catalogoId={journeyState.nomeProcedimentoCatalogoId || journeyState.procedimentosSessao?.[0]?.catalogoProcedimentoSaudeId || null}
                    procedimentosLote={journeyState.procedimentosSessao?.length > 0 ? journeyState.procedimentosSessao : procedimentosLote}
                    setProcedimentosLote={journeyState.setProcedimentosSessao}
                    journeyPlanejamentoCtx={journeyState.journeyPlanejamentoCtx}
                    activeProcedimentoIndex={journeyState.activeProcedureIndex}
                    setActiveProcedimentoIndex={journeyState.setActiveProcedureIndex}
                    updateProcedureByIndex={journeyState.updateProcedureByIndex}
                    observacoesExecucao={journeyState.observacoesExecucao}
                    setObservacoesExecucao={journeyState.setObservacoesExecucao}
                    onObservacaoExecucaoBlur={onObservacaoExecucaoBlur}
                    procedureCapturedPhotos={cameraState.procedureCapturedPhotos}
                    setProcedureCapturedPhotos={cameraState.setProcedureCapturedPhotos}
                    procedurePhotoMax={cameraState.EVALUATION_PHOTO_MAX}
                    onProcedureUploadFiles={(files, cat) => cameraState.uploadProcedureFiles(files, cat)}
                    onProcedureOpenCamera={
                      (execucaoBloqueadaPorTermos || termosValidando) ? undefined : cameraState.openPhotoModal
                    }
                    onClearMapaCaptureIntent={() => { mapaAplicacaoCaptureVistaRef.current = null; }}
                    onProcedureRemovePhoto={removerFotoProcedimento}
                    step4Errors={journeyState.step4Errors}
                    setStep4Errors={journeyState.setStep4Errors}
                    fotosAvaliacao={fotosAvaliacaoParaProcedimento}
                    onProcedureFotoCategoriaSync={cameraState.setProcedureFotoCategoria}
                    onProcedureAnnotatePhoto={openProcedurePhotoAnnotation}
                    urlArquivoReserva={urlArquivoReservaDaFoto}
                    mapaState={mapaAplicacaoState}
                    roleUserId={roleUserId}
                    procedimentoFeitoId={loteProcedimentosFeitosIds[0]}
                    planejamentoItemId={resolvePlanejamentoItemId(
                      journeyState.nomeProcedimentoCatalogoId,
                    )}
                    planejamentoId={journeyState.journeyPlanejamentoCtx?.planejamentoId ?? null}
                    procedimentosComPontos={
                      journeyState.journeyPlanejamentoCtx?.procedimentosComPontos ?? []
                    }
                    sidebarInsetPx={sidebarRailWidthPx}
                    pendingMapaCapture={pendingMapaAplicacaoCapture}
                    onMapaCaptureConsumed={() => setPendingMapaAplicacaoCapture(null)}
                    onPrepareMapaCapture={handlePrepareMapaAplicacaoCapture}
                    onValidarTermosCatalogo={validarTermosDoCatalogo}
                    execucaoBloqueadaPorTermos={execucaoBloqueadaPorTermos}
                    termosValidando={termosValidando}
                    titulosTermosFaltantes={titulosFaltantes(termosExecucaoBloqueio.resolucao)}
                    resolucao={termosExecucaoBloqueio.resolucao}
                    consentimentosAguardandoExecucao={consentimentosAguardandoExecucao(termosExecucaoBloqueio.resolucao)}
                    onIrParaTermosGate={handleIrParaTermosGate}
                    onEnsureProcedimento={async () => {
                      const cat = journeyState.nomeProcedimentoCatalogoId;
                      const ok = await garantirTermosAntesDeIniciar(
                        cat,
                        journeyState.nomeProcedimento
                      );
                      if (!ok) return null;
                      // Na consulta o mapa é rascunho do item; o procedimento só nasce no encerrar.
                      if (!journeyState.isAgendaRetorno) return null;
                      return ensureProcedimentoFeitoForMapa(pacienteAtual);
                    }}
                    procedureDateIso={journeyProcedureDateIso}
                    itensOrientacoes={itensOrientacoes}
                    setOrientacoesDoItem={setOrientacoesDoItem}
                    itensSemOrientacaoMarcada={itensSemOrientacaoMarcada}
                    step5Errors={journeyState.step5Errors}
                    setStep5Errors={journeyState.setStep5Errors}
                    pacienteNome={pacienteAtual?.nome ?? ''}
                    pacienteIdade={pacienteAtual?.idade ?? null}
                    pacienteCpf={pacienteAtual?.cpf ?? ''}
                    telefonePaciente={
                      pacienteAtual?.telefone ||
                      pacienteAtual?.phone ||
                      pacienteAtual?.telefoneNumero ||
                      pacienteAtual?.telefonePrincipal ||
                      ''
                    }
                    queixa={journeyState.queixa ?? ''}
                    profissionalAssinaturaDataUrl={journeyState.profissionalAssinaturaDataUrl ?? ''}
                    termoAssinaturaDataUrl={journeyState.termoAssinaturaDataUrl ?? ''}
                    termoTitulo={journeyTermoTitulo ?? ''}
                    nomeUsuario={
                      authUser?.nome || authUser?.name || authUser?.email || authUser?.username || ''
                    }
                    onAnnotateEvaluationPhoto={openEvaluationPhotoAnnotationFromSummary}
                    onAnnotateProcedurePhoto={openProcedurePhotoAnnotation}
                    encerrarAtendimento={encerrarAtendimento}
                    isSalvandoProcedimento={isSalvandoProcedimento}
                    isFinishing={isFinishing}
                    toast={toast}
                  />
                ) : null}
                {consultaModule !== 'hub' && consultaModule !== 'retorno' ? (
                  <ConsultaEncerrarFooter onEncerrarConsulta={requestEncerrarConsulta} isFinishing={isFinishing} />
                ) : null}
              </div>
            </ConsultaViewShell>
            </PerfilLateralConsulta>
            {modaisSolicitacao}

            <ConsultaEncerrarConfirmModal
              open={encerrarConsultaOpen}
              message={getEncerrarConsultaMessage(consultaModule, pacienteAtual?.nome)}
              onCancel={cancelEncerrarConsulta}
              onConfirm={confirmEncerrarConsulta}
              finishingMode={finishingMode}
              procedimentoSemTermo={execucaoBloqueadaPorTermos}
            />

            {/* Modal: alterações não salvas na Anamnese */}
            {unsavedWarningOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="unsaved-warning-title"
                className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
              >
                <div className="relative flex w-full max-w-sm flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl">
                  {/* X de fechar */}
                  <button
                    type="button"
                    onClick={() => setUnsavedWarningOpen(false)}
                    disabled={unsavedWarningSaving}
                    className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                    aria-label="Fechar aviso"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <div className="px-6 pb-2 pt-6">
                    <h3 id="unsaved-warning-title" className="text-[16px] font-bold text-[#0f172a]">
                      Sair sem salvar?
                    </h3>
                  </div>
                  <div className="px-6 pb-4 pt-2">
                    <p className="text-[14px] leading-relaxed text-[#475569]">
                      A anamnese tem alterações que ainda não foram salvas. O que deseja fazer?
                    </p>
                  </div>

                  <div className="flex gap-3 border-t border-slate-100 px-6 py-4">
                    {/* Sair sem salvar */}
                    <button
                      type="button"
                      disabled={unsavedWarningSaving}
                      onClick={() => {
                        setUnsavedWarningOpen(false);
                        trocarModuloPeloUsuario('hub');
                      }}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[14px] font-semibold text-[#64748b] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    >
                      Sair sem salvar
                    </button>

                    {/* Salvar */}
                    <button
                      type="button"
                      disabled={unsavedWarningSaving}
                      onClick={async () => {
                        setUnsavedWarningSaving(true);
                        try {
                          await handleConcluirAnamnese();
                        } finally {
                          setUnsavedWarningSaving(false);
                          setUnsavedWarningOpen(false);
                        }
                      }}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#00a88e] px-4 py-3 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#00967f] disabled:opacity-50"
                    >
                      {unsavedWarningSaving ? (
                        <>
                          <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                          </svg>
                          Salvando…
                        </>
                      ) : (
                        'Salvar'
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <ConsultaRetornoOrigemModal
              key={retornoAvulsoPickerOpen ? `retorno-origem-${pacienteAtual?.id}` : 'retorno-origem-closed'}
              open={retornoAvulsoPickerOpen}
              pacienteId={pacienteAtual?.id}
              onClose={() => setRetornoAvulsoPickerOpen(false)}
              onConfirm={handleRetornoAvulsoPaiEscolhido}
            />

            {photoAnnotationScope != null &&
              photoAnnotationIndex != null &&
              (photoAnnotationScope === 'procedure'
                ? (cameraState.procedureCapturedPhotos || [])[photoAnnotationIndex]
                : (cameraState.evaluationCapturedPhotos || [])[photoAnnotationIndex]) ? (
              <MapeamentoFullscreenOverlay
                open={true}
                scope={photoAnnotationScope}
                photos={
                  photoAnnotationScope === 'procedure'
                    ? cameraState.procedureCapturedPhotos || []
                    : cameraState.evaluationCapturedPhotos || []
                }
                editingIndex={photoAnnotationIndex}
                setEditingIndex={setPhotoAnnotationIndex}
                onSelectCapturedPhoto={(i) => {
                  if (photoAnnotationScope === 'evaluation') {
                    handleSelectCapturedPhoto(i);
                  }
                  setPhotoAnnotationIndex(i);
                }}
                foto={
                  (photoAnnotationScope === 'procedure'
                    ? cameraState.procedureCapturedPhotos || []
                    : cameraState.evaluationCapturedPhotos || [])[photoAnnotationIndex]
                }
                onSalvarFotoAnotada={
                  photoAnnotationScope === 'procedure'
                    ? salvarFotoProcedimentoAnotada
                    : handleAnnotatedCaptureSaved
                }
                onAnnotatedCaptureSaved={handleAnnotatedCaptureSaved}
                persistAnnotatedPhotoToGallery={persistAnnotatedPhotoToGallery}
                aguardarFotosPendentes={aguardarFotosPendentes}
                obterFotoId={obterFotoIdConsulta}
                onClose={closeJourneyPhotoAnnotation}
                pacienteId={pacienteAtual?.id}
                roleUserId={roleUserId}
                atendimentoId={consultaAtualServidor?.id || consultaServidor?.atual?.id || atendimentoIdConsultaRef.current || null}
                procedimentosIniciais={
                  photoAnnotationScope === 'procedure'
                    ? journeyState.procedimentosSessao || []
                    : procedimentosIniciaisAvaliacao
                }
                planoContexto={planoContextoAvaliacao}
              />
            ) : null}
          </>
        ) : (
          <>
            <GlobalHeader
              activeView={activeView}
              pageSlot={renderGlobalPageSlot()}
              onPatientSelect={handleGlobalPatientSelect}
              onNovoPaciente={handleGlobalNovoPaciente}
              onAgendamento={handleGlobalAgendamento}
              onOpenNotificacoes={handleOpenNotificacoes}
              notificacoesRefreshKey={notifVersion}
              patientSearchQuery={patientSearchQuery}
              setPatientSearchQuery={setPatientSearchQuery}
              authUser={authUser}
              clinicaNome={clinicaInfo.nome}
              clinicaLogoUrl={clinicaInfo.logoUrl}
              perfilNomeCompleto={perfilInfo.nomeCompleto}
              perfilApelido={perfilInfo.apelido}
              perfilFotoUrl={perfilInfo.fotoUrl}
              onOpenClinicaSettings={onOpenClinicaSettings}
              onOpenPerfilSettings={onOpenPerfilSettings}
              atalhoConsulta={
                canStartAtendimento && minhasCarregadas && !previaAtiva ? (
                  <AtalhoConsulta
                    minhas={minhasConsultas}
                    onEntrar={handleAtalhoEntrar}
                    onEscolherPaciente={handleAtalhoEscolherPaciente}
                  />
                ) : null
              }
            />
            <div
              className={`w-full mx-auto ${activeView === 'gestao-equipe' || activeView === 'auditoria' ? 'max-w-none bg-[#f8fafc]' : activeView === 'configuracoes'
                ? 'px-3 pt-2 pb-3 sm:px-6 sm:pt-3 sm:pb-6 md:px-8 md:pt-4 md:pb-8 max-w-[1100px] md:max-w-none lg:max-w-[min(100%,1380px)] xl:max-w-[min(100%,1600px)] 2xl:max-w-[min(100%,1800px)] 3xl:max-w-[min(100%,1960px)] 4xl:max-w-[min(100%,2200px)]'
                : isAgendaView
                  ? 'flex min-h-0 flex-1 flex-col overflow-hidden px-3 pt-1 pb-3 sm:px-5 sm:pt-2 sm:pb-4 md:px-6 lg:px-6 lg:py-2 xl:px-8 max-w-[1100px] md:max-w-none lg:max-w-[min(100%,1420px)] xl:max-w-[min(100%,1680px)] 2xl:max-w-[min(100%,1720px)] 3xl:max-w-[min(100%,1880px)] 4xl:max-w-[min(100%,2080px)]'
                  : activeView === 'pacientes'
                    ? 'px-3 pt-1 pb-6 sm:px-5 sm:pt-2 sm:pb-8 md:px-6 md:pt-2 md:pb-8 lg:px-8 lg:pt-3 lg:pb-10 xl:px-10 max-w-[1100px] md:max-w-none lg:max-w-[min(100%,1420px)] xl:max-w-[min(100%,1680px)] 2xl:max-w-[min(100%,1920px)] 3xl:max-w-[min(100%,2080px)] 4xl:max-w-[min(100%,2320px)] flex flex-col'
                    : 'p-3 sm:p-6 md:p-8 max-w-[1600px] 3xl:max-w-[2000px]'
                }`}
            >
              <div
                className={
                  isAgendaView
                    ? 'flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4 lg:p-3'
                    : activeView === 'pacientes'
                      ? 'flex flex-col p-4 sm:p-5 md:p-6 lg:p-8 pb-6 sm:pb-8'
                      : (activeView === 'gestao-equipe' || activeView === 'auditoria') ? 'procedi-equipe-content' : activeView === 'configuracoes'
                        ? 'rounded-[20px] border border-app-border bg-white px-4 pt-3 pb-5 shadow-app-card sm:px-6 sm:pt-4 sm:pb-6 md:px-8 md:pt-5 md:pb-8'
                        : 'rounded-[20px] border border-app-border bg-white p-4 pb-5 shadow-app-card sm:p-8 sm:pb-6'
                }
              >

                {activeView === 'pacientes' && (
                  <RoleGuard requiredPermission={PERMISSOES.PACIENTE_VER} minLevel="NIVEL_1" showError>
                    <PatientsView
                      isRecepcionista={isRecepcionista}
                      patients={patients}
                      patientView={patientView}
                      selectedPatientCpf={selectedPatientCpf}
                      setSelectedPatientCpf={setSelectedPatientCpf}
                      patientDetailTab={patientDetailTab}
                      rota={rota}
                      pacienteNaoEncontrado={pacienteNaoEncontrado}
                      pacienteCarregando={pacienteCarregando}
                      semRetornoFilter={patientState.semRetornoFilter}
                      irPara={navigate}
                      patientSearchQuery={patientSearchQuery}
                      setPatientSearchQuery={setPatientSearchQuery}
                      getPatientInitials={getPatientInitials}
                      onCreatePatient={handleCreatePatientFromPatients}
                      onStartAttendance={handleAgendaStartAttendance}
                      onVoltarConsulta={handleVoltarConsulta}
                      onAgendarPaciente={(p) => agendaSchedule.openCreateModalForPatient(p)}
                      onAgendarPlanoItem={handleAgendarPlanoItem}
                      onAgendarRetornoPlanoItem={handleAgendarRetornoPlanoItem}
                      onReagendarPlanoItem={handleReagendarPlanoItem}
                      onPlanoConcluido={handlePlanoConcluidoAposBaixa}
                      onUpdatePatient={handleUpdatePatientProfile}
                      onAddGalleryFiles={handleAddGalleryFiles}
                      onDeleteGalleryPhoto={handleDeleteGalleryPhoto}
                      onPatientCreated={refreshPatientsAndPagedList}
                      clinicaInfo={clinicaInfo}
                      perfilInfo={perfilInfo}
                      mergePatientById={mergePatientById}
                      refreshPatients={refreshPatientsAndPagedList}
                      patientListItems={patientListItems}
                      patientListPage={patientListPage}
                      setPatientListPage={setPatientListPage}
                      patientListLoading={patientListLoading}
                      patientListMeta={patientListMeta}
                      patientListSortBy={patientListSortBy}
                      setPatientListSortBy={setPatientListSortBy}
                      statusPlanoFilter={statusPlanoFilter}
                      setStatusPlanoFilter={setStatusPlanoFilter}
                      anamneseDesatualizadaFilter={anamneseDesatualizadaFilter}
                      setAnamneseDesatualizadaFilter={setAnamneseDesatualizadaFilter}
                      semAgendamentoFuturoFilter={semAgendamentoFuturoFilter}
                      setSemAgendamentoFuturoFilter={setSemAgendamentoFuturoFilter}
                      ehNovoFilter={ehNovoFilter}
                      setEhNovoFilter={setEhNovoFilter}
                      ehAniversarianteFilter={ehAniversarianteFilter}
                      setEhAniversarianteFilter={setEhAniversarianteFilter}
                      patientListBump={patientListBump}
                      kpi={kpiState}
                      kpiLoading={kpiState.loading}
                      nomeUsuario={perfilInfo.nomeCompleto}
                      onNavigateToAgenda={() => irParaTela('agenda', { guarda: true })}
                      roleUserId={roleUserId}
                      patientQuickFilter={patientQuickFilter}
                      setPatientQuickFilter={setPatientQuickFilter}
                      captureProfileNavSnapshot={captureProfileNavSnapshot}
                      navigateProfilePatient={navigateProfilePatient}
                      profileNav={profileNav}
                      clearProfileNavSnapshot={clearProfileNavSnapshot}
                      agendaSchedule={agendaSchedule}
                      onSlotCancelar={canDeleteAgenda ? (target) => {
                        const row = scheduleRowFromTarget(target) || (target?.agendaId ? { agenda: target } : null);
                        if (row) setScheduleCancelRow(row);
                      } : null}
                    />
                  </RoleGuard>
                )}

                {activeView === 'configuracoes' && (
                  <RoleGuard condition={canSeeConfig || configSection === 'perfil' || canSeeMeuPerfil} showError>
                    <ConfiguracoesView
                      key={`${orgId}-${roleUserId}`}
                      canSeeAnamnese={canSeeConfigAnamnese}
                      canSeeProcedimentos={canSeeConfigProcedimentos}
                      canSeeTermos={canSeeConfigTermos}
                      canSeePerfil={canSeeMeuPerfil}
                      canSeeClinica={canSeeConfigClinica}
                      canSeeAgendaConfig={canSeeConfigAgenda}
                      canSeeEquipe={canSeeConfigEquipe}
                      configSection={configSection}
                      irParaSecao={irParaSecao}
                      onClinicaAtualizada={(nome, logoUrl) => {
                        setClinicaInfo((prev) => ({
                          ...prev,
                          ...(nome ? { nome } : {}),
                          ...(logoUrl != null ? { logoUrl } : {}),
                        }));
                        void recarregarClinicaInfo();
                      }}
                      onPerfilAtualizado={(data) => setPerfilInfo((prev) => ({ ...prev, ...data }))}
                      onNavigateAgenda={handleAgendarComProfissional}
                      onSelectPatient={canSeePacientes ? handleOpenPatientFromEquipe : undefined}
                      onEquipeInvalidate={() => {
                        agendaSchedule.refreshEquipe?.();
                        recarregarPendencias();
                      }}
                      onPacientesCatalogRefresh={refreshPatientsAndPagedList}
                      onDisponibilidadeInvalidate={handleDisponibilidadeInvalidate}
                      onDirtyHorariosChange={setIsDirtyHorarios}
                      onDirtyFichaChange={setIsDirtyFicha}
                    />
                  </RoleGuard>
                )}

                {activeView === 'gestao-equipe' && (
                  <RoleGuard condition={canSeeConfigEquipe || openingSelfProfile} showError>
                    <div className="w-full">
                      <GestaoUsuariosView
                        key={`${orgId}-${roleUserId}`}
                        onPerfilAtualizado={(data) => setPerfilInfo((previous) => ({ ...previous, ...data }))}
                        onDisponibilidadeInvalidate={handleDisponibilidadeInvalidate}
                        onEquipeInvalidate={() => {
                          agendaSchedule.refreshEquipe?.();
                          recarregarPendencias();
                        }}
                        onNavigateAgenda={handleAgendarComProfissional}
                        onSelectPatient={canSeePacientes ? handleOpenPatientFromEquipe : undefined}
                        onEquipeDirtyChange={setIsDirtyEquipe}
                      />
                    </div>
                  </RoleGuard>
                )}

                {activeView === 'auditoria' && (
                  <RoleGuard condition={canSeeConfigAuditoria} showError>
                    <div className="w-full">
                      <AuditoriaView />
                    </div>
                  </RoleGuard>
                )}

                {activeView === 'notificacoes' && (
                  <NotificacoesView
                    onVoltar={handleVoltarNotificacoes}
                    onNavigateToCatalogo={handleNavigateToCatalogo}
                    onNavigateToAgenda={handleNavigateToAgenda}
                    onNotificacoesChanged={handleNotificacoesChanged}
                  />
                )}

                {activeView === 'agenda' && (
                  <RoleGuard requiredPermission={PERMISSOES.AGENDA_VER} minLevel="NIVEL_1" showError>
                    <div className="flex min-h-0 flex-1 flex-col">
                      <AgendaDashboard
                        agenda={agendaSchedule}
                        patients={patients}
                        clinicaNome={clinicaInfo.nome}
                        clinicaSlug={clinicaInfo.slug}
                        profissionalNome={perfilInfo.nomeCompleto || roleNome}
                        onStartAttendance={handleAgendaStartAttendance}
                        onVoltarConsulta={handleVoltarConsulta}
                        onSlotCancelar={canDeleteAgenda ? (target) => {
                          const row = scheduleRowFromTarget(target) || (target?.agendaId ? { agenda: target } : null);
                          if (row) setScheduleCancelRow(row);
                        } : null}
                        onSlotReagendar={handleSlotReagendar}
                        shortcutsBlocked={Boolean(scheduleCancelRow?.agenda)}
                        agendaIdAlvo={rota.agendaId}
                        onAbrirDetalhe={(id) => navigate(caminhos.agenda(id))}
                        onFecharDetalhe={() => navigate(caminhos.agenda())}
                      />
                    </div>
                  </RoleGuard>
                )}

                {/* @deprecated — 'jornada' legado; 'consulta' reservado para ConsultaHub (render-block). */}
                {rota.naoEncontrado && <PaginaNaoEncontrada />}
                {!rota.naoEncontrado && !['jornada', 'consulta', 'pacientes', 'agenda', 'configuracoes', 'gestao-equipe', 'auditoria', 'notificacoes'].includes(activeView) && (
                  <div className="p-6 rounded-2xl border border-app-border bg-app-surface text-[#64748b] font-bold text-[14px]">
                    Visao nao encontrada.
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </main>

      {!isJornadaView && !isConsultaView ? (
        <MobileNavigation
          activeView={activeView}
          pathname={location.pathname}
          irParaTela={(v) => irParaTela(v, { guarda: true })}
          pendenciasEquipe={pendenciasEquipe}
          onLogout={sairManual}
        />
      ) : null}

      <TermoBloqueioModal
        open={termoBloqueio.open}
        nomeProcedimento={termoBloqueio.nomeProcedimento}
        faltantes={termoBloqueio.faltantes}
        onClose={() => setTermoBloqueio((prev) => ({ ...prev, open: false }))}
        onIrParaTermos={irParaTermosFaltantes}
      />

      {sessionTimeout.showWarning && (
        <SessionTimeoutWarningModal
          deadlineTs={sessionTimeout.deadlineTs}
          onStay={sessionTimeout.handleStay}
          onLogout={sessionTimeout.handleLogoutNow}
        />
      )}

      {minhasConsultas.length > 0 && (
        <PresencaConsultaModal
          minhas={minhasConsultas}
          confirmarPresenca={consultaServidor.confirmarPresenca}
          reler={consultaServidor.reler}
          onErro={(mensagem) => toast.error(mensagem)}
        />
      )}

      <PlanoConcluidoClinicaModal
        open={planoConcluidoModal.open}
        pacienteNome={planoConcluidoModal.pacienteNome}
        initialStep={planoConcluidoModal.initialStep}
        planejamentoId={planoConcluidoModal.planejamentoId}
        onConcluirPlano={concluirPlanoPeloModal}
        onAnalisarPlano={() => closePlanoConcluidoModal('analisar')}
        onRecusar={() => closePlanoConcluidoModal('recusar')}
        onAceitar={() => closePlanoConcluidoModal('aceitar')}
      />

      {finishJourneyModal ? (
        <div className="fixed inset-0 z-[400] flex items-center justify-center bg-slate-900/45 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-journey-modal-title"
            className="w-full max-w-md rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h4 id="finish-journey-modal-title" className="text-[16px] font-bold text-[#0f172a]">
                {finishJourneyModal.title}
              </h4>
              <button
                type="button"
                onClick={() => closeFinishJourneyModal(false)}
                className="shrink-0 rounded-lg p-2 text-[#64748b] hover:bg-[#f1f5f9]"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-3 text-[14px] font-medium leading-relaxed text-[#475569]">{finishJourneyModal.message}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => closeFinishJourneyModal(false)}
                className="h-10 rounded-lg border border-[#e2e8f0] bg-white px-4 text-[13px] font-semibold text-[#64748b] hover:bg-[#f8fafc]"
              >
                {finishJourneyModal.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => closeFinishJourneyModal(true)}
                className="h-10 rounded-lg bg-[#00a88e] px-4 text-[13px] font-semibold text-white hover:bg-[#00967f]"
              >
                {finishJourneyModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ProcedureCameraWidget
        visible={
          (isConsultaView &&
            ['avaliacao', 'procedimento', 'termos', 'retorno'].includes(consultaModule) &&
            !(consultaModule === 'procedimento' && (execucaoBloqueadaPorTermos || termosValidando))) ||
          (activeView === 'jornada' &&
            currentStep >= 2 &&
            currentStep <= 4 &&
            !(currentStep === 4 && (execucaoBloqueadaPorTermos || termosValidando)))
        }
        photoThumbUrl={cameraState.anamnesePhotoUrl}
        photoModalOpen={cameraState.photoModalOpen}
        openPhotoModal={cameraState.openPhotoModal}
        closePhotoModal={cameraState.closePhotoModal}
        videoRef={cameraState.videoRef}
        videoReady={cameraState.videoReady}
        isCameraStarting={cameraState.isCameraStarting}
        photoPreviewUrl={cameraState.photoPreviewUrl}
        photoPreviewBlob={cameraState.photoPreviewBlob}
        cameraError={cameraState.cameraError}
        capturePhoto={cameraState.capturePhoto}
        retakePhoto={cameraState.retakePhoto}
        confirmPhoto={handleConfirmProcedurePhoto}
        uploadPhotoFiles={cameraState.uploadPhotoFiles}
        cameraFacing={cameraState.preferredFacing}
        onToggleCameraFacing={cameraState.toggleCameraFacing}
      />

      {authSessionReady ? (
        <>
          <AgendaFormModal agenda={agendaSchedule} />
          <AgendaBloqueioModal agenda={agendaSchedule} />
          {agendaSchedule.foraDispModal}
          {canDeleteAgenda && scheduleCancelRow?.agenda ? (
            <CancelarAgendaModal
              agenda={scheduleCancelRow.agenda}
              retornosVinculados={scheduleCancelRetornosVinculados}
              onClose={() => setScheduleCancelRow(null)}
              onConfirm={handleScheduleConfirmCancelar}
              isSubmitting={scheduleCancelSubmitting}
            />
          ) : null}
          {/* ReagendarAgendaModal removido — reagendar agora usa AgendaFormModal v8 em modo 'reagendar'. */}
          {iniciarTolModal ? (
            <IniciarAtendimentoToleranciaModal
              variant={iniciarTolModal.variant}
              scheduledTimeLabel={iniciarTolModal.scheduledTimeLabel}
              nowTimeLabel={iniciarTolModal.nowTimeLabel}
              antecedenciaTexto={iniciarTolModal.antecedenciaTexto}
              atrasoTexto={iniciarTolModal.atrasoTexto}
              detailMessage={iniciarTolModal.detailMessage}
              adiantarSubmitting={iniciarTolAdiantarSubmitting}
              onCancel={closeIniciarTolModal}
              onKeepSchedule={() => {
                const snap = iniciarTolModal;
                if (!snap || snap.variant !== 'early') return;
                closeIniciarTolModal();
                handleStartAttendance(snap.patient, snap.options);
              }}
              onAdvanceNow={handleIniciarTolAdvanceNow}
              onStartAnyway={() => {
                const snap = iniciarTolModal;
                if (!snap || snap.variant !== 'late') return;
                closeIniciarTolModal();
                handleStartAttendance(snap.patient, snap.options);
              }}
              onBack={() =>
                setIniciarTolModal((prev) =>
                  prev && prev.variant === 'conflict'
                    ? { ...prev, variant: 'early', detailMessage: undefined }
                    : prev,
                )
              }
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export default function App() {
  // O provider fica acima do Inner porque hooks do próprio Inner (useAgendaPage) assinam avisos;
  // o Inner, dono da sessão, informa a clínica e se o canal pode abrir.
  const [canalAvisos, setCanalAvisos] = React.useState({ orgId: null, ativo: false, emConsulta: false });
  const chave = useChaveDaSessao();
  return (
    <PreviaAcessoProvider>
    <DisponibilidadeRevisionProvider>
      <AvisosProvider orgId={canalAvisos.orgId} ativo={canalAvisos.ativo} emConsulta={canalAvisos.emConsulta}>
        <AppRefactoredInner key={chave} onCanalAvisos={setCanalAvisos} />
      </AvisosProvider>
    </DisponibilidadeRevisionProvider>
    </PreviaAcessoProvider>
  );
}
