import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Shield,
  RotateCw,
  Image as ImageIcon,
  Trash2,
  Stethoscope,
  ChevronDown,
  Lock,
  Check,
  Camera,
  PenLine,
  X,
  FileText,
  Calendar,
  Eye,
  Search,
  AlertTriangle,
  XCircle,
  Sparkles,
  Info,
  Loader2,
} from "lucide-react";
import {
  getApiErrorToastMessage,
  perfilApi,
  termoAssinaturaApi,
  assinaturaExternaApi,
  termosApi,
} from "../../services/api";
import { useMetodosAssinatura } from "../../hooks/useMetodosAssinatura.js";
import { ProcedimentoSearchInput } from "../agenda/ProcedimentoSearchInput.jsx";
import { ConfirmarExclusaoProcedimentoModal } from "./mapeamento/ConfirmarExclusaoProcedimentoModal.jsx";
import {
  CHAVE_OBSERVACAO_EXECUCAO,
  ehLinhaConsultaSemCatalogo,
  ehRotuloDeTela,
  marcarItemRemovidoPelaPessoa,
} from "../consulta/consultaServidor.js";
import {
  CONSULTA_PHOTO_MAX,
  formatarContadorFotosConsulta,
} from "../../constants/fotosConsulta.js";
import { useProcedimentosOptions } from "../../hooks/useProcedimentosOptions";
import { useToast } from "../../contexts/useToast.js";
import {
  consentimentosAguardandoExecucao,
  detalharTermosFaltantes,
  idsFilaExigida,
  procedimentosSemTermoExigido,
} from "../../utils/termoResolucao";
import {
  idsAssinadosNestaJornada,
  linhasDropdownTermos,
  mesclarFilaExigida,
  ROTULO_DROPDOWN_TERMOS,
  termosDropdownSelecionaveis,
} from "../../utils/termoJornadaLista.js";
import { MapaAplicacaoPanel } from "./mapa-aplicacao/MapaAplicacaoPanel.jsx";
import {
  GALERIA_CATEGORIA,
  GALERIA_CATEGORIA_LABELS,
} from "../../utils/pacienteGaleria.js";
import { PhotoCarouselLane } from "./PhotoCarouselLane.jsx";
import { chaveFotoLegenda } from "./chaveFotoLegenda.js";
import { criarItemProcedimentoSessao } from "../../utils/procedimentoSessaoFactory.js";
import { PlanoFotoLightbox } from "../planos/PlanoFotoLightbox.jsx";
import { GaleriaMapaThumb } from "../patients/galeria/GaleriaMapaThumb.jsx";
import { GaleriaArquivoImage } from "../patients/GaleriaArquivoImage.jsx";
import { formatarInstante } from "../../utils/datasClinica";
import { useFusoClinica } from "../hooks/useFusoClinica";
import { TermoVisualizacao } from "../termos/TermoVisualizacao.jsx";
import { ModalEscolhaAssinatura } from "../assinaturas/ModalEscolhaAssinatura.jsx";
import { AguardandoPacienteModal } from "../assinaturas/AguardandoPacienteModal.jsx";
import { ListaTermosAguardando } from "./ListaTermosAguardando.jsx";
import { DialogoTermoSalvo } from "./DialogoTermoSalvo.jsx";
import { DialogoConfirmarRecusa } from "./DialogoConfirmarRecusa.jsx";

const DEFAULT_TERMO_TITULO = "TERMO DE CONSENTIMENTO";

function classificarFaixaStep4(cat) {
  if (cat === GALERIA_CATEGORIA.ANTES) return "antes";
  if (cat === GALERIA_CATEGORIA.POS_IMEDIATO || cat === GALERIA_CATEGORIA.DEPOIS) return "pos_imediato";
  if (cat === GALERIA_CATEGORIA.MAPA) return "mapa";
  return "produto_etiqueta";
}

/**
 * `enviarAssinaturaPelaFila` devolve o envelope { ok, assinatura, naFila, status, erro, naoEntrou }.
 * Tolera o formato cru (a própria assinatura, legado/mocks) embrulhando-o como sucesso.
 */
function desembrulharAssinatura(r) {
  if (r != null && typeof r === "object" && "ok" in r && "naFila" in r)
    return r;
  return { ok: true, assinatura: r, naFila: false, status: null };
}

function formatTimestamp(ts, fuso) {
  if (!ts) return "";
  return formatarInstante(ts, fuso, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
/** Modal fullscreen de assinatura (profissional ou paciente). */
export function SignatureFullscreenModal({
  open,
  title,
  onClose,
  canvasRef,
  hasStrokeRef,
  mobilePortrait,
  onConfirm,
  error = null,
  saving = false,
  retryable = true,
}) {
  const wrapRef = useRef(null);
  const drawingRef = useRef(false);
  const [strokePresent, setStrokePresent] = useState(false);
  const resizeAndPaintCanvas = useCallback(() => {
    try {
      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (!canvas || !wrap) return;
      const rect = wrap.getBoundingClientRect();
      const densidade = window.devicePixelRatio || 1;
      let snap = "";
      try {
        if (hasStrokeRef.current && canvas.width)
          snap = canvas.toDataURL("image/png");
      } catch {
        snap = "";
      }
      canvas.width = Math.max(1, Math.floor(rect.width * densidade));
      canvas.height = Math.max(1, Math.floor(rect.height * densidade));
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.strokeStyle = "#0f172a";
      if (snap) {
        const foto = new Image();
        foto.onload = () => {
          ctx.drawImage(foto, 0, 0, rect.width, rect.height);
        };
        foto.src = snap;
      }
    } catch (e) {
      console.warn("Erro benigno no ResizeObserver capturado (ignorado):", e);
    }
  }, [canvasRef, hasStrokeRef]);
  useLayoutEffect(() => {
    if (!open) return undefined;
    hasStrokeRef.current = false;
    setStrokePresent(false);
    drawingRef.current = false;
    resizeAndPaintCanvas();
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const ro = new ResizeObserver(() => resizeAndPaintCanvas());
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [open, hasStrokeRef, resizeAndPaintCanvas]);
  const pontoDoEvento = (event) => {
    const alvo = event.currentTarget;
    const rect = alvo?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
    const touch = event.touches?.[0] || event.changedTouches?.[0];
    const cx = (touch?.clientX ?? event.clientX) - rect.left;
    const cy = (touch?.clientY ?? event.clientY) - rect.top;
    return { x: cx, y: cy };
  };
  const contextoDoCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    return { canvas, ctx };
  };
  const onPointerDown = (event) => {
    if (saving) return;
    const { ctx } = contextoDoCanvas();
    if (!ctx) return;
    const point = pontoDoEvento(event);
    hasStrokeRef.current = true;
    drawingRef.current = true;
    setStrokePresent(true);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
  };
  const onPointerMove = (event) => {
    if (!drawingRef.current || saving) return;
    const { ctx } = contextoDoCanvas();
    if (!ctx) return;
    const point = pontoDoEvento(event);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  };
  const onPointerUp = () => {
    drawingRef.current = false;
  };
  const clearCanvas = () => {
    if (saving) return;
    hasStrokeRef.current = false;
    setStrokePresent(false);
    drawingRef.current = false;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * ratio));
    canvas.height = Math.max(1, Math.floor(rect.height * ratio));
    const pincel = canvas.getContext("2d");
    if (!pincel) return;
    pincel.setTransform(ratio, 0, 0, ratio, 0, 0);
    pincel.clearRect(0, 0, rect.width, rect.height);
    pincel.lineWidth = 2;
    pincel.lineCap = "round";
    pincel.strokeStyle = "#0f172a";
  };
  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStrokeRef.current || saving) return;
    onConfirm(canvas.toDataURL("image/png"));
  };
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[300] flex flex-col bg-white">
      <header className="flex shrink-0 items-center justify-between border-b border-[#e2e8f0] px-4 py-3">
        <h3 className="text-[16px] font-bold text-[#0f172a]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#f1f5f9] disabled:opacity-50"
          aria-label="Fechar"
        >
          <X className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </header>

      <div
        ref={wrapRef}
        className="relative min-h-[200px] w-full flex-1 touch-none bg-white [-webkit-overflow-scrolling:touch] sm:min-h-0"
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={onPointerUp}
        />
        <div
          className="pointer-events-none absolute left-0 right-0 border-b-2 border-dashed border-[#e2e8f0]"
          style={{ top: "60%" }}
          aria-hidden
        />
        {!strokePresent ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[15px] text-[#cbd5e1]">
            Assine aqui
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="flex shrink-0 flex-col items-center gap-2 border-t border-[#e2e8f0] px-4 py-3">
          <div className="rounded-full bg-red-100 p-3 text-red-500">
            <X className="h-6 w-6" />
          </div>
          <p className="text-center text-sm font-bold text-slate-800">
            {error}
          </p>
          {retryable ? (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={!strokePresent || saving}
              className="mt-1 text-sm font-semibold text-slate-500 underline disabled:opacity-50"
            >
              Tentar novamente
            </button>
          ) : null}
        </div>
      ) : null}

      {mobilePortrait ? (
        <div className="flex shrink-0 items-center gap-2 border-t border-[#e2e8f0] bg-[#e6f7f5] px-4 py-2.5 text-[11px] font-bold text-[#0f766e]">
          <RotateCw className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
          Vire o aparelho na horizontal para assinar com mais conforto.
        </div>
      ) : null}

      <footer className="flex shrink-0 flex-col gap-2 border-t border-[#e2e8f0] px-4 py-3 sm:flex-row sm:gap-3">
        <button
          type="button"
          onClick={clearCanvas}
          disabled={saving}
          className="h-12 w-full rounded-lg border-2 border-[#e2e8f0] bg-white text-[14px] font-semibold text-[#64748b] active:bg-[#f8fafc] disabled:opacity-50 sm:h-11 sm:flex-1 sm:text-[13px] sm:hover:bg-[#f8fafc]"
        >
          Limpar
        </button>
        <button
          type="button"
          disabled={!strokePresent || saving}
          onClick={handleConfirm}
          className="h-12 w-full rounded-lg bg-[#00a88e] text-[14px] font-semibold text-white transition-colors active:bg-[#00967f] disabled:cursor-not-allowed disabled:bg-[#e2e8f0] disabled:text-[#94a3b8] sm:h-11 sm:flex-1 sm:text-[13px] sm:hover:bg-[#00967f]"
        >
          {saving ? "Salvando…" : "Confirmar assinatura"}
        </button>
      </footer>
    </div>
  );
}
export function Step3Termos({
  setTermoLido,
  termoAssinaturaDataUrl,
  setTermoAssinaturaDataUrl,
  setTermoAssinado,
  profissionalAssinaturaDataUrl,
  setProfissionalAssinaturaDataUrl,
  setStep4Errors = () => {},
  termosAssinados = [],
  setTermosAssinados = () => {},
  termosPendentesIds = [],
  setTermosPendentesIds = () => {},
  termoTitulo,
  termoConteudo,
  onTermoChange,
  onAssinaturaSalva,
  pacienteId = null,
  procedimentoFeitoId = null,
  roleUserId = null,
  pacienteCtx = null,
  clinicaCtx = null,
  profissionalCtx = null,
  onConcluir,
  catalogoIds = [],
  exigirFilaVinculo = true,
  termoFocoId = null,
  onAbrirMetodosAssinatura,
  atendimentoId = null,
  termosDaConsulta,
  gravarEstadoTermos,
  enviarAssinaturaPelaFila,
}) {
  const toast = useToast();
  const [termosDisponiveis, setTermosDisponiveis] = useState([]);
  const [termosLoading, setTermosLoading] = useState(true);
  const [termoSelecionadoId, setTermoSelecionadoId] = useState(null);
  const [termoSelecionado, setTermoSelecionado] = useState(null);
  const [termoMenuOpen, setTermoMenuOpen] = useState(false);
  const termoMenuRef = useRef(null);
  const [termoSearch, setTermoSearch] = useState("");
  const termoSearchInputRef = useRef(null);
  const [profSigningOpen, setProfSigningOpen] = useState(false);
  const [patSigningOpen, setPatSigningOpen] = useState(false);
  const [patSigningError, setPatSigningError] = useState(null);
  const [patSigningSaving, setPatSigningSaving] = useState(false);
  const [patSigningRetryable, setPatSigningRetryable] = useState(true);
  const pendingPatDataUrlRef = useRef(null);
  const profCanvasRef = useRef(null);
  const patCanvasRef = useRef(null);
  const profHasStrokeRef = useRef(false);
  const patHasStrokeRef = useRef(false);
  const [mobilePortrait, setMobilePortrait] = useState(false);
  const [profAssinaturaTimestamp, setProfAssinaturaTimestamp] = useState(null);
  const [patAssinaturaTimestamp, setPatAssinaturaTimestamp] = useState(null);
  const [assinaturaPersistida, setAssinaturaPersistida] = useState(false);
  const [pacienteRecusou, setPacienteRecusou] = useState(false);
  const [backendAssinaturaId, setBackendAssinaturaId] = useState(null);
  const [metodoEscolhido, setMetodoEscolhido] = useState(null);
  const [sessaoExternaPayload, setSessaoExternaPayload] = useState(null);
  const [escolhaAberta, setEscolhaAberta] = useState(false);
  const [pendingNextTermoId, setPendingNextTermoId] = useState(null);
  const [showSalvarPadraoPrompt, setShowSalvarPadraoPrompt] = useState(false);
  const [savingPadraoPrompt, setSavingPadraoPrompt] = useState(false);
  const [showConcluirConfirm, setShowConcluirConfirm] = useState(false);
  const [showConfirmRecusa, setShowConfirmRecusa] = useState(false);
  const [procedimentosSemVinculo, setProcedimentosSemVinculo] = useState([]);
  const [idsFilaExigidaAtual, setIdsFilaExigidaAtual] = useState(
    () => new Set(),
  );
  const [consentimentosAguardando, setConsentimentosAguardando] = useState([]);
  const focoAplicadoRef = useRef(null);
  const [autoSignatureApplied, setAutoSignatureApplied] = useState(false);
  const assinaturaProfRecenteRef = useRef("");
  const preparandoSessaoRef = useRef(false);
  const salvandoRecusaRef = useRef(false);
  const [gerandoPdfId, setGerandoPdfId] = useState(null);

  const { fuso } = useFusoClinica();
  const { opcoes: opcoesMetodosAssinatura } = useMetodosAssinatura();

  useEffect(() => {
    setMetodoEscolhido(null);
    setSessaoExternaPayload(null);
    setEscolhaAberta(false);
    setShowConfirmRecusa(false);
  }, [pacienteId]);
  const idsAssinadosJornada = useMemo(() => {
    const signed = idsAssinadosNestaJornada(termosAssinados);
    for (const c of consentimentosAguardando || []) {
      if (c?.termoId != null && String(c.termoId).trim() !== "") {
        signed.add(String(c.termoId));
      }
    }
    return signed;
  }, [termosAssinados, consentimentosAguardando]);

  const termosPendentesFila = useMemo(
    () =>
      (termosPendentesIds || [])
        .map(String)
        .filter((id) => id && !idsAssinadosJornada.has(id)),
    [termosPendentesIds, idsAssinadosJornada],
  );

  useEffect(() => {
    setTermosPendentesIds((prev) => {
      const next = (prev || [])
        .map(String)
        .filter((id) => id && !idsAssinadosJornada.has(id));
      if (
        next.length === (prev || []).length &&
        next.every((id, i) => id === String(prev[i]))
      )
        return prev;
      return next;
    });
  }, [idsAssinadosJornada, setTermosPendentesIds]);

  const termosDaConsultaRef = useRef(termosDaConsulta);
  const carregarAssinadosLegadoRef = useRef(null);
  termosDaConsultaRef.current = termosDaConsulta;
  const termosDisponiveisRef = useRef(termosDisponiveis);
  termosDisponiveisRef.current = termosDisponiveis;

  /**
   * F3: título do termo por id. Ordem: `titulo` do termo na consulta (servidor) -> termo do catálogo carregado ->
   * `extra` (ex.: termoTitulo do registro legado). O fallback genérico só entra por último, em quem chama.
   */
  const tituloDoTermoId = useCallback((termoId, extra = null) => {
    const id = termoId != null ? String(termoId) : "";
    if (id) {
      const daConsulta = (
        Array.isArray(termosDaConsultaRef.current)
          ? termosDaConsultaRef.current
          : []
      ).find((t) => String(t?.termoId) === id);
      const t1 =
        typeof daConsulta?.titulo === "string" ? daConsulta.titulo.trim() : "";
      if (t1) return t1;
      const doCatalogo = termosDisponiveisRef.current.find(
        (t) => String(t?.id) === id,
      );
      const t2 =
        typeof doCatalogo?.titulo === "string" ? doCatalogo.titulo.trim() : "";
      if (t2) return t2;
    }
    const t3 = typeof extra === "string" ? extra.trim() : "";
    return t3 || null;
  }, []);

  const fechadoNoServidor = useCallback((termoId) => {
    if (termoId == null || !Array.isArray(termosDaConsultaRef.current))
      return false;
    return termosDaConsultaRef.current.some(
      (t) =>
        String(t?.termoId) === String(termoId) &&
        (t.statusAssinatura === "ASSINADO" ||
          t.statusAssinatura === "RECUSADO"),
    );
  }, []);

  const handlePrepararSessaoExterna = async (escolha) => {
    if (preparandoSessaoRef.current) return;
    if (!profissionalAssinaturaDataUrl) {
      toast.error(
        "Assine como profissional antes de solicitar a assinatura do paciente.",
      );
      return;
    }
    if (escolha?.canalCodigo) {
      const telefoneDigitos = String(pacienteCtx?.telefone || "").replace(
        /\D/g,
        "",
      );
      if (!telefoneDigitos) {
        toast.error(
          "Cadastre o telefone do paciente antes de enviar por WhatsApp.",
        );
        return;
      }
    }
    const assinaturaId = backendAssinaturaId;
    if (!assinaturaId && fechadoNoServidor(termoSelecionadoId)) {
      toast.info("Este termo já consta como assinado nesta consulta.");
      setEscolhaAberta(false);
      return;
    }
    preparandoSessaoRef.current = true;
    try {
      let idDaAssinatura = assinaturaId;
      if (!idDaAssinatura) {
        const criada = await termoAssinaturaApi.criar({
          termoId: termoSelecionadoId,
          pacienteId,
          procedimentoFeitoId: procedimentoFeitoId ?? null,
          roleUserId: roleUserId ?? null,
          assinaturaProfissional: profissionalAssinaturaDataUrl || null,
          assinaturaPaciente: null,
          statusCodigo: "PENDENTE",
          profissionalAssinouEm:
            profAssinaturaTimestamp != null
              ? new Date(profAssinaturaTimestamp).toISOString()
              : new Date().toISOString(),
          pacienteAssinouEm: null,
          ...(atendimentoId ? { atendimentoId } : {}),
        });
        if (
          criada?.statusCodigo === "ASSINADO" ||
          criada?.statusCodigo === "RECUSADO"
        ) {
          setEscolhaAberta(false);
          registrarTermoNaJornada(criada);
          return;
        }
        idDaAssinatura = criada?.id ?? null;
        if (idDaAssinatura) setBackendAssinaturaId(idDaAssinatura);
      }
      setEscolhaAberta(false);
      setMetodoEscolhido(escolha);
      setSessaoExternaPayload({
        termoAssinaturaId: idDaAssinatura,
        telefonePaciente: pacienteCtx?.telefone || null,
      });
    } catch (err) {
      toast.error(
        getApiErrorToastMessage(
          err,
          "Não foi possível iniciar a assinatura externa.",
        ),
      );
    } finally {
      preparandoSessaoRef.current = false;
    }
  };
  useEffect(() => {
    setAssinaturaPersistida(false);
  }, [termoSelecionadoId]);

  const registrarTermoNaJornada = useCallback(
    (resultado) => {
      const recusou =
        resultado?.statusCodigo === "RECUSADO" ||
        Boolean(resultado?.recusadoEm);
      if (resultado?.id) {
        setBackendAssinaturaId(resultado.id);
      }
      if (recusou) {
        toast.error("O paciente recusou assinar o documento.");
      } else {
        toast.success("Termo assinado e salvo com sucesso.");
      }
      onAssinaturaSalva?.(resultado);
      const titulo =
        tituloDoTermoId(termoSelecionadoId ?? resultado?.termoId) ??
        termoSelecionado?.titulo ??
        termoSelecionado?.title ??
        (typeof termoTitulo === "string" && termoTitulo.trim()
          ? termoTitulo.trim()
          : "Termo de Consentimento");
      const idAssinado = String(termoSelecionadoId ?? resultado?.termoId ?? "");
      const idsRemover = new Set(
        [idAssinado, String(resultado?.termoId ?? "")].filter(Boolean),
      );

      setTermosAssinados((prev) => [
        ...prev,
        {
          termoId: termoSelecionadoId ?? resultado?.termoId ?? null,
          termoTitulo: titulo,
          backendAssinaturaId: resultado?.id,
          resultadoCompleto: resultado,
        },
      ]);

      // Todos os termos assinados (nesta jornada + backend vigentes)
      const todosAssinados = new Set(idsAssinadosJornada);
      if (idAssinado) todosAssinados.add(idAssinado);
      for (const c of consentimentosAguardando || []) {
        if (c?.termoId != null) todosAssinados.add(String(c.termoId));
      }

      // Calcula os termos pendentes restantes de forma pura e segura
      const restantes = (termosPendentesIds || [])
        .map(String)
        .filter((id) => !idsRemover.has(id) && !todosAssinados.has(id));

      setTermosPendentesIds(restantes);

      // Próximo termo pendente é setado diretamente fora de qualquer updater
      const next = restantes[0] || null;
      if (next) {
        setPendingNextTermoId(next);
      } else {
        setPendingNextTermoId(null);
      }

      setProfissionalAssinaturaDataUrl("");
      setTermoAssinaturaDataUrl("");
      setProfAssinaturaTimestamp(null);
      setPatAssinaturaTimestamp(null);
      setPacienteRecusou(false);
      if (typeof setTermoAssinado === "function") setTermoAssinado(false);
      setTermoSelecionadoId(null);
      setTermoSelecionado(null);
      setAssinaturaPersistida(false);
      setBackendAssinaturaId(null);
      setMetodoEscolhido(null);
      setSessaoExternaPayload(null);
    },
    [
      onAssinaturaSalva,
      setProfissionalAssinaturaDataUrl,
      setTermoAssinaturaDataUrl,
      setTermoAssinado,
      setTermosAssinados,
      setTermosPendentesIds,
      termoSelecionado,
      termoSelecionadoId,
      termoTitulo,
      termosPendentesIds,
      idsAssinadosJornada,
      consentimentosAguardando,
      toast,
      tituloDoTermoId,
    ],
  );

  useEffect(() => {
    if (
      !profissionalAssinaturaDataUrl ||
      (!termoAssinaturaDataUrl && !pacienteRecusou) ||
      !termoSelecionadoId ||
      !pacienteId ||
      assinaturaPersistida ||
      backendAssinaturaId
    ) {
      return;
    }

    const salvar = async () => {
      if (fechadoNoServidor(termoSelecionadoId)) {
        setAssinaturaPersistida(true);
        toast.info("Este termo já consta como assinado nesta consulta.");
        setProfissionalAssinaturaDataUrl("");
        setTermoAssinaturaDataUrl("");
        setTermoSelecionadoId(null);
        setTermoSelecionado(null);
        return;
      }
      try {
        setAssinaturaPersistida(true);
        const corpoAssinatura = {
          termoId: termoSelecionadoId,
          pacienteId,
          procedimentoFeitoId: procedimentoFeitoId ?? null,
          roleUserId: roleUserId ?? null,
          assinaturaProfissional: profissionalAssinaturaDataUrl,
          assinaturaPaciente: pacienteRecusou ? null : termoAssinaturaDataUrl,
          pacienteRecusou,
          statusCodigo: pacienteRecusou ? "RECUSADO" : "ASSINADO",
          profissionalAssinouEm:
            profAssinaturaTimestamp != null
              ? new Date(profAssinaturaTimestamp).toISOString()
              : new Date().toISOString(),
          pacienteAssinouEm: pacienteRecusou
            ? null
            : patAssinaturaTimestamp != null
              ? new Date(patAssinaturaTimestamp).toISOString()
              : new Date().toISOString(),
          conteudoSnapshot: termoSelecionado?.conteudo || termoConteudo || "",
          userAgent: navigator.userAgent,
          ipAddress: undefined,
          ...(atendimentoId ? { atendimentoId } : {}),
        };

        let resultado;
        if (typeof enviarAssinaturaPelaFila === "function") {
          // Com hub: pela fila (sobe sozinha, sobrevive ao F5). Devolve { ok, assinatura, naFila }.
          const r = desembrulharAssinatura(
            await enviarAssinaturaPelaFila(corpoAssinatura),
          );
          if (r.naFila) {
            // Sem internet: guardada na fila; não reenvia em laço (assinaturaPersistida segue verdadeiro).
            toast.info(
              "Assinatura guardada; será enviada quando a internet voltar.",
            );
            return;
          } else if (r.ok && r.assinatura?.id) {
            resultado = r.assinatura;
          } else if (r.ok) {
            // Sucesso sem id: não registra como assinada; relê a lista da consulta.
            if (!Array.isArray(termosDaConsultaRef.current))
              carregarAssinadosLegadoRef.current?.();
            return;
          } else if (r.naoEntrou) {
            toast.warning(
              "A consulta já foi encerrada; a assinatura não entrou.",
            );
            return;
          } else {
            const erro = new Error("Não foi possível salvar a assinatura.");
            erro.status = r.status ?? r.erro?.status;
            throw erro;
          }
        } else {
          resultado = await termoAssinaturaApi.criar(corpoAssinatura);
        }
        registrarTermoNaJornada(resultado);
      } catch (e) {
        if (e?.status === 409) {
          // Já existe para esta consulta (corrida de duas abas): relê sem erro, sem reenviar.
          if (!Array.isArray(termosDaConsultaRef.current))
            carregarAssinadosLegadoRef.current?.();
          toast.info("Este termo já foi registrado nesta consulta.");
          return;
        }
        setAssinaturaPersistida(false);
        toast.error(
          "Erro ao salvar assinatura: " + (e?.message || "Tente novamente"),
        );
      }
    };

    salvar();
  }, [
    profissionalAssinaturaDataUrl,
    termoAssinaturaDataUrl,
    termoSelecionadoId,
    pacienteId,
    assinaturaPersistida,
    backendAssinaturaId,
    procedimentoFeitoId,
    roleUserId,
    profAssinaturaTimestamp,
    patAssinaturaTimestamp,
    pacienteRecusou,
    registrarTermoNaJornada,
    toast,
    atendimentoId,
    fechadoNoServidor,
    enviarAssinaturaPelaFila,
    setProfissionalAssinaturaDataUrl,
    setTermoAssinaturaDataUrl,
  ]);

  const termosAssinadosRef = useRef(termosAssinados);
  termosAssinadosRef.current = termosAssinados;

  // Com o hub, a lista de termos da consulta chega pela prop `termosDaConsulta` (o hook reage ao aviso)
  // e SUBSTITUI a lista de assinados a cada mudança. Sem hub (fluxo antigo), lê do servidor uma vez.
  const temHub = Array.isArray(termosDaConsulta);
  useEffect(() => {
    if (!Array.isArray(termosDaConsulta)) return;
    const fechados = termosDaConsulta.filter(
      (t) =>
        t?.termoId &&
        t.termoAssinaturaId &&
        (t.statusAssinatura === "ASSINADO" ||
          t.statusAssinatura === "RECUSADO"),
    );
    setTermosAssinados((prev) => {
      const lista = Array.isArray(prev) ? prev : [];
      const locaisEmEnvio = lista.filter((t) => !t?.backendAssinaturaId);
      const comId = lista.filter((t) => t?.backendAssinaturaId);
      const porId = new Map(
        comId.map((t) => [String(t.backendAssinaturaId), t]),
      );
      const doServidor = fechados.map(
        (a) =>
          porId.get(String(a.termoAssinaturaId)) ?? {
            termoId: String(a.termoId),
            termoTitulo:
              tituloDoTermoId(a.termoId, a.termoTitulo) || DEFAULT_TERMO_TITULO,
            backendAssinaturaId: a.termoAssinaturaId,
            resultadoCompleto: {
              id: a.termoAssinaturaId,
              termoId: a.termoId,
              statusCodigo: a.statusAssinatura,
              atendimentoId,
            },
          },
      );
      const igual =
        doServidor.length === comId.length &&
        doServidor.every(
          (t, i) =>
            String(t.backendAssinaturaId) ===
            String(comId[i].backendAssinaturaId),
        );
      return igual ? prev : [...doServidor, ...locaisEmEnvio];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [termosDaConsulta]);

  const assinadosCarregadosRef = useRef(null);
  const carregarAssinadosLegado = useCallback(() => {
    if (!atendimentoId || !pacienteId) return () => {};
    let cancelled = false;
    termoAssinaturaApi
      .listarPorPaciente(pacienteId)
      .then((lista) => {
        if (cancelled) return;
        assinadosCarregadosRef.current = atendimentoId;
        const daConsulta = (Array.isArray(lista) ? lista : []).filter(
          (a) =>
            a?.termoId &&
            String(a.atendimentoId || "") === String(atendimentoId) &&
            (a.statusCodigo === "ASSINADO" || a.statusCodigo === "RECUSADO"),
        );
        if (daConsulta.length === 0) return;
        setTermosAssinados((prev) => {
          const ja = new Set((prev || []).map((t) => String(t?.termoId)));
          const novos = daConsulta
            .filter((a) => !ja.has(String(a.termoId)))
            .map((a) => ({
              termoId: String(a.termoId),
              termoTitulo:
                tituloDoTermoId(a.termoId, a.termoTitulo) ||
                DEFAULT_TERMO_TITULO,
              backendAssinaturaId: a.id,
              resultadoCompleto: a,
            }));
          return novos.length > 0 ? [...(prev || []), ...novos] : prev;
        });
      })
      .catch((e) =>
        console.warn(
          "[termos] Falha ao carregar os assinados da consulta:",
          e?.message || e,
        ),
      );
    return () => {
      cancelled = true;
    };
  }, [atendimentoId, pacienteId, setTermosAssinados, tituloDoTermoId]);
  carregarAssinadosLegadoRef.current = carregarAssinadosLegado;

  useEffect(() => {
    if (temHub) return undefined;
    if (
      !atendimentoId ||
      !pacienteId ||
      assinadosCarregadosRef.current === atendimentoId
    )
      return undefined;
    return carregarAssinadosLegado();
  }, [temHub, atendimentoId, pacienteId, carregarAssinadosLegado]);

  // PENDENTE da consulta: o termo escolhido reaproveita a assinatura existente (concluir-presencial).
  useEffect(() => {
    if (
      !Array.isArray(termosDaConsulta) ||
      !termoSelecionadoId ||
      backendAssinaturaId
    )
      return;
    const pendente = termosDaConsulta.find(
      (t) =>
        String(t?.termoId) === String(termoSelecionadoId) &&
        t.statusAssinatura === "PENDENTE" &&
        t.termoAssinaturaId,
    );
    if (pendente) setBackendAssinaturaId(pendente.termoAssinaturaId);
  }, [termosDaConsulta, termoSelecionadoId, backendAssinaturaId]);

  // Grava o estado dos termos no servidor uma vez por ação (escolher termo / mudar pendentes).
  const [gravarTick, setGravarTick] = useState(0);
  const termosLidosAbertosRef = useRef(new Set());
  const gravarEstadoTermosRef = useRef(gravarEstadoTermos);
  gravarEstadoTermosRef.current = gravarEstadoTermos;
  useEffect(() => {
    if (gravarTick > 0) gravarEstadoTermosRef.current?.();
  }, [gravarTick]);

  const catalogoKey = (catalogoIds || []).map(String).join(",");

  useEffect(() => {
    let cancelled = false;
    setTermosLoading(true);
    (async () => {
      try {
        const listPromise = termosApi.list();
        const resolucaoPromise = pacienteId
          ? termosApi.resolver({ pacienteId, catalogoIds, atendimentoId })
          : Promise.resolve(null);
        const [raw, resolucaoRaw] = await Promise.all([
          listPromise,
          resolucaoPromise,
        ]);
        if (cancelled) return;

        const list = Array.isArray(raw) ? raw : (raw?.content ?? []);
        setTermosDisponiveis(list.filter((item) => item?.ativo !== false));
        if (!pacienteId || !resolucaoRaw) {
          setProcedimentosSemVinculo([]);
          setIdsFilaExigidaAtual(new Set());
          setConsentimentosAguardando([]);
          return;
        }

        setProcedimentosSemVinculo(
          Array.isArray(resolucaoRaw?.procedimentosSemVinculo)
            ? resolucaoRaw.procedimentosSemVinculo
            : [],
        );

        const idsObrigatorios = idsFilaExigida(resolucaoRaw);
        setIdsFilaExigidaAtual(new Set(idsObrigatorios));
        const vigentes = consentimentosAguardandoExecucao(resolucaoRaw);
        setConsentimentosAguardando(vigentes);
        if (!exigirFilaVinculo) return;
        const vigentesIds = new Set(vigentes.map((c) => String(c.termoId)));
        setTermosPendentesIds((prev) =>
          mesclarFilaExigida(
            prev,
            idsObrigatorios,
            termosAssinadosRef.current,
            vigentesIds,
          ),
        );
      } catch {
        if (!cancelled) {
          setTermosDisponiveis([]);
          setConsentimentosAguardando([]);
        }
      } finally {
        if (!cancelled) setTermosLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    pacienteId,
    catalogoKey,
    atendimentoId,
    exigirFilaVinculo,
    setTermosPendentesIds,
  ]);

  useEffect(() => {
    if (!termoMenuOpen) return undefined;
    const handler = (e) => {
      if (termoMenuRef.current && !termoMenuRef.current.contains(e.target)) {
        setTermoMenuOpen(false);
        setTermoSearch("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [termoMenuOpen]);
  useEffect(() => {
    if (termoMenuOpen) {
      termoSearchInputRef.current?.focus();
    }
  }, [termoMenuOpen]);

  useEffect(() => {
    const lerOrientacao = () => {
      const estreito = window.matchMedia("(max-width: 639px)").matches;
      const emPe = window.matchMedia("(orientation: portrait)").matches;
      setMobilePortrait(estreito && emPe);
    };
    lerOrientacao();
    window.addEventListener("resize", lerOrientacao);
    return () => window.removeEventListener("resize", lerOrientacao);
  }, []);
  const tituloFallbackProp =
    typeof termoTitulo === "string" && termoTitulo.trim()
      ? termoTitulo.trim()
      : DEFAULT_TERMO_TITULO;
  const conteudoFallbackProp =
    typeof termoConteudo === "string" && termoConteudo.trim()
      ? termoConteudo.trim()
      : "";

  const podeExibirAssinaturas = Boolean(termoSelecionadoId);
  const tituloExibicao =
    tituloDoTermoId(termoSelecionadoId) ??
    termoSelecionado?.titulo ??
    termoSelecionado?.title ??
    tituloFallbackProp;
  const conteudoExibicao =
    termoSelecionado?.conteudo ??
    termoSelecionado?.content ??
    conteudoFallbackProp;

  const termosFiltradosBusca = useMemo(() => {
    const q = termoSearch.trim().toLowerCase();
    if (!q) return termosDisponiveis;
    return termosDisponiveis.filter((t) =>
      String(t.titulo ?? t.title ?? "")
        .toLowerCase()
        .includes(q),
    );
  }, [termosDisponiveis, termoSearch]);

  const termosDropdownListados = useMemo(
    () =>
      termosDropdownSelecionaveis(termosFiltradosBusca, idsAssinadosJornada),
    [termosFiltradosBusca, idsAssinadosJornada],
  );

  const linhasDropdown = useMemo(
    () => linhasDropdownTermos(termosDropdownListados, idsFilaExigidaAtual),
    [termosDropdownListados, idsFilaExigidaAtual],
  );

  const abrirTermoParaAssinatura = useCallback(
    (id) => {
      if (id == null || id === "") return;
      if (idsAssinadosJornada.has(String(id))) return;
      const idAberto = String(id);
      const termo =
        termosDisponiveisRef.current.find(
          (item) => String(item?.id) === idAberto,
        ) ?? null;
      setTermoSelecionadoId(idAberto);
      setTermoSelecionado(termo);
      setTermoMenuOpen(false);
      setProfissionalAssinaturaDataUrl("");
      setTermoAssinaturaDataUrl("");
      setProfAssinaturaTimestamp(null);
      setPatAssinaturaTimestamp(null);
      setAssinaturaPersistida(false);
      setBackendAssinaturaId(null);
      setMetodoEscolhido(null);
      setSessaoExternaPayload(null);
      setPacienteRecusou(false);
      setShowConfirmRecusa(false);
      if (typeof setTermoAssinado === "function") setTermoAssinado(false);
      const jaLidoNoServidor =
        Array.isArray(termosDaConsulta) &&
        termosDaConsulta.some(
          (t) =>
            String(t?.termoId) === idAberto && (t.lido === true || t.lidoEm),
        );
      if (!jaLidoNoServidor && !termosLidosAbertosRef.current.has(idAberto)) {
        termosLidosAbertosRef.current.add(idAberto);
        if (typeof setTermoLido === "function") setTermoLido(true);
        setGravarTick((n) => n + 1);
      }
      onTermoChange?.(idAberto);
    },
    [
      onTermoChange,
      setTermoLido,
      setProfissionalAssinaturaDataUrl,
      setTermoAssinaturaDataUrl,
      setTermoAssinado,
      idsAssinadosJornada,
      termosDaConsulta,
    ],
  );

  // O cartão "Ler e Assinar" existe antes do catálogo chegar. Quando a lista entra, o termo aberto ganha o objeto.
  useEffect(() => {
    if (!termoSelecionadoId) return;
    const termo =
      termosDisponiveis.find(
        (item) => String(item?.id) === String(termoSelecionadoId),
      ) ?? null;
    if (!termo) return;
    setTermoSelecionado((atual) =>
      atual && String(atual.id) === String(termo.id) ? atual : termo,
    );
  }, [termoSelecionadoId, termosDisponiveis]);

  useEffect(() => {
    if (!termoFocoId || termosDisponiveis.length === 0) return;
    if (focoAplicadoRef.current === String(termoFocoId)) return;
    const id = String(termoFocoId);
    if (!termosDisponiveis.some((t) => String(t.id) === id)) return;
    focoAplicadoRef.current = id;
    abrirTermoParaAssinatura(id);
  }, [termoFocoId, termosDisponiveis, abrirTermoParaAssinatura]);

  const applyProfissionalSignature = useCallback(
    (dataUrl, { auto = false } = {}) => {
      assinaturaProfRecenteRef.current = dataUrl;
      setProfissionalAssinaturaDataUrl(dataUrl);
      setAutoSignatureApplied(auto);
      setTermoAssinaturaDataUrl("");
      if (typeof setTermoAssinado === "function") setTermoAssinado(false);
      setStep4Errors((prev) => ({ ...prev, termoLido: false }));
      setProfAssinaturaTimestamp(Date.now());
      setPatAssinaturaTimestamp(null);
    },
    [
      setProfissionalAssinaturaDataUrl,
      setTermoAssinaturaDataUrl,
      setTermoAssinado,
      setStep4Errors,
    ],
  );

  const fetchAssinaturaPadrao = useCallback(async () => {
    try {
      const data = await perfilApi.buscarAssinatura();
      return data?.assinaturaPadrao ?? data?.assinatura_padrao ?? null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (profissionalAssinaturaDataUrl) return;
    if (!termoSelecionado?.autoAssinarProfissional) return;
    let cancelled = false;
    (async () => {
      try {
        const assinaturaPadrao = await fetchAssinaturaPadrao();
        if (cancelled || !assinaturaPadrao) return;
        applyProfissionalSignature(assinaturaPadrao, { auto: true });
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    profissionalAssinaturaDataUrl,
    termoSelecionado,
    fetchAssinaturaPadrao,
    applyProfissionalSignature,
  ]);

  const handleConfirmProf = async (dataUrl) => {
    applyProfissionalSignature(dataUrl, { auto: false });
    setProfSigningOpen(false);
    toast.success("Assinatura do profissional registrada");
    try {
      const assinaturaPadrao = await fetchAssinaturaPadrao();
      if (!assinaturaPadrao) setShowSalvarPadraoPrompt(true);
    } catch {
      // ignore
    }
  };
  const handleConfirmPat = async (dataUrl) => {
    pendingPatDataUrlRef.current = dataUrl;
    setPatSigningSaving(true);
    setPatSigningError(null);
    setPatSigningRetryable(true);

    const finalizeSuccess = (resultado) => {
      const evidence =
        resultado?.assinaturaPaciente || pendingPatDataUrlRef.current;
      setTermoAssinaturaDataUrl(evidence);
      setPatAssinaturaTimestamp(Date.now());
      setAssinaturaPersistida(true);
      if (resultado?.id) setBackendAssinaturaId(resultado.id);
      if (typeof setTermoAssinado === "function") setTermoAssinado(true);
      setStep4Errors((prev) => ({ ...prev, termoLido: false }));
      setPatSigningOpen(false);
      setPatSigningError(null);
      setPatSigningSaving(false);
      toast.success("Assinatura do paciente registrada");
      if (resultado) registrarTermoNaJornada(resultado);
    };

    try {
      if (backendAssinaturaId) {
        if (!profissionalAssinaturaDataUrl) {
          setPatSigningError(
            "Assinatura do profissional é obrigatória antes de concluir.",
          );
          setPatSigningRetryable(false);
          setPatSigningSaving(false);
          return;
        }
        try {
          const resultado = await termoAssinaturaApi.concluirPresencial(
            backendAssinaturaId,
            {
              assinaturaPaciente: dataUrl,
              pacienteAssinouEm: new Date().toISOString(),
              metodoCodigo: "DISPOSITIVO_CLINICA",
              assinaturaProfissional: profissionalAssinaturaDataUrl,
              profissionalAssinouEm:
                profAssinaturaTimestamp != null
                  ? new Date(profAssinaturaTimestamp).toISOString()
                  : new Date().toISOString(),
            },
          );
          finalizeSuccess(resultado);
          return;
        } catch (e) {
          if (e?.status === 409) {
            try {
              const res = await termoAssinaturaApi.buscar(backendAssinaturaId);
              if (
                res &&
                (res.statusCodigo === "ASSINADO" || res.assinaturaPaciente)
              ) {
                finalizeSuccess(res);
                return;
              }
            } catch {
              // fall through to non-retryable error
            }
            setPatSigningError(
              "Esta assinatura já foi finalizada por outro caminho e não pode ser concluída no tablet.",
            );
            setPatSigningRetryable(false);
            setPatSigningSaving(false);
            return;
          }
          throw e;
        }
      }

      if (!profissionalAssinaturaDataUrl) {
        setTermoAssinaturaDataUrl(dataUrl);
        setPatAssinaturaTimestamp(Date.now());
        setPatSigningOpen(false);
        setPatSigningSaving(false);
        return;
      }

      if (fechadoNoServidor(termoSelecionadoId)) {
        toast.info("Este termo já consta como assinado nesta consulta.");
        setPatSigningOpen(false);
        setPatSigningSaving(false);
        setProfissionalAssinaturaDataUrl("");
        setTermoAssinaturaDataUrl("");
        setTermoSelecionadoId(null);
        setTermoSelecionado(null);
        return;
      }

      setAssinaturaPersistida(true);
      const conteudoSnapshot = String(conteudoExibicao || "").trim() || null;
      let ipAddress = null;
      try {
        const respostaIp = await fetch("https://api.ipify.org?format=json");
        if (respostaIp.ok) {
          const corpoIp = await respostaIp.json();
          ipAddress = corpoIp.ip;
        }
      } catch {
        ipAddress = null;
      }

      const corpoAssinatura = {
        termoId: termoSelecionadoId,
        pacienteId,
        procedimentoFeitoId: procedimentoFeitoId ?? null,
        roleUserId: roleUserId ?? null,
        assinaturaProfissional: profissionalAssinaturaDataUrl,
        assinaturaPaciente: dataUrl,
        pacienteRecusou: false,
        statusCodigo: "ASSINADO",
        profissionalAssinouEm:
          profAssinaturaTimestamp != null
            ? new Date(profAssinaturaTimestamp).toISOString()
            : new Date().toISOString(),
        pacienteAssinouEm: new Date().toISOString(),
        conteudoSnapshot,
        userAgent: navigator.userAgent,
        ipAddress,
        ...(atendimentoId ? { atendimentoId } : {}),
      };
      // 201 (nova) e 200 (já existia, idempotente) são sucesso; pela fila, tenta de novo sozinha sem internet.
      if (typeof enviarAssinaturaPelaFila !== "function") {
        finalizeSuccess(await termoAssinaturaApi.criar(corpoAssinatura));
        return;
      }
      const r = desembrulharAssinatura(
        await enviarAssinaturaPelaFila(corpoAssinatura),
      );
      if (r.naFila) {
        // Sem internet: a fila reenvia sozinha; nada marcado como assinado na jornada.
        toast.info(
          "Assinatura guardada; será enviada quando a internet voltar.",
        );
        setPatSigningOpen(false);
        setPatSigningError(null);
        setPatSigningSaving(false);
        return;
      }
      if (r.ok) {
        if (r.assinatura?.id) {
          finalizeSuccess(r.assinatura);
        } else {
          // Sucesso sem id: não registra como assinada; relê.
          if (!Array.isArray(termosDaConsultaRef.current))
            carregarAssinadosLegado();
          setPatSigningOpen(false);
          setPatSigningError(null);
          setPatSigningSaving(false);
        }
        return;
      }
      if (r.naoEntrou) {
        toast.warning("A consulta já foi encerrada; a assinatura não entrou.");
        setPatSigningOpen(false);
        setPatSigningError(null);
        setPatSigningSaving(false);
        return;
      }
      const erro = new Error(
        "Erro ao salvar assinatura: " + (r.erro?.message || "Tente novamente"),
      );
      erro.status = r.status ?? r.erro?.status;
      throw erro;
    } catch (e) {
      if (e?.status === 409) {
        // Já existe para esta consulta: relê sem erro (hub: o aviso entrega a lista nova pela prop).
        if (!Array.isArray(termosDaConsultaRef.current))
          carregarAssinadosLegado();
        toast.info("Este termo já foi registrado nesta consulta.");
        setPatSigningOpen(false);
        setPatSigningError(null);
        setPatSigningSaving(false);
        return;
      }
      setAssinaturaPersistida(false);
      setPatSigningError(e?.message || "Erro ao salvar assinatura");
      setPatSigningRetryable(true);
      setPatSigningSaving(false);
    }
  };

  const handleCancelarEnvioParaTablet = async () => {
    if (backendAssinaturaId) {
      await assinaturaExternaApi.cancelarEnvioExterno(backendAssinaturaId);
    }
    setMetodoEscolhido(null);
    setPatSigningError(null);
    setPatSigningOpen(true);
  };

  const handleTrocarMetodo = async () => {
    if (backendAssinaturaId) {
      await assinaturaExternaApi.cancelarEnvioExterno(backendAssinaturaId);
    }
    setMetodoEscolhido(null);
    setSessaoExternaPayload(null);
    setPatSigningError(null);
    setEscolhaAberta(true);
  };

  const handleFecharAguardando = async () => {
    try {
      if (backendAssinaturaId) {
        await assinaturaExternaApi.cancelarEnvioExterno(backendAssinaturaId);
      }
    } catch {
      toast.error(
        "Não foi possível cancelar o link. Ele pode permanecer ativo.",
      );
    }
    setMetodoEscolhido(null);
  };

  const consultarAssinaturaRemota = async () => {
    try {
      const res = backendAssinaturaId
        ? await termoAssinaturaApi.buscar(backendAssinaturaId)
        : null;
      const recusou =
        res && (res.statusCodigo === "RECUSADO" || res.recusadoEm);
      if (res && recusou) {
        registrarTermoNaJornada(res);
        return;
      }
      if (res && (res.assinaturaPaciente || res.statusCodigo === "ASSINADO")) {
        registrarTermoNaJornada(res);
        return;
      }
      toast.info("Aguardando assinatura. O paciente ainda não assinou.");
    } catch {
      toast.error("Não foi possível consultar a assinatura.");
    }
  };

  const mostrarBuscaDropdown = termosDisponiveis.length > 3;

  const exportarTermoEmBranco = () => {
    import("../../utils/pdfGenerator.js")
      .then(({ generateTermoPdf }) =>
        generateTermoPdf({
          titulo: tituloExibicao,
          conteudo: conteudoExibicao,
          fileName: `termo_em_branco_${Date.now()}.pdf`,
          pacienteCtx,
          clinicaCtx,
          profissionalCtx,
        }),
      )
      .catch(() => {
        toast.error(
          "Não foi possível gerar o PDF do termo em branco. Tente novamente.",
        );
      });
  };

  const handleVerPdfTermo = async (t) => {
    const id = t?.backendAssinaturaId || t?.resultadoCompleto?.id || null;
    if (gerandoPdfId && gerandoPdfId === id) return;
    setGerandoPdfId(id || "__pdf__");
    try {
      let completo = t?.resultadoCompleto || {};
      const ehRecusado =
        completo?.statusCodigo === "RECUSADO" || Boolean(completo?.recusadoEm);
      const precisaHidratar =
        Boolean(id) &&
        (!completo?.conteudoSnapshot ||
          (!ehRecusado && !completo?.assinaturaPaciente));
      if (precisaHidratar) {
        const buscado = await termoAssinaturaApi.buscar(id);
        if (buscado && typeof buscado === "object") {
          completo = { ...completo, ...buscado };
        }
      }
      const { generateTermoPdf } = await import("../../utils/pdfGenerator.js");
      await generateTermoPdf({
        documento: completo,
        titulo:
          completo?.termoTitulo || t?.termoTitulo || "Termo de Consentimento",
        conteudo: completo?.conteudoSnapshot || "",
        assinaturaPaciente: completo?.assinaturaPaciente || null,
        assinaturaProfissional: completo?.assinaturaProfissional || null,
        pacienteCtx,
        clinicaCtx,
        profissionalCtx,
        fuso,
        metadados: {
          statusCodigo: completo?.statusCodigo,
          recusadoEm: completo?.recusadoEm,
          dataHora:
            completo?.pacienteAssinouEm ||
            completo?.recusadoEm ||
            completo?.profissionalAssinouEm ||
            null,
          ipAddress: completo?.ipAddress || null,
          conteudoHash: completo?.conteudoHash || null,
          profissionalNome: completo?.profissionalNome || null,
        },
      });
    } catch {
      toast.error("Não foi possível gerar o PDF do termo. Tente novamente.");
    } finally {
      setGerandoPdfId(null);
    }
  };

  const handleAssinarManualmente = () => {
    setAutoSignatureApplied(false);
    setProfissionalAssinaturaDataUrl("");
    setProfAssinaturaTimestamp(null);
    setTermoAssinaturaDataUrl("");
    setPatAssinaturaTimestamp(null);
    if (typeof setTermoAssinado === "function") setTermoAssinado(false);
    setProfSigningOpen(true);
  };

  const handleSalvarAssinaturaPadrao = async () => {
    if (!assinaturaProfRecenteRef.current) {
      setShowSalvarPadraoPrompt(false);
      return;
    }
    setSavingPadraoPrompt(true);
    try {
      await perfilApi.salvarAssinatura(assinaturaProfRecenteRef.current);
      toast.success("Assinatura padrão salva com sucesso.");
      setShowSalvarPadraoPrompt(false);
    } catch (err) {
      toast.error(
        getApiErrorToastMessage(err, "Erro ao salvar assinatura padrão."),
      );
    } finally {
      setSavingPadraoPrompt(false);
    }
  };

  const handleConcluirClick = () => {
    if (typeof onConcluir !== "function") return;
    const nenhumAssinado =
      termosAssinados.length === 0 &&
      (consentimentosAguardando || []).length === 0;
    const temPendentes = termosPendentesFila.length > 0;
    if (nenhumAssinado || temPendentes) {
      setShowConcluirConfirm(true);
      return;
    }
    onConcluir();
  };

  const concluirConfirmMessage = (() => {
    const nenhumAssinado = termosAssinados.length === 0;
    const temPendentes = termosPendentesFila.length > 0;
    if (nenhumAssinado && temPendentes) {
      return `Nenhum termo foi assinado. Ainda há ${termosPendentesFila.length} termo(s) aguardando assinatura. Deseja sair mesmo assim?`;
    }
    if (nenhumAssinado) {
      return "Nenhum termo foi assinado. Deseja sair mesmo assim?";
    }
    return `Ainda há ${termosPendentesFila.length} termo(s) aguardando assinatura. Deseja sair mesmo assim?`;
  })();

  return (
    <div className="min-w-0">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="rounded-2xl border border-emerald-200 bg-[#dcfce7] p-3 text-[#22c55e]">
            <Shield className="h-7 w-7" strokeWidth={2.5} />
          </div>
          <div>
            <h3 className="text-[20px] font-bold text-[#0f172a]">
              Termos de consentimento
            </h3>
            <p className="text-[14px] font-medium text-[#64748b]">
              Leitura e assinaturas (profissional e paciente)
            </p>
          </div>
        </div>
      </div>

      {consentimentosAguardando.length > 0 ? (
        <div className="mb-6 space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <h4 className="text-[13px] font-bold text-emerald-900">
            Aguardando execução
          </h4>
          {consentimentosAguardando.map((c) => (
            <p
              key={c.termoId}
              className="text-[13px] font-medium text-emerald-800"
            >
              Termo já assinado — {c.titulo}
              {c.assinadoEm
                ? ` — em ${formatTimestamp(c.assinadoEm, fuso)}`
                : ""}
            </p>
          ))}
        </div>
      ) : null}
      {termosAssinados.length > 0 ? (
        <div className="mb-6 space-y-3">
          <h4 className="text-[14px] font-bold text-[#0f172a]">
            Termos desta jornada
          </h4>
          {termosAssinados.map((t, index) => {
            const recusado =
              t.resultadoCompleto?.statusCodigo === "RECUSADO" ||
              Boolean(t.resultadoCompleto?.recusadoEm);
            const recusaData = t.resultadoCompleto?.recusadoEm
              ? formatarInstante(
                  t.resultadoCompleto.recusadoEm,
                  fuso,
                  "dataHoraSeg",
                )
              : null;
            return (
              <div
                key={index}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border px-4 py-3 ${
                  recusado
                    ? "border-red-200 bg-red-50"
                    : "border-emerald-200 bg-emerald-50"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      recusado
                        ? "bg-red-100 text-red-600"
                        : "bg-emerald-100 text-emerald-600"
                    }`}
                  >
                    {recusado ? (
                      <XCircle className="h-4 w-4" strokeWidth={3} />
                    ) : (
                      <Check className="h-4 w-4" strokeWidth={3} />
                    )}
                  </div>
                  <div>
                    <p
                      className={`text-[14px] font-bold ${recusado ? "text-red-900" : "text-emerald-900"}`}
                    >
                      {t.termoTitulo || "Termo de Consentimento"}
                    </p>
                    <p
                      className={`text-[12px] ${recusado ? "text-red-700" : "text-emerald-700"}`}
                    >
                      {recusado
                        ? `Termo recusado pelo paciente${recusaData ? ` em ${recusaData}` : "."}`
                        : "Assinado e salvo com sucesso."}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleVerPdfTermo(t)}
                  disabled={
                    Boolean(gerandoPdfId) &&
                    gerandoPdfId ===
                      (t?.backendAssinaturaId || t?.resultadoCompleto?.id || "__pdf__")
                  }
                  className={`rounded-lg bg-white px-3 py-1.5 text-[12px] font-bold border transition-colors disabled:opacity-50 ${
                    recusado
                      ? "text-red-700 border-red-200 hover:bg-red-100"
                      : "text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                  }`}
                >
                  Ver PDF
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
      <div className="relative mb-6" ref={termoMenuRef}>
        <p className="mb-2 text-[13px] font-medium text-[#64748b]">
          {ROTULO_DROPDOWN_TERMOS}
        </p>
        {termosLoading ? (
          <div className="flex h-12 items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white px-4 text-[13px] text-[#64748b]">
            Carregando termos…
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setTermoMenuOpen((o) => !o)}
              className={`flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 transition-all duration-150 ${
                termoMenuOpen
                  ? "border-[#00a88e] bg-[#f0fdfa] ring-2 ring-[#00a88e]/20"
                  : termoSelecionado
                    ? "border-[#00a88e] bg-[#f0fdfa]"
                    : "border-[#e2e8f0] bg-white hover:border-[#00a88e]/40 hover:bg-[#f8fafc]"
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  termoSelecionado ? "bg-[#00a88e]" : "bg-[#f1f5f9]"
                }`}
              >
                <FileText
                  className={`h-4 w-4 ${termoSelecionado ? "text-white" : "text-[#94a3b8]"}`}
                  strokeWidth={2}
                  aria-hidden
                />
              </div>
              <div className="min-w-0 flex-1 text-left">
                {termosPendentesFila.length > 0 ? (
                  <>
                    <p className="text-[14px] font-semibold text-[#0f172a]">
                      {termosPendentesFila.length} termo(s) selecionado(s)
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#64748b]">
                      Clique para adicionar ou remover termos
                    </p>
                  </>
                ) : (
                  <p className="text-[14px] text-[#94a3b8]">
                    {ROTULO_DROPDOWN_TERMOS}
                  </p>
                )}
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#94a3b8] transition-transform duration-150 ${termoMenuOpen ? "rotate-180" : ""}`}
                strokeWidth={2}
                aria-hidden
              />
            </button>
            {termoMenuOpen && termosDisponiveis.length > 0 ? (
              <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-xl animate-in fade-in slide-in-from-top-2 duration-150">
                {mostrarBuscaDropdown ? (
                  <div className="border-b border-[#f1f5f9] px-3 pb-2 pt-3">
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <input
                        ref={termoSearchInputRef}
                        type="search"
                        placeholder="Buscar termo..."
                        value={termoSearch}
                        onChange={(e) => setTermoSearch(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#e2e8f0] py-2 pl-9 pr-3 text-[13px] outline-none focus:border-[#00a88e] focus:ring-2 focus:ring-[#00a88e]/10"
                      />
                    </div>
                  </div>
                ) : null}
                <div className="max-h-[240px] overflow-y-auto [-webkit-overflow-scrolling:touch]">
                  {linhasDropdown.length === 0 ? (
                    <div className="px-4 py-6 text-center text-[13px] text-[#94a3b8]">
                      Nenhum termo encontrado
                    </div>
                  ) : (
                    linhasDropdown.map((linha) => {
                      return (
                        <button
                          type="button"
                          key={linha.id}
                          onClick={() => abrirTermoParaAssinatura(linha.id)}
                          className="flex w-full items-start gap-3 border-b border-[#f8fafc] px-3 py-2.5 text-left last:border-0 hover:bg-[#f8fafc]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[14px] font-semibold text-[#0f172a]">
                              {linha.titulo}
                            </p>
                            {linha.selo === "OBRIGATORIO" ? (
                              <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                                Obrigatório
                              </span>
                            ) : null}
                            <p className="mt-0.5 line-clamp-1 text-[12px] text-[#64748b]">
                              {linha.preview}
                            </p>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      <ListaTermosAguardando
        ids={termosPendentesFila}
        termoAbertoId={termoSelecionadoId}
        idsFilaExigida={idsFilaExigidaAtual}
        tituloDe={tituloDoTermoId}
        onAbrir={abrirTermoParaAssinatura}
      />
      {!termosLoading && termosDisponiveis.length === 0 ? (
        <div className="mb-6 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-4 text-[13px] font-medium text-[#92400e]">
          Nenhum termo cadastrado. Crie termos em Configurações → Clínica →
          Termos.
        </div>
      ) : null}

      {!termosLoading && procedimentosSemVinculo.length > 0 ? (
        <div className="mb-6 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-[13px] text-[#64748b]">
          Este procedimento não exige termo vinculado.
        </div>
      ) : null}

      {termoSelecionado ? (
          <>
            {profissionalAssinaturaDataUrl && termoAssinaturaDataUrl ? null : (
              <div className="mb-3 flex items-center justify-end">
                <button
                  type="button"
                  onClick={exportarTermoEmBranco}
                  className="flex items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#0f172a] shadow-sm transition-colors hover:bg-[#f8fafc]"
                >
                  Exportar PDF em branco
                </button>
              </div>
            )}
            <div className="mb-8">
              <TermoVisualizacao
                nomeProcedimento={null}
                titulo={tituloExibicao}
                conteudo={conteudoExibicao}
                {...{ pacienteCtx, clinicaCtx, profissionalCtx }}
              >
          {podeExibirAssinaturas ? (
            <div className="space-y-6">
              <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[15px] font-bold text-[#0f172a]">
                    1. Assinatura do Profissional
                  </h4>
                  {profissionalAssinaturaDataUrl ? (
                    <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      ✓ Assinado
                    </span>
                  ) : (
                    <span className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      Obrigatório
                    </span>
                  )}
                </div>
                {profissionalAssinaturaDataUrl ? (
                  <div className="flex flex-col items-stretch gap-2">
                    <img
                      src={profissionalAssinaturaDataUrl}
                      alt="Assinatura do profissional"
                      className="mx-auto h-20 max-w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] object-contain"
                    />
                    <div className="flex items-center gap-1.5 text-[12px] text-[#64748b]">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span>
                        Assinado em{" "}
                        {formatTimestamp(profAssinaturaTimestamp, fuso)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAssinaturaPersistida(false);
                        setProfissionalAssinaturaDataUrl("");
                        setAutoSignatureApplied(false);
                        setProfAssinaturaTimestamp(null);
                        setTermoAssinaturaDataUrl("");
                        setPatAssinaturaTimestamp(null);
                        if (typeof setTermoAssinado === "function")
                          setTermoAssinado(false);
                        setProfSigningOpen(true);
                      }}
                      className="self-start text-[12px] font-medium text-[#64748b] hover:text-[#475569]"
                    >
                      Refazer assinatura
                    </button>
                    {autoSignatureApplied ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Assinatura automática aplicada
                        </span>
                        <button
                          type="button"
                          onClick={handleAssinarManualmente}
                          className="text-[12px] font-medium text-[#00a88e] hover:text-[#0f766e]"
                        >
                          Assinar manualmente
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4 py-6 text-center">
                    <PenLine
                      className="h-12 w-12 text-[#94a3b8]"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                    <p
                      className="text-[13px] font-medium text-[#64748b]"
                    >
                      Clique para assinar digitalmente
                    </p>
                    <button
                      type="button"
                      onClick={() => setProfSigningOpen(true)}
                      className="rounded-lg bg-[#00a88e] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#00967f]"
                    >
                      Assinar como Profissional
                    </button>
                  </div>
                )}
              </div>
              <div className="relative min-h-[220px] overflow-hidden rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[15px] font-bold text-[#0f172a]">
                    2. Assinatura do Paciente
                  </h4>
                  <div className="flex items-center gap-2">
                  {termoAssinaturaDataUrl && profissionalAssinaturaDataUrl ? (
                    <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      ✓ Assinado
                    </span>
                  ) : (
                    <span className="rounded-md bg-[#64748b] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      Após profissional
                    </span>
                  )}
                  </div>
                </div>
                {!profissionalAssinaturaDataUrl ? (
                  <div className="relative flex min-h-[180px] flex-col items-center justify-center rounded-lg bg-[#f8fafc]">
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-lg bg-slate-500/85 px-4 text-center">
                      <Lock
                        className="h-10 w-10 text-white"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <p className="text-[13px] font-semibold text-white">
                        Aguardando assinatura do profissional
                      </p>
                      <button
                        type="button"
                        disabled
                        className="cursor-not-allowed rounded-lg bg-[#00a88e] px-4 py-2.5 text-[13px] font-semibold text-white opacity-50"
                      >
                        Assinar como Paciente
                      </button>
                    </div>
                  </div>
                ) : termoAssinaturaDataUrl ? (
                  <div className="flex flex-col items-stretch gap-2">
                    <img
                      src={termoAssinaturaDataUrl}
                      alt="Assinatura do paciente"
                      className="mx-auto h-20 max-w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc] object-contain"
                    />
                    <div className="flex items-center gap-1.5 text-[12px] text-[#64748b]">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span>
                        Assinado em{" "}
                        {formatTimestamp(patAssinaturaTimestamp, fuso)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAssinaturaPersistida(false);
                        setTermoAssinaturaDataUrl("");
                        setPatAssinaturaTimestamp(null);
                        if (typeof setTermoAssinado === "function")
                          setTermoAssinado(false);
                        setPatSigningOpen(true);
                      }}
                      className="self-start font-medium text-[12px] text-[#64748b] hover:text-[#475569]"
                    >
                      Refazer assinatura
                    </button>
                  </div>
                ) : pacienteRecusou ? (
                  <div className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-red-300 bg-red-50 py-5 text-center">
                    <AlertTriangle
                      className="h-10 w-10 text-red-500"
                      strokeWidth={1.5}
                    />
                    <p
                      className="text-[13px] font-bold text-red-700"
                      data-recusa="paciente"
                    >
                      O paciente recusou assinar o documento.
                    </p>
                    <p className="text-[12px] text-red-600 max-w-[300px]">
                      Como o consentimento não foi concedido, o procedimento não
                      poderá ser realizado.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPacienteRecusou(false)}
                      className="mt-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-[11px] font-bold text-red-700 shadow-sm transition-colors hover:bg-red-50"
                    >
                      Mudar de ideia (Assinar)
                    </button>
                  </div>
                ) : (
                  <div
                    className="flex flex-col items-center gap-4 py-6 text-center"
                  >
                    <PenLine
                      className="h-12 w-12 text-[#94a3b8]"
                      strokeWidth={1.75}
                      aria-hidden
                    />
                    <p
                      className="text-[13px] font-medium text-[#64748b]"
                    >
                      Disponibilize o dispositivo para o paciente
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={() => setEscolhaAberta(true)}
                        className="rounded-lg bg-[#0f172a] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#1e293b] transition-colors"
                      >
                        Solicitar Assinatura
                      </button>
                      <button
                        type="button"
                        onClick={(evento) => {
                          evento.preventDefault();
                          evento.stopPropagation();
                          setShowConfirmRecusa(true);
                        }}
                        className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[13px] font-semibold text-red-700 hover:bg-red-100 transition-colors"
                      >
                        Recusar a assinar
                      </button>
                    </div>
                    {backendAssinaturaId ? (
                      <button
                        type="button"
                        onClick={consultarAssinaturaRemota}
                        className="text-[12px] font-medium text-[#64748b] hover:text-[#475569]"
                      >
                        Atualizar status (Verificar assinatura remota)
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          ) : null}
              </TermoVisualizacao>
            </div>
          </>
      ) : null}
      <SignatureFullscreenModal
        open={profSigningOpen}
        title="Assinatura do Profissional"
        onClose={() => setProfSigningOpen(false)}
        canvasRef={profCanvasRef}
        hasStrokeRef={profHasStrokeRef}
        mobilePortrait={mobilePortrait}
        onConfirm={handleConfirmProf}
      />
      <SignatureFullscreenModal
        open={patSigningOpen}
        title="Assinatura do Paciente"
        onClose={() => {
          if (patSigningSaving) return;
          setPatSigningOpen(false);
          setPatSigningError(null);
        }}
        canvasRef={patCanvasRef}
        hasStrokeRef={patHasStrokeRef}
        mobilePortrait={mobilePortrait}
        onConfirm={handleConfirmPat}
        error={patSigningError}
        saving={patSigningSaving}
        retryable={patSigningRetryable}
      />
      <ModalEscolhaAssinatura
        open={escolhaAberta}
        onClose={() => {
          setEscolhaAberta(false);
          setPatSigningError(null);
        }}
        onSelectTablet={() => {
          setEscolhaAberta(false);
          setPatSigningOpen(true);
        }}
        onSelectQrCode={() =>
          handlePrepararSessaoExterna({
            metodoCodigo: "DISPOSITIVO_PROPRIO_LOCAL",
            canalCodigo: null,
          })
        }
        onSelectLink={() =>
          handlePrepararSessaoExterna({
            metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
            canalCodigo: "WHATSAPP",
          })
        }
        opcoes={opcoesMetodosAssinatura}
        onAbrirConfiguracoes={onAbrirMetodosAssinatura}
      />
      <AguardandoPacienteModal
        open={Boolean(metodoEscolhido)}
        onClose={handleFecharAguardando}
        escolha={metodoEscolhido}
        sessaoExternaPayload={
          sessaoExternaPayload || {
            termoAssinaturaId: backendAssinaturaId,
            telefonePaciente: pacienteCtx?.telefone || null,
          }
        }
        onAssinaturaConcluida={consultarAssinaturaRemota}
        onCancelar={handleCancelarEnvioParaTablet}
        onTrocarMetodo={handleTrocarMetodo}
      />
      {showSalvarPadraoPrompt ? (
        <div className="fixed inset-0 z-[320] flex items-center justify-center bg-slate-900/45 px-4">
          <div className="w-full max-w-md rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
            <h4 className="text-[16px] font-bold text-[#0f172a]">
              Assinatura detectada!
            </h4>
            <p className="mt-2 text-[14px] text-[#475569]">
              Deseja salvar esta assinatura para agilizar os próximos
              atendimentos?
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={handleSalvarAssinaturaPadrao}
                disabled={savingPadraoPrompt}
                className="h-10 flex-1 rounded-lg bg-[#00a88e] px-3 text-[13px] font-semibold text-white hover:bg-[#00967f] disabled:cursor-not-allowed disabled:bg-[#e2e8f0] disabled:text-[#94a3b8]"
              >
                {savingPadraoPrompt ? "Salvando…" : "Sim, salvar"}
              </button>
              <button
                type="button"
                onClick={() => setShowSalvarPadraoPrompt(false)}
                disabled={savingPadraoPrompt}
                className="h-10 flex-1 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#64748b] hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Agora não
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <DialogoTermoSalvo
        open={
          Boolean(pendingNextTermoId) &&
          termosPendentesFila.includes(String(pendingNextTermoId))
        }
        quantidade={termosPendentesFila.length}
        onAbrirProximo={() => {
          const proximo = pendingNextTermoId;
          setPendingNextTermoId(null);
          abrirTermoParaAssinatura(proximo);
        }}
        onDepois={() => setPendingNextTermoId(null)}
      />
      {showConcluirConfirm ? (
        <div className="fixed inset-0 z-[320] flex items-center justify-center bg-slate-900/45 px-4">
          <div className="w-full max-w-md rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-2xl">
            <h4 className="text-[16px] font-bold text-[#0f172a]">
              Sair sem assinar?
            </h4>
            <p className="mt-2 text-[14px] text-[#475569]">
              {concluirConfirmMessage}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowConcluirConfirm(false)}
                className="h-10 flex-1 rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] font-semibold text-[#64748b] hover:bg-[#f8fafc]"
              >
                Continuar assinando
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConcluirConfirm(false);
                  onConcluir();
                }}
                className="h-10 flex-1 rounded-lg bg-[#00a88e] px-3 text-[13px] font-semibold text-white hover:bg-[#00967f]"
              >
                Sim, sair
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {typeof onConcluir === "function" ? (
        <div className="mt-6 flex justify-end border-t border-[#e2e8f0] pt-5">
          <button
            type="button"
            onClick={handleConcluirClick}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#00a88e] px-6 py-3 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#00967f]"
          >
            Concluir Termos
          </button>
        </div>
      ) : null}
      <DialogoConfirmarRecusa
        open={showConfirmRecusa}
        onCancelar={() => setShowConfirmRecusa(false)}
        onConfirmar={async () => {
          if (salvandoRecusaRef.current) return;
          setShowConfirmRecusa(false);
          if (!backendAssinaturaId) {
            setPacienteRecusou(true);
            return;
          }
          salvandoRecusaRef.current = true;
          try {
            const resultado = await termoAssinaturaApi.concluirPresencial(
              backendAssinaturaId,
              {
                pacienteRecusou: true,
                assinaturaProfissional: profissionalAssinaturaDataUrl || null,
                profissionalAssinouEm:
                  profissionalAssinaturaDataUrl
                    ? profAssinaturaTimestamp != null
                      ? new Date(profAssinaturaTimestamp).toISOString()
                      : new Date().toISOString()
                    : null,
                metodoCodigo: "DISPOSITIVO_CLINICA",
              },
            );
            registrarTermoNaJornada(resultado);
          } catch (err) {
            setPacienteRecusou(false);
            toast.error(
              getApiErrorToastMessage(
                err,
                "Não foi possível registrar a recusa.",
              ),
            );
          } finally {
            salvandoRecusaRef.current = false;
          }
        }}
      />
    </div>
  );
}

export function Step4Procedimento({
  pacienteIdForProcedures: _pacienteIdForProcedures = null,
  nomeProcedimento = "",
  setNomeProcedimento: _setNomeProcedimento = () => {},
  setNomeProcedimentoCatalogoId: _setNomeProcedimentoCatalogoId = () => {},
  setProcedimentoDoCatalogo: _setProcedimentoDoCatalogo,
  onValidarTermosCatalogo,
  execucaoBloqueadaPorTermos = false,
  termosValidando = false,
  titulosTermosFaltantes = [],
  resolucao = null,
  onIrParaTermosGate,
  consentimentosAguardandoExecucao: consentimentosAguardando = [],
  observacoesExecucao = "",
  setObservacoesExecucao = () => {},
  procedureCapturedPhotos = [],
  procedurePhotoMax = CONSULTA_PHOTO_MAX,
  onProcedureUploadFiles,
  onProcedureRemovePhoto,
  step4Errors = {},
  setStep4Errors = () => {},
  fotosAvaliacao = [],
  onProcedureFotoCategoriaSync = () => {},
  onProcedureAnnotatePhoto,
  mapaState = null,
  roleUserId = null,
  procedimentoFeitoId = null,
  catalogoId = null,
  procedimentosSessao = [],
  setProcedimentosSessao = (arg) => {
    if (import.meta.env.DEV) {
      console.warn(
        "[Step4LGPD] setProcedimentosSessao chamado com handler default vazio:",
        arg,
      );
    }
  },
  activeProcedimentoIndex: _activeProcedimentoIndex = 0,
  setActiveProcedimentoIndex = null,
  journeyPlanejamentoCtx = null,
  planejamentoItemId = null,
  planejamentoId = null,
  procedimentosComPontos = [],
  sidebarInsetPx = 0,
  pendingMapaCapture = null,
  onMapaCaptureConsumed = () => {},
  onPrepareMapaCapture = () => {},
  onEnsureProcedimento = () => Promise.resolve(null),
  onAutoSaveProcedimento = null,
  onObservacaoExecucaoBlur = null,
  onProcedureOpenCamera,
  onClearMapaCaptureIntent,
  /** Id do item da consulta (servidor); só com ele a observação ganha `data-campo-consulta`. */
  itemId = null,
  /** F5: (photo) => path /arquivo da foto no servidor (`?v=` pela versão que a foto conhece); repassado às faixas. */
  urlArquivoReserva = null,
}) {
  const { fuso } = useFusoClinica();
  const acaoProcedimentoInFlightRef = React.useRef(false);
  const [acaoProcedimentoBusy, setAcaoProcedimentoBusy] = React.useState(false);
  const [confirmRemoverProc, setConfirmRemoverProc] = React.useState(null);

  const [modalDecisaoPlano, setModalDecisaoPlano] = React.useState({
    open: false,
    catalogo: null,
    itemPlano: null,
  });
  const [obsaveStatus, setObsaveStatus] = React.useState(""); // '' | 'saving' | 'saved'
  const uploadInputRef = React.useRef(null);
  const { options: catalogoOptions } = useProcedimentosOptions();
  const procedimentoSearchOptions = useMemo(
    () =>
      catalogoOptions.map((o) => ({
        id: o.id,
        nome: o.nomeProcedimento,
        tipoCodigo: o.tipoCodigo,
        duracaoMin: o.duracaoMin,
      })),
    [catalogoOptions],
  );
  const itensFaltantes = useMemo(() => {
    const detalhados = detalharTermosFaltantes(resolucao);
    if (detalhados.length > 0) return detalhados;
    return (titulosTermosFaltantes || []).map((t, idx) => ({
      termoId: `termo_${idx}`,
      titulo: t,
      procedimentos: [],
    }));
  }, [resolucao, titulosTermosFaltantes]);

  const itensSemTermoExigido = useMemo(() => {
    return procedimentosSemTermoExigido(resolucao);
  }, [resolucao]);

  const procedimentosSelecionados = useMemo(() => {
    const isPlaceholder = (nome) =>
      !nome || /^Procedimento\s*\d*$/i.test(String(nome).trim());

    if (Array.isArray(procedimentosSessao) && procedimentosSessao.length > 0) {
      const validos = procedimentosSessao.filter((p) => {
        if (p?.nomeSoDeTela === true) return false;
        const cid =
          p.catalogoProcedimentoSaudeId ||
          p.nomeProcedimentoCatalogoId ||
          p.catalogoId;
        const nome = p.nomeProcedimento || p.procedimentoNome || p.nome;
        if (!cid && ehRotuloDeTela(nome)) return false;
        if (isPlaceholder(nome) && !cid) return false;
        if (isPlaceholder(nome) && cid) {
          const matched = procedimentoSearchOptions.find(
            (o) => String(o.id) === String(cid),
          );
          if (!matched || isPlaceholder(matched.nome)) return false;
        }
        return Boolean(
          (cid && String(cid).trim()) ||
          (nome && String(nome).trim() && !isPlaceholder(nome)),
        );
      });
      if (validos.length > 0) {
        const chavesVistas = new Set();
        return validos
          .map((p, idx) => {
            const cid = String(
              p.catalogoProcedimentoSaudeId ||
                p.nomeProcedimentoCatalogoId ||
                p.catalogoId ||
                p.itemId ||
                p._uid ||
                p.id ||
                `idx_${idx}`,
            );
            const matched = procedimentoSearchOptions.find(
              (o) => String(o.id) === cid,
            );
            const rawNome =
              p.nomeProcedimento ||
              p.procedimentoNome ||
              p.nome ||
              matched?.nome;
            const finalNome = !isPlaceholder(rawNome)
              ? rawNome
              : matched?.nome && !isPlaceholder(matched.nome)
                ? matched.nome
                : "";
            return {
              id: cid,
              _uid: p._uid || cid,
              nome: finalNome,
              tipoCodigo: matched?.tipoCodigo,
              duracaoMin: matched?.duracaoMin,
              planejamentoItemId: p.planejamentoItemId || null,
              isAvulso: Boolean(p.isAvulso),
            };
          })
          .filter((item) => {
            if (
              !item.nome ||
              isPlaceholder(item.nome) ||
              ehRotuloDeTela(item.nome)
            )
              return false;
            const keyUnica = item.id.startsWith("idx_")
              ? item.nome.toLowerCase()
              : item.id;
            if (chavesVistas.has(keyUnica)) return false;
            chavesVistas.add(keyUnica);
            return true;
          });
      }
    }
    if (
      catalogoId &&
      nomeProcedimento &&
      String(nomeProcedimento).trim() &&
      !isPlaceholder(nomeProcedimento)
    ) {
      if (ehRotuloDeTela(nomeProcedimento)) return [];
      return procedimentoSearchOptions.filter(
        (p) => String(p.id).trim() === String(catalogoId).trim(),
      );
    }
    return [];
  }, [
    procedimentosSessao,
    catalogoId,
    nomeProcedimento,
    procedimentoSearchOptions,
  ]);

  const procsIdsKey = useMemo(() => {
    return (procedimentosSelecionados || [])
      .map((p) =>
        String(
          p.catalogoProcedimentoSaudeId ||
            p.catalogoId ||
            p.nomeProcedimentoCatalogoId ||
            p.id ||
            "",
        ),
      )
      .filter((id) => id && id !== "undefined" && id !== "null")
      .sort()
      .join(",");
  }, [procedimentosSelecionados]);

  const lastValidatedKeyRef = useRef("");
  useEffect(() => {
    if (!procsIdsKey) {
      lastValidatedKeyRef.current = "";
      return;
    }
    if (typeof onValidarTermosCatalogo !== "function") return;
    if (lastValidatedKeyRef.current === procsIdsKey && resolucao !== null)
      return;
    lastValidatedKeyRef.current = procsIdsKey;
    const ids = procsIdsKey.split(",").filter(Boolean);
    if (ids.length === 0) return;
    const nomes = (procedimentosSelecionados || [])
      .map((p) => p.nomeProcedimento || p.nome || "")
      .filter(Boolean)
      .join(" + ");
    void onValidarTermosCatalogo(ids, nomes, {
      abrirModal: false,
      procedimentosSessaoOverride: procedimentosSessao,
    });
  }, [
    procsIdsKey,
    resolucao,
    onValidarTermosCatalogo,
    procedimentosSelecionados,
    procedimentosSessao,
  ]);

  const procedimentosSessaoMapa = useMemo(
    () =>
      Array.isArray(procedimentosSessao)
        ? procedimentosSessao.filter((l) => !ehLinhaConsultaSemCatalogo(l))
        : procedimentosSessao,
    [procedimentosSessao],
  );

  const itensPlanoPendentes = useMemo(() => {
    const rawItens =
      journeyPlanejamentoCtx?.itens ||
      journeyPlanejamentoCtx?.planejamentoItens ||
      [];
    if (!Array.isArray(rawItens) || rawItens.length === 0) {
      if (
        journeyPlanejamentoCtx?.itemIdByCatalogo &&
        Object.keys(journeyPlanejamentoCtx.itemIdByCatalogo).length > 0
      ) {
        const idsNaSessao = new Set(
          (procedimentosSessao || []).map((p) =>
            String(
              p.catalogoProcedimentoSaudeId ||
                p.nomeProcedimentoCatalogoId ||
                p.catalogoId ||
                p.id,
            ),
          ),
        );
        return Object.entries(journeyPlanejamentoCtx.itemIdByCatalogo)
          .filter(([catId]) => !idsNaSessao.has(String(catId)))
          .map(([catId, planItemId]) => {
            const matched = procedimentoSearchOptions.find(
              (o) => String(o.id) === String(catId),
            );
            return {
              id: String(catId),
              planejamentoItemId: planItemId,
              nome: matched?.nome || "Procedimento do Plano",
              planoTitulo:
                journeyPlanejamentoCtx?.titulo || "Plano de Tratamento",
            };
          });
      }
      return [];
    }
    const idsNaSessao = new Set(
      (procedimentosSessao || []).map((p) =>
        String(
          p.catalogoProcedimentoSaudeId ||
            p.nomeProcedimentoCatalogoId ||
            p.catalogoId ||
            p.id,
        ),
      ),
    );
    const isGeneric = (name) =>
      !name ||
      /^Procedimento\s*(do\s*Plano)?\s*\d*$/i.test(String(name).trim());

    return rawItens
      .filter((it) => {
        const cid = String(
          it.catalogoProcedimentoSaudeId || it.catalogoId || it.id,
        );
        const status = String(
          it.statusItem || it.statusProcedimentoCodigo || it.status || "",
        ).toLowerCase();
        const jaConcluido =
          status === "finalizado" ||
          status === "cancelado" ||
          it.concluido === true;
        return !jaConcluido && !idsNaSessao.has(cid);
      })
      .map((it) => {
        const catIdReal =
          it.catalogoProcedimentoSaudeId ||
          it.catalogoId ||
          it.nomeProcedimentoCatalogoId ||
          null;
        const cid = String(catIdReal || it.id);
        const matched = procedimentoSearchOptions.find(
          (o) => String(o.id) === cid,
        );
        const rawNome = it.nomeProcedimento || it.catalogoNome || it.nome;
        const nomeFinal = !isGeneric(rawNome)
          ? rawNome
          : matched?.nome || rawNome || "Procedimento do Plano";

        return {
          id: String(it.id || it.planejamentoItemId),
          catalogoProcedimentoSaudeId: catIdReal,
          catalogoId: catIdReal,
          planejamentoItemId: it.planejamentoItemId || it.id,
          nome: nomeFinal,
          planoTitulo:
            it.planoTitulo ||
            it.planoNome ||
            journeyPlanejamentoCtx?.titulo ||
            "Plano de Tratamento",
        };
      });
  }, [journeyPlanejamentoCtx, procedimentosSessao, procedimentoSearchOptions]);

  const ehSlotInicialVazio = React.useCallback((slot) => {
    if (!slot) return true;
    if (ehLinhaConsultaSemCatalogo(slot)) return false;
    const temCat = Boolean(
      String(
        slot.catalogoProcedimentoSaudeId ||
          slot.nomeProcedimentoCatalogoId ||
          slot.catalogoId ||
          "",
      ).trim(),
    );
    const temPlan = Boolean(String(slot.planejamentoItemId || "").trim());
    if (temCat || temPlan) return false;
    if (slot.nomeSoDeTela === true) return true;
    const nome = String(
      slot.nomeProcedimento || slot.procedimentoNome || slot.nome || "",
    ).trim();
    return !nome || /^Procedimento\s*\d*$/i.test(nome) || ehRotuloDeTela(nome);
  }, []);

  const handleAdicionarItemDoPlano = React.useCallback(
    async (itemPlano) => {
      if (acaoProcedimentoInFlightRef.current) return;
      const safeCatId = itemPlano.catalogoProcedimentoSaudeId
        ? String(itemPlano.catalogoProcedimentoSaudeId).trim()
        : null;
      const jaExiste = (procedimentosSessao || []).some((p) => {
        if (!p || ehLinhaConsultaSemCatalogo(p)) return false;
        const pCid = String(
          p.catalogoProcedimentoSaudeId ||
            p.catalogoId ||
            p.nomeProcedimentoCatalogoId ||
            "",
        ).trim();
        return (
          (safeCatId && pCid === safeCatId) ||
          (itemPlano.planejamentoItemId &&
            String(p.planejamentoItemId || "") ===
              String(itemPlano.planejamentoItemId)) ||
          (p.id != null &&
            itemPlano.id != null &&
            String(p.id) === String(itemPlano.id))
        );
      });
      if (jaExiste) return;

      acaoProcedimentoInFlightRef.current = true;
      setAcaoProcedimentoBusy(true);
      let validarArgs = null;
      try {
        const novoItem = criarItemProcedimentoSessao(
          {
            catalogoProcedimentoSaudeId: safeCatId,
            catalogoId: safeCatId,
            nomeProcedimentoCatalogoId: safeCatId,
            nomeProcedimento: itemPlano.nome,
            nome: itemPlano.nome,
            planejamentoItemId: itemPlano.planejamentoItemId || null,
            isAvulso: false,
          },
          (procedimentosSessao || []).length,
          procedimentosSessao || [],
        );
        const isFirstEmpty =
          (procedimentosSessao || []).length === 1 &&
          ehSlotInicialVazio(procedimentosSessao[0]);
        const itemFinal =
          isFirstEmpty && procedimentosSessao[0]?.itemId
            ? {
                ...novoItem,
                itemId: procedimentosSessao[0].itemId,
                nomeSoDeTela: false,
              }
            : { ...novoItem, nomeSoDeTela: false };
        const novaLista = isFirstEmpty
          ? [itemFinal]
          : [...(procedimentosSessao || []), itemFinal];
        if (typeof setProcedimentosSessao === "function") {
          setProcedimentosSessao(novaLista);
        }
        if (typeof setActiveProcedimentoIndex === "function") {
          setActiveProcedimentoIndex(isFirstEmpty ? 0 : novaLista.length - 1);
        }
        const procsReais = novaLista.filter(
          (p) => !ehLinhaConsultaSemCatalogo(p),
        );
        setStep4Errors((prev) => ({
          ...prev,
          nomeProcedimento: false,
          catalogoId: false,
        }));
        if (typeof onValidarTermosCatalogo === "function") {
          const todosIds = procsReais
            .map((p) => p.catalogoProcedimentoSaudeId || p.catalogoId || p.id)
            .filter((id) => id && id !== "undefined" && id !== "null");
          validarArgs = [
            todosIds,
            procsReais.map((p) => p.nomeProcedimento || p.nome).join(" + "),
            {
              abrirModal: false,
              procedimentosSessaoOverride: novaLista,
            },
          ];
        }
      } finally {
        acaoProcedimentoInFlightRef.current = false;
        setAcaoProcedimentoBusy(false);
      }
      if (validarArgs) {
        await onValidarTermosCatalogo(...validarArgs);
      }
    },
    [
      procedimentosSessao,
      setProcedimentosSessao,
      setActiveProcedimentoIndex,
      setStep4Errors,
      onValidarTermosCatalogo,
      ehSlotInicialVazio,
    ],
  );

  const matchProcSessao = React.useCallback((p, pid) => {
    const matchCat =
      String(
        p?.catalogoProcedimentoSaudeId ||
          p?.catalogoId ||
          p?.nomeProcedimentoCatalogoId ||
          "",
      ).trim() === pid;
    const matchItem = String(p?.itemId || "").trim() === pid;
    const matchUid = String(p?._uid || "").trim() === pid;
    const matchId = String(p?.id || "").trim() === pid;
    const matchNome =
      String(p?.nomeProcedimento || p?.procedimentoNome || p?.nome || "")
        .trim()
        .toLowerCase() === pid.toLowerCase();
    return matchCat || matchItem || matchUid || matchId || matchNome;
  }, []);

  const executarRemocaoProcedimentoConfirmada = React.useCallback(
    async (procId) => {
      const pid = String(procId || "").trim();
      if (!pid) return;
      acaoProcedimentoInFlightRef.current = true;
      setAcaoProcedimentoBusy(true);
      try {
        const listaAtual = Array.isArray(procedimentosSessao)
          ? procedimentosSessao
          : [];
        const procsReaisAntes = listaAtual.filter(
          (p) => !ehLinhaConsultaSemCatalogo(p) && !p.nomeSoDeTela,
        );
        const idxAlvo = procsReaisAntes.findIndex((p) =>
          matchProcSessao(p, pid),
        );
        const procAlvo = idxAlvo >= 0 ? procsReaisAntes[idxAlvo] : null;

        if (
          mapaState &&
          typeof mapaState.removerPontosPorProcedimento === "function"
        ) {
          mapaState.removerPontosPorProcedimento(procAlvo || pid, {
            ehUnicoProcedimento: procsReaisAntes.length <= 1,
            procedimentoIndex: idxAlvo >= 0 ? idxAlvo : null,
          });
        }

        const novaLista = listaAtual.filter((p) => {
          if (ehLinhaConsultaSemCatalogo(p)) return true;
          return !matchProcSessao(p, pid);
        });
        const slotBase =
          listaAtual.find((p) => p?.itemId && !ehLinhaConsultaSemCatalogo(p)) ||
          listaAtual[0];
        const ehSlotAgenda = Boolean(
          slotBase?.agendaId || slotBase?.isAgendaRetorno,
        );
        const listaFinal =
          novaLista.length === 0 &&
          slotBase?.itemId &&
          !ehLinhaConsultaSemCatalogo(slotBase)
            ? [
                {
                  itemId: ehSlotAgenda ? slotBase.itemId : null,
                  agendaId: slotBase.agendaId ?? null,
                  isAgendaRetorno: Boolean(slotBase.isAgendaRetorno),
                  legado: false,
                  orient: null,
                  catalogoProcedimentoSaudeId: null,
                  nomeProcedimentoCatalogoId: null,
                  catalogoId: null,
                  planejamentoItemId: null,
                  nomeProcedimento: "",
                  procedimentoNome: "",
                  nome: "",
                  nomeSoDeTela: true,
                },
              ]
            : novaLista;
        if (typeof setProcedimentosSessao === "function") {
          // Só quem a pessoa tirou aqui pode ser apagado no servidor.
          listaAtual
            .filter((p) => !novaLista.includes(p))
            .forEach((p) => marcarItemRemovidoPelaPessoa(p?.itemId));
          setProcedimentosSessao(listaFinal);
        }
        const primeiroRealIdx = listaFinal.findIndex(
          (p) => p && !ehLinhaConsultaSemCatalogo(p) && !p.nomeSoDeTela,
        );
        if (typeof setActiveProcedimentoIndex === "function") {
          setActiveProcedimentoIndex(
            primeiroRealIdx >= 0 ? primeiroRealIdx : 0,
          );
        }
        const procsReais = listaFinal.filter(
          (p) => !ehLinhaConsultaSemCatalogo(p) && !p.nomeSoDeTela,
        );
        setStep4Errors((prev) => ({
          ...prev,
          nomeProcedimento: false,
          catalogoId: false,
        }));
        if (typeof onValidarTermosCatalogo === "function") {
          const todosIds = procsReais
            .map((p) => p.catalogoProcedimentoSaudeId || p.catalogoId || p.id)
            .filter((id) => id && id !== "undefined" && id !== "null");
          await onValidarTermosCatalogo(
            todosIds,
            procsReais.map((p) => p.nomeProcedimento || p.nome).join(" + "),
            {
              abrirModal: false,
              procedimentosSessaoOverride: listaFinal,
            },
          );
        }
      } finally {
        acaoProcedimentoInFlightRef.current = false;
        setAcaoProcedimentoBusy(false);
      }
    },
    [
      procedimentosSessao,
      matchProcSessao,
      mapaState,
      setProcedimentosSessao,
      setActiveProcedimentoIndex,
      setStep4Errors,
      onValidarTermosCatalogo,
    ],
  );

  const solicitarRemocaoProcedimento = React.useCallback(
    async (procId) => {
      const pid = String(procId || "").trim();
      if (!pid) return;
      const procsReais = (procedimentosSessao || []).filter(
        (p) => !ehLinhaConsultaSemCatalogo(p) && !p.nomeSoDeTela,
      );
      const idxAlvo = procsReais.findIndex((p) => matchProcSessao(p, pid));
      const procAlvo = idxAlvo >= 0 ? procsReais[idxAlvo] : null;
      if (
        mapaState &&
        typeof mapaState.contarPontosPorProcedimento === "function"
      ) {
        const stats = mapaState.contarPontosPorProcedimento(procAlvo || pid, {
          ehUnicoProcedimento: procsReais.length <= 1,
          procedimentoIndex: idxAlvo >= 0 ? idxAlvo : null,
        });
        if ((stats?.pontosCount || 0) > 0) {
          setConfirmRemoverProc({ procId: pid, proc: procAlvo, stats });
          return;
        }
      }
      await executarRemocaoProcedimentoConfirmada(pid);
    },
    [
      procedimentosSessao,
      matchProcSessao,
      mapaState,
      executarRemocaoProcedimentoConfirmada,
    ],
  );

  const handleToggleProcedimento = React.useCallback(
    async (proc) => {
      if (acaoProcedimentoInFlightRef.current) return;
      const procId = String(proc.id || "").trim();
      if (!procId) return;
      const jaExiste = (procedimentosSessao || []).some(
        (p) =>
          !ehLinhaConsultaSemCatalogo(p) &&
          String(
            p.catalogoProcedimentoSaudeId ||
              p.catalogoId ||
              p.nomeProcedimentoCatalogoId ||
              p.id ||
              "",
          ).trim() === procId,
      );
      if (jaExiste) {
        await solicitarRemocaoProcedimento(procId);
        return;
      }

      // Interceptor: se o item está pendente no plano de tratamento ativo, abrir modal de decisão
      const itemNoPlano = itensPlanoPendentes.find(
        (it) =>
          String(it.catalogoProcedimentoSaudeId || it.catalogoId || it.id) ===
          procId,
      );
      if (itemNoPlano) {
        setModalDecisaoPlano({
          open: true,
          catalogo: proc,
          itemPlano: itemNoPlano,
        });
        return;
      }

      acaoProcedimentoInFlightRef.current = true;
      setAcaoProcedimentoBusy(true);
      let validarArgs = null;
      try {
        // Caso não esteja no plano, adiciona como avulso
        const novoItem = criarItemProcedimentoSessao(
          {
            catalogoProcedimentoSaudeId: procId,
            catalogoId: procId,
            nomeProcedimentoCatalogoId: procId,
            nomeProcedimento: proc.nome,
            nome: proc.nome,
            isAvulso: true,
            planejamentoItemId: null,
          },
          (procedimentosSessao || []).length,
          procedimentosSessao || [],
        );
        const isFirstEmpty =
          (procedimentosSessao || []).length === 1 &&
          ehSlotInicialVazio(procedimentosSessao[0]);
        const itemFinal =
          isFirstEmpty && procedimentosSessao[0]?.itemId
            ? {
                ...novoItem,
                itemId: procedimentosSessao[0].itemId,
                nomeSoDeTela: false,
              }
            : { ...novoItem, nomeSoDeTela: false };
        const novaLista = isFirstEmpty
          ? [itemFinal]
          : [...(procedimentosSessao || []), itemFinal];
        if (typeof setProcedimentosSessao === "function") {
          setProcedimentosSessao(novaLista);
        }
        if (typeof setActiveProcedimentoIndex === "function") {
          setActiveProcedimentoIndex(isFirstEmpty ? 0 : novaLista.length - 1);
        }
        const procsReais = novaLista.filter(
          (p) => !ehLinhaConsultaSemCatalogo(p),
        );
        setStep4Errors((prev) => ({
          ...prev,
          nomeProcedimento: false,
          catalogoId: false,
        }));
        if (typeof onValidarTermosCatalogo === "function") {
          const todosIds = procsReais
            .map((p) => p.catalogoProcedimentoSaudeId || p.catalogoId || p.id)
            .filter((id) => id && id !== "undefined" && id !== "null");
          validarArgs = [
            todosIds,
            procsReais.map((p) => p.nomeProcedimento || p.nome).join(" + "),
            {
              abrirModal: false,
              procedimentosSessaoOverride: novaLista,
            },
          ];
        }
      } finally {
        acaoProcedimentoInFlightRef.current = false;
        setAcaoProcedimentoBusy(false);
      }
      if (validarArgs && typeof onValidarTermosCatalogo === "function") {
        await onValidarTermosCatalogo(...validarArgs);
      }
    },
    [
      procedimentosSessao,
      itensPlanoPendentes,
      solicitarRemocaoProcedimento,
      setProcedimentosSessao,
      setActiveProcedimentoIndex,
      setStep4Errors,
      onValidarTermosCatalogo,
      setModalDecisaoPlano,
      ehSlotInicialVazio,
    ],
  );

  const handleRemoverProcedimento = React.useCallback(
    async (procId) => {
      if (acaoProcedimentoInFlightRef.current) return;
      await solicitarRemocaoProcedimento(procId);
    },
    [solicitarRemocaoProcedimento],
  );

  const handleConfirmarDecisaoAvulso = React.useCallback(async () => {
    if (acaoProcedimentoInFlightRef.current || !modalDecisaoPlano.catalogo)
      return;
    acaoProcedimentoInFlightRef.current = true;
    setAcaoProcedimentoBusy(true);
    let validarArgs = null;
    try {
      const proc = modalDecisaoPlano.catalogo;
      const procId = String(proc.id || "").trim();
      const jaExiste = (procedimentosSessao || []).some(
        (p) =>
          !ehLinhaConsultaSemCatalogo(p) &&
          String(
            p.catalogoProcedimentoSaudeId ||
              p.catalogoId ||
              p.nomeProcedimentoCatalogoId ||
              p.id ||
              "",
          ).trim() === procId,
      );
      if (jaExiste) {
        setModalDecisaoPlano({ open: false, catalogo: null, itemPlano: null });
        return;
      }
      const novoItem = criarItemProcedimentoSessao(
        {
          catalogoProcedimentoSaudeId: procId,
          catalogoId: procId,
          nomeProcedimentoCatalogoId: procId,
          nomeProcedimento: proc.nome,
          nome: proc.nome,
          isAvulso: true,
          planejamentoItemId: null,
        },
        (procedimentosSessao || []).length,
        procedimentosSessao || [],
      );
      const isFirstEmpty =
        (procedimentosSessao || []).length === 1 &&
        ehSlotInicialVazio(procedimentosSessao[0]);
      const itemFinal =
        isFirstEmpty && procedimentosSessao[0]?.itemId
          ? {
              ...novoItem,
              itemId: procedimentosSessao[0].itemId,
              nomeSoDeTela: false,
            }
          : { ...novoItem, nomeSoDeTela: false };
      const novaLista = isFirstEmpty
        ? [itemFinal]
        : [...(procedimentosSessao || []), itemFinal];
      if (typeof setProcedimentosSessao === "function") {
        setProcedimentosSessao(novaLista);
      }
      if (typeof setActiveProcedimentoIndex === "function") {
        setActiveProcedimentoIndex(isFirstEmpty ? 0 : novaLista.length - 1);
      }
      const procsReais = novaLista.filter(
        (p) => !ehLinhaConsultaSemCatalogo(p),
      );
      setStep4Errors((prev) => ({
        ...prev,
        nomeProcedimento: false,
        catalogoId: false,
      }));
      if (typeof onValidarTermosCatalogo === "function") {
        const todosIds = procsReais
          .map((p) => p.catalogoProcedimentoSaudeId || p.catalogoId || p.id)
          .filter((id) => id && id !== "undefined" && id !== "null");
        validarArgs = [
          todosIds,
          procsReais.map((p) => p.nomeProcedimento || p.nome).join(" + "),
          {
            abrirModal: false,
            procedimentosSessaoOverride: novaLista,
          },
        ];
      }
      setModalDecisaoPlano({ open: false, catalogo: null, itemPlano: null });
    } finally {
      acaoProcedimentoInFlightRef.current = false;
      setAcaoProcedimentoBusy(false);
    }
    if (validarArgs && typeof onValidarTermosCatalogo === "function") {
      await onValidarTermosCatalogo(...validarArgs);
    }
  }, [
    modalDecisaoPlano,
    procedimentosSessao,
    setProcedimentosSessao,
    setActiveProcedimentoIndex,
    setStep4Errors,
    onValidarTermosCatalogo,
    ehSlotInicialVazio,
  ]);

  const handleMudarCorProcedimento = React.useCallback(
    (procId, novaCor, outroProcId, corAntiga) => {
      if (typeof setProcedimentosSessao !== "function") return;
      const matchProc = (p, targetId) => {
        if (!targetId || !p) return false;
        const t = String(targetId).trim();
        return [
          p.catalogoProcedimentoSaudeId,
          p.catalogoId,
          p.nomeProcedimentoCatalogoId,
          p.id,
          p._uid,
        ]
          .filter(Boolean)
          .some((id) => String(id).trim() === t);
      };
      setProcedimentosSessao((prev) => {
        if (!Array.isArray(prev)) return prev;
        return prev.map((p) => {
          if (matchProc(p, procId)) {
            return { ...p, corHex: novaCor };
          }
          if (outroProcId && matchProc(p, outroProcId)) {
            return { ...p, corHex: corAntiga };
          }
          return p;
        });
      });
    },
    [setProcedimentosSessao],
  );

  const handleConfirmarDecisaoPlano = React.useCallback(async () => {
    if (acaoProcedimentoInFlightRef.current || !modalDecisaoPlano.itemPlano)
      return;
    const item = modalDecisaoPlano.itemPlano;
    setModalDecisaoPlano({ open: false, catalogo: null, itemPlano: null });
    await handleAdicionarItemDoPlano(item);
  }, [modalDecisaoPlano, handleAdicionarItemDoPlano, setModalDecisaoPlano]);

  /** Legenda por foto; chave = `ph.url` (estável ao remover; índice não é). */
  const [legendas, setLegendas] = React.useState({});
  const [fotoCategoria, setFotoCategoria] = React.useState(
    GALERIA_CATEGORIA.ANTES,
  );
  /** Lightbox para fotos da avaliação (referência). */
  const [referenceLightboxData, setReferenceLightboxData] =
    React.useState(null);

  const [laneMenuOpen, setLaneMenuOpen] = React.useState(false);
  const intendedCategoryRef = React.useRef(null);

  React.useEffect(() => {
    setFotoCategoria(GALERIA_CATEGORIA.ANTES);
    intendedCategoryRef.current = null;
    setLaneMenuOpen(false);
  }, [itemId, _activeProcedimentoIndex]);

  React.useEffect(() => {
    if (execucaoBloqueadaPorTermos || termosValidando) {
      setLaneMenuOpen(false);
    }
  }, [execucaoBloqueadaPorTermos, termosValidando]);

  React.useEffect(() => {
    onProcedureFotoCategoriaSync(fotoCategoria);
  }, [fotoCategoria, onProcedureFotoCategoriaSync]);

  const handleActionSheetOption = (option) => {
    if (execucaoBloqueadaPorTermos || termosValidando) return;
    const cat = intendedCategoryRef.current;
    if (!cat) return;

    setFotoCategoria(cat);
    onProcedureFotoCategoriaSync(cat);

    if (option === "camera") {
      onClearMapaCaptureIntent?.();
      onProcedureOpenCamera?.();
    } else if (option === "upload") {
      uploadInputRef.current?.click();
    }

    setLaneMenuOpen(false);
  };

  React.useEffect(() => {
    if (!laneMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setLaneMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [laneMenuOpen]);

  React.useEffect(() => {
    // F5: mesma chave do PhotoCarouselLane (calculada por faixa de categoria, com o índice original).
    const todas = procedureCapturedPhotos || [];
    const faixas = { antes: [], pos_imediato: [], mapa: [], produto_etiqueta: [] };
    todas.forEach((photo, originalIndex) => {
      const faixa = classificarFaixaStep4(photo.meta?.categoria);
      faixas[faixa].push({ photo, originalIndex });
    });
    const urls = new Set();
    Object.values(faixas).forEach((faixa) => {
      const lista = faixa.map((it) => it.photo);
      faixa.forEach(({ photo, originalIndex }) => {
        const k = chaveFotoLegenda(photo, lista, originalIndex);
        if (k) urls.add(k);
      });
    });
    setLegendas((prev) => {
      const next = { ...prev };
      let changed = false;
      Object.keys(next).forEach((u) => {
        if (!urls.has(u)) {
          delete next[u];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [procedureCapturedPhotos]);

  const photos = procedureCapturedPhotos || [];

  const groupedPhotos = React.useMemo(() => {
    const groups = { antes: [], pos_imediato: [], mapa: [], produto_etiqueta: [] };
    photos.forEach((photo, originalIndex) => {
      const faixa = classificarFaixaStep4(photo.meta?.categoria);
      groups[faixa].push({ photo, originalIndex });
    });
    return groups;
  }, [photos]);

  const handleImageUpload = (event) => {
    if (execucaoBloqueadaPorTermos || termosValidando) {
      event.target.value = "";
      return;
    }
    const files = Array.from(event.target.files || []).filter((f) =>
      String(f.type || "").startsWith("image/"),
    );
    event.target.value = "";
    if (!files.length) return;
    const cat = intendedCategoryRef.current || fotoCategoria;
    onProcedureUploadFiles?.(files, cat);
  };

  const handleLaneUploadClick = (files, category, isFocusOnly = false) => {
    if (execucaoBloqueadaPorTermos || termosValidando) return;
    setFotoCategoria(category);
    onProcedureFotoCategoriaSync(category);
    intendedCategoryRef.current = category;
    if (!isFocusOnly) {
      setLaneMenuOpen(true);
    }
  };

  const handleAdicionarProcedimentoDoMapa = React.useCallback(
    (proc) => {
      if (!proc) return;
      const catId = String(
        proc.catalogoProcedimentoSaudeId || proc.catalogoId || proc.id || "",
      ).trim();
      const nome = String(proc.nome || proc.nomeProcedimento || "").trim();
      if (!catId && !nome) return;
      const jaExiste = (procedimentosSessao || []).some(
        (p) =>
          !ehLinhaConsultaSemCatalogo(p) &&
          String(
            p.catalogoProcedimentoSaudeId ||
              p.catalogoId ||
              p.nomeProcedimentoCatalogoId ||
              p.id ||
              "",
          ).trim() === catId,
      );
      if (jaExiste) return;
      handleToggleProcedimento({
        id: catId,
        nome: nome,
        unidadeMedida: proc.unidadeMedida,
      });
    },
    [procedimentosSessao, handleToggleProcedimento],
  );

  return (
    <div className="min-w-0">
      <div className="mb-6 flex items-center gap-4">
        <div className="rounded-2xl border border-app-border bg-[#e6f7f5] p-3 text-[#00a88e]">
          <Stethoscope className="h-7 w-7" strokeWidth={2.5} />
        </div>
        <div>
          <h3 className="text-[20px] font-bold text-[#0f172a]">Procedimento</h3>
          <p className="text-[14px] font-medium text-[#64748b]">
            Registro do que foi realizado e imagens
          </p>
        </div>
      </div>
      {execucaoBloqueadaPorTermos ? (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-[13px] font-semibold text-amber-900">
            Procedimento bloqueado até a assinatura de:{" "}
            {titulosTermosFaltantes.length > 0
              ? titulosTermosFaltantes.join(", ")
              : "termos obrigatórios"}
          </p>
          {typeof onIrParaTermosGate === "function" ? (
            <button
              type="button"
              onClick={onIrParaTermosGate}
              className="mt-2 text-[13px] font-bold text-[#00a88e] hover:underline"
            >
              Ir para Termos
            </button>
          ) : null}
        </div>
      ) : null}

      {!execucaoBloqueadaPorTermos && consentimentosAguardando.length > 0 ? (
        <div className="mb-6 space-y-1 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          {consentimentosAguardando.map((c) => (
            <p
              key={c.termoId}
              className="text-[13px] font-semibold text-emerald-900"
            >
              Termo já assinado — {c.titulo}
              {c.assinadoEm
                ? ` — em ${formatTimestamp(c.assinadoEm, fuso)}`
                : ""}
            </p>
          ))}
        </div>
      ) : null}

      {/* ── 1. PROCEDIMENTOS & DESCRIÇÃO (VEM PRIMEIRO) ── */}
      <div
        className={`mb-6 space-y-4 rounded-2xl border bg-white p-4 sm:p-6 ${
          step4Errors.nomeProcedimento || step4Errors.catalogoId
            ? "border-red-300"
            : "border-[#00a88e]/25"
        }`}
      >
        <div className="space-y-3">
          {itensPlanoPendentes.length > 0 && (
            <div className="rounded-xl border border-teal-200/90 bg-teal-50/50 p-3.5 transition-all">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <span className="text-[12px] font-bold text-teal-950">
                    Procedimentos do Plano de Tratamento Ativo
                  </span>
                  <span className="rounded-full bg-teal-100/90 px-2 py-0.2 text-[10px] font-bold text-teal-800">
                    {itensPlanoPendentes.length}{" "}
                    {itensPlanoPendentes.length === 1
                      ? "pendente"
                      : "pendentes"}
                  </span>
                </div>
                <span className="text-[11px] text-teal-700 hidden sm:inline">
                  Aproveita o termo assinado do plano
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {itensPlanoPendentes.map((item, idx) => (
                  <button
                    key={
                      item.planejamentoItemId ||
                      item.id ||
                      `${item.catalogoId || "plano"}_${idx}`
                    }
                    type="button"
                    disabled={acaoProcedimentoBusy}
                    onClick={() => handleAdicionarItemDoPlano(item)}
                    className="group inline-flex items-center gap-2 rounded-xl border border-teal-300/80 bg-white px-3 py-1.5 text-[12px] font-semibold text-teal-900 shadow-2xs hover:border-teal-500 hover:bg-teal-50 hover:text-teal-950 transition-all cursor-pointer"
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-100 text-teal-700 group-hover:bg-teal-200 font-bold text-[11px]">
                      +
                    </span>
                    <span>{item.nome}</span>
                    <span className="text-[10px] font-medium text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200/60">
                      Realizar pelo Plano
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[13px] font-bold text-[#00a88e]">
              Nome do procedimento <span className="text-red-500">*</span>
            </label>
            <ProcedimentoSearchInput
              selectionMode="multi"
              selectedVariant="chips"
              showDuracao={false}
              procedimentoOptions={procedimentoSearchOptions}
              procedimentosSelecionados={procedimentosSelecionados}
              onSelect={handleToggleProcedimento}
              onToggle={handleToggleProcedimento}
              onRemover={handleRemoverProcedimento}
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-[13px] font-bold text-[#00a88e]">
            Descrição detalhada do que foi realizado
          </label>
          <div className="relative">
            {obsaveStatus === "saving" && (
              <div className="absolute right-2 top-1 z-10 flex items-center gap-1 text-[#94a3b8]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#94a3b8]" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">
                  Salvando...
                </span>
              </div>
            )}
            {obsaveStatus === "saved" && (
              <div className="absolute right-2 top-1 z-10 flex items-center gap-1 text-[#00a88e]">
                <span className="text-[11px]">☁️</span>
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  Salvo
                </span>
              </div>
            )}
            <textarea
              value={observacoesExecucao}
              data-campo-consulta={CHAVE_OBSERVACAO_EXECUCAO}
              onChange={(e) => setObservacoesExecucao(e.target.value)}
              onBlur={async () => {
                if (typeof onObservacaoExecucaoBlur === "function") {
                  onObservacaoExecucaoBlur();
                  return;
                }
                if (
                  !observacoesExecucao?.trim() ||
                  typeof onAutoSaveProcedimento !== "function"
                )
                  return;
                setObsaveStatus("saving");
                await onAutoSaveProcedimento(observacoesExecucao);
                setObsaveStatus("saved");
                setTimeout(() => setObsaveStatus(""), 2500);
              }}
              placeholder="Ex: Aplicação de 20U de toxina botulínica na glabela, 10U nas linhas frontais. Produto: Dysport lote #XXXX. Paciente tolerou bem..."
              rows={2}
              className="w-full resize-none rounded-xl border-[2px] border-[#e2e8f0] px-3.5 py-2 text-[14px] outline-none focus:border-[#00a88e] sm:text-[13px]"
            />
          </div>
        </div>
      </div>
      {/* ── 2. TERMOS DE CONSENTIMENTO DA SESSÃO (LOGO ABAIXO) ── */}
      {procedimentosSelecionados.length > 0 ? (
        <div className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#00a88e]" />
              <h4 className="text-[13px] font-bold text-slate-800">
                Termos de Consentimento da Sessão
              </h4>
            </div>
            <div className="flex items-center gap-2">
              {resolucao === null ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  <Loader2 className="h-3 w-3 animate-spin text-[#00a88e]" />
                  Verificando termos...
                </span>
              ) : (
                <>
                  {execucaoBloqueadaPorTermos && itensFaltantes.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                      <X className="h-3 w-3 text-rose-500" />
                      {itensFaltantes.length}{" "}
                      {itensFaltantes.length > 1 ? "pendentes" : "pendente"}
                    </span>
                  ) : null}
                  {consentimentosAguardando.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <Check className="h-3 w-3 text-emerald-600" />
                      {consentimentosAguardando.length}{" "}
                      {consentimentosAguardando.length > 1
                        ? "assinados"
                        : "assinado"}
                    </span>
                  ) : null}
                  {itensSemTermoExigido.length > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      <Info className="h-3 w-3 text-blue-500" />
                      {itensSemTermoExigido.length}{" "}
                      {itensSemTermoExigido.length > 1
                        ? "dispensados"
                        : "dispensado"}
                    </span>
                  ) : null}
                  {!execucaoBloqueadaPorTermos &&
                  itensFaltantes.length === 0 &&
                  consentimentosAguardando.length === 0 &&
                  itensSemTermoExigido.length === 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <Check className="h-3 w-3 text-emerald-600" />
                      Em conformidade
                    </span>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100 pt-1">
            {resolucao === null ? (
              <div className="py-3 text-[12px] text-slate-500 flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-[#00a88e]" />
                <span>
                  Consultando conformidade dos termos de consentimento para os
                  procedimentos selecionados...
                </span>
              </div>
            ) : null}

            {execucaoBloqueadaPorTermos && itensFaltantes.length > 0
              ? itensFaltantes.map((item) => (
                  <div
                    key={item.termoId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                        <X className="h-3.5 w-3.5 stroke-[2.5]" />
                      </div>
                      <div className="min-w-0 text-[13px]">
                        <span className="font-semibold text-slate-900">
                          {item.procedimentos.length > 0
                            ? item.procedimentos.join(", ")
                            : "Procedimento"}
                          :
                        </span>{" "}
                        <span className="text-slate-600">{item.titulo}</span>
                      </div>
                    </div>
                    {typeof onIrParaTermosGate === "function" ? (
                      <button
                        type="button"
                        onClick={() => onIrParaTermosGate(item.termoId)}
                        className="ml-auto shrink-0 text-[12px] font-bold text-[#00a88e] hover:text-[#008f79] hover:underline cursor-pointer"
                      >
                        Assinar agora →
                      </button>
                    ) : null}
                  </div>
                ))
              : null}

            {consentimentosAguardando.map((c) => (
              <div
                key={c.termoId}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  </div>
                  <div className="min-w-0 text-[13px]">
                    <span className="font-semibold text-slate-900">
                      {c.procedimentos && c.procedimentos.length > 0
                        ? c.procedimentos.join(", ")
                        : "Procedimento"}
                      :
                    </span>{" "}
                    <span className="text-slate-600">{c.titulo}</span>
                  </div>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2 text-[11px] text-slate-400">
                  {c.assinadoEm ? (
                    <span>em {formatTimestamp(c.assinadoEm, fuso)}</span>
                  ) : null}
                  <span className="rounded-full border border-emerald-200/60 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    Assinado
                  </span>
                </div>
              </div>
            ))}

            {itensSemTermoExigido.map((item, idx) => (
              <div
                key={
                  item.itemId ||
                  item._uid ||
                  `${item.catalogoId || item.id || "sem_termo"}_${idx}`
                }
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                    <Info className="h-3.5 w-3.5 stroke-[2.5]" />
                  </div>
                  <div className="min-w-0 text-[13px]">
                    <span className="font-semibold text-slate-900">
                      {item.nome || "Procedimento"}:
                    </span>{" "}
                    <span className="text-slate-600">
                      Não requer termo de consentimento
                    </span>
                  </div>
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-2 text-[11px]">
                  <span className="rounded-full border border-blue-200/60 bg-blue-50 px-2 py-0.5 font-medium text-blue-700">
                    Dispensado
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {fotosAvaliacao.length > 0 && (
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[#64748b]" strokeWidth={2} />
              <span className="text-[12px] font-semibold uppercase tracking-wide text-[#64748b]">
                Avaliação — apenas referência
              </span>
            </div>
            <span className="text-[11px] text-slate-400 font-medium">
              Clique para ampliar e ver planejamento
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {fotosAvaliacao.slice(0, 3).map((foto, idx) => {
              const temPontos =
                Array.isArray(foto?.pontos) && foto.pontos.length > 0;
              const mapaOverlay =
                foto?.mapaOverlay ||
                (temPontos
                  ? {
                      pontos: foto.pontos,
                      procedimentos:
                        foto.procedimentosMapeados || foto.procedimentos || [],
                    }
                  : null);
              const totalPontos =
                foto?.pontos?.length || foto?.mapaOverlay?.pontos?.length || 0;

              return (
                <button
                  key={foto.id || foto.fotoId || foto.url || idx}
                  type="button"
                  onClick={() =>
                    setReferenceLightboxData({ foto, fotos: fotosAvaliacao })
                  }
                  title="Ampliar avaliação (com zoom e marcações)"
                  className="group relative aspect-square w-full cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0 text-left outline-none transition-all hover:border-[#00a88e] hover:shadow-xs focus-visible:ring-2 focus-visible:ring-[#00a88e]"
                >
                  {mapaOverlay ? (
                    <GaleriaMapaThumb
                      url={foto.cleanUrl || foto.url}
                      mapaOverlay={mapaOverlay}
                      pacienteId={_pacienteIdForProcedures}
                      fotoId={foto.fotoId || foto.id || foto.serverId}
                      alt={`Avaliação Ref.${idx + 1}`}
                      density="preview"
                      className="h-full w-full"
                    />
                  ) : (
                    <GaleriaArquivoImage
                      url={foto.cleanUrl || foto.url}
                      pacienteId={_pacienteIdForProcedures}
                      fotoId={foto.fotoId || foto.id || foto.serverId}
                      alt={`Avaliação Ref.${idx + 1}`}
                      className="h-full w-full"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-black/5 transition-colors group-hover:bg-black/0" />
                  <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs backdrop-blur-xs">
                    Ref.{idx + 1}
                  </span>
                  {totalPontos > 0 && (
                    <span className="pointer-events-none absolute top-1.5 left-1.5 rounded-md bg-emerald-600/90 px-1.5 py-0.5 text-[9px] font-semibold text-white shadow-xs">
                      {totalPontos} pt{totalPontos === 1 ? "" : "s"}
                    </span>
                  )}
                  <span className="pointer-events-none absolute right-1.5 top-1.5 rounded-md bg-black/50 px-1.5 py-0.5 text-[8px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 sm:text-[9px]">
                    Ver Mapa
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#e2e8f0] pb-2">
        <h4 className="text-[15px] font-bold text-[#0f172a]">Fotos e Mapa</h4>
        <div className="flex flex-col items-end gap-1">
          {(() => {
            const contadorFotos = formatarContadorFotosConsulta(photos.length, procedurePhotoMax);
            return (
              <span
                className={
                  contadorFotos.pertoDoLimite
                    ? "text-[12px] font-bold text-amber-600"
                    : "text-[12px] font-semibold text-[#64748b]"
                }
              >
                {contadorFotos.texto}
              </span>
            );
          })()}
          <span className="text-[10px] text-[#94a3b8] italic">
            Câmera flutuante adicionará em:{" "}
            <strong className="font-semibold text-[#0f172a]">
              {GALERIA_CATEGORIA_LABELS[fotoCategoria] ||
                GALERIA_CATEGORIA_LABELS.antes}
            </strong>
          </span>
        </div>
      </div>
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleImageUpload}
      />
      <PhotoCarouselLane
        title={GALERIA_CATEGORIA_LABELS.antes}
        category={GALERIA_CATEGORIA.ANTES}
        items={groupedPhotos.antes}
        legendas={legendas}
        setLegendas={setLegendas}
        onUpload={handleLaneUploadClick}
        onRemove={onProcedureRemovePhoto}
        onAnnotate={
          execucaoBloqueadaPorTermos || termosValidando || acaoProcedimentoBusy
            ? undefined
            : onProcedureAnnotatePhoto
        }
        urlArquivoReserva={urlArquivoReserva}
        showUpload={!execucaoBloqueadaPorTermos && !termosValidando}
        emptyHint={`Nenhuma foto '${GALERIA_CATEGORIA_LABELS.antes}' adicionada.`}
      />

      {groupedPhotos.mapa.length > 0 && (
        <PhotoCarouselLane
          title="Mapa de Aplicação (Legado)"
          category={GALERIA_CATEGORIA.MAPA}
          items={groupedPhotos.mapa}
          legendas={legendas}
          setLegendas={setLegendas}
          onRemove={onProcedureRemovePhoto}
          onAnnotate={
            execucaoBloqueadaPorTermos ||
            termosValidando ||
            acaoProcedimentoBusy
              ? undefined
              : onProcedureAnnotatePhoto
          }
          urlArquivoReserva={urlArquivoReserva}
          showUpload={false}
          emptyHint="Sem fotos mapa (Legado)"
        />
      )}

      {mapaState ? (
        <div className="mt-6">
          <MapaAplicacaoPanel
            mapaState={mapaState}
            pacienteId={_pacienteIdForProcedures}
            roleUserId={roleUserId}
            procedimentoFeitoId={procedimentoFeitoId}
            catalogoId={catalogoId}
            nomeProcedimento={nomeProcedimento}
            procedimentosSessao={procedimentosSessaoMapa}
            onMudarCorProcedimento={handleMudarCorProcedimento}
            onAdicionarProcedimento={handleAdicionarProcedimentoDoMapa}
            onRemoverProcedimento={handleRemoverProcedimento}
            planejamentoItemId={planejamentoItemId}
            planejamentoId={planejamentoId}
            procedimentosComPontos={procedimentosComPontos}
            sidebarInsetPx={sidebarInsetPx}
            pendingCapture={pendingMapaCapture}
            onCaptureConsumed={onMapaCaptureConsumed}
            onPrepareCapture={onPrepareMapaCapture}
            onOpenCamera={
              execucaoBloqueadaPorTermos || termosValidando
                ? undefined
                : onProcedureOpenCamera
            }
            onEnsureProcedimento={onEnsureProcedimento}
            execucaoBloqueadaPorTermos={execucaoBloqueadaPorTermos}
            termosValidando={termosValidando}
            titulosTermosFaltantes={titulosTermosFaltantes}
            resolucao={resolucao}
            onIrParaTermosGate={onIrParaTermosGate}
            disabled={
              procedimentosSelecionados.length === 0 ||
              execucaoBloqueadaPorTermos
            }
            disabledHint={
              execucaoBloqueadaPorTermos
                ? "Assine os termos obrigatórios para habilitar o mapa de aplicação."
                : "Selecione um procedimento do catálogo para habilitar o mapa de aplicação."
            }
          />
        </div>
      ) : null}

      <div className="mt-6">
        <PhotoCarouselLane
          title={GALERIA_CATEGORIA_LABELS.pos_imediato}
          category={GALERIA_CATEGORIA.POS_IMEDIATO}
          items={groupedPhotos.pos_imediato}
          legendas={legendas}
          setLegendas={setLegendas}
          onUpload={handleLaneUploadClick}
          onRemove={onProcedureRemovePhoto}
          onAnnotate={
            execucaoBloqueadaPorTermos || termosValidando || acaoProcedimentoBusy
              ? undefined
              : onProcedureAnnotatePhoto
          }
          urlArquivoReserva={urlArquivoReserva}
          showUpload={!execucaoBloqueadaPorTermos && !termosValidando}
          emptyHint={`Nenhuma foto '${GALERIA_CATEGORIA_LABELS.pos_imediato}' adicionada.`}
        />

        <PhotoCarouselLane
          title={GALERIA_CATEGORIA_LABELS.produto_etiqueta}
          category={GALERIA_CATEGORIA.PRODUTO_ETIQUETA}
          items={groupedPhotos.produto_etiqueta}
          legendas={legendas}
          setLegendas={setLegendas}
          onUpload={handleLaneUploadClick}
          onRemove={onProcedureRemovePhoto}
          onAnnotate={
            execucaoBloqueadaPorTermos || termosValidando || acaoProcedimentoBusy
              ? undefined
              : onProcedureAnnotatePhoto
          }
          urlArquivoReserva={urlArquivoReserva}
          showUpload={!execucaoBloqueadaPorTermos && !termosValidando}
          emptyHint={`Nenhuma foto '${GALERIA_CATEGORIA_LABELS.produto_etiqueta}' adicionada.`}
        />
      </div>

      {referenceLightboxData && (
        <PlanoFotoLightbox
          foto={referenceLightboxData.foto}
          fotos={referenceLightboxData.fotos}
          pacienteId={_pacienteIdForProcedures}
          onClose={() => setReferenceLightboxData(null)}
        />
      )}

      {laneMenuOpen && (
        <div
          className="fixed inset-0 z-[500] flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => setLaneMenuOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-2xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="mb-4 px-2 text-center text-[14px] font-bold text-[#0f172a]">
              Adicionar foto em:{" "}
              {GALERIA_CATEGORIA_LABELS[fotoCategoria] ||
                GALERIA_CATEGORIA_LABELS.antes}
            </h3>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleActionSheetOption("camera")}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#00a88e] px-4 py-3.5 text-[14px] font-semibold text-white active:bg-[#00967f] sm:hover:bg-[#00967f]"
              >
                <Camera className="h-5 w-5" /> Tirar Foto (Câmera)
              </button>
              <button
                type="button"
                onClick={() => handleActionSheetOption("upload")}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#f1f5f9] px-4 py-3.5 text-[14px] font-semibold text-[#334155] active:bg-[#e2e8f0] sm:hover:bg-[#e2e8f0]"
              >
                <ImageIcon className="h-5 w-5" /> Escolher da galeria
              </button>
              <button
                type="button"
                onClick={() => setLaneMenuOpen(false)}
                className="mt-2 flex items-center justify-center rounded-xl bg-transparent px-4 py-3 text-[14px] font-semibold text-[#64748b] active:bg-[#f1f5f9] sm:hover:bg-[#f1f5f9]"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Interceptor de Decisão: Plano vs Avulso */}
      {modalDecisaoPlano.open && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-decisao-plano-title"
              className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
            >
              <div className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                <button
                  type="button"
                  disabled={acaoProcedimentoBusy}
                  onClick={() =>
                    setModalDecisaoPlano({
                      open: false,
                      catalogo: null,
                      itemPlano: null,
                    })
                  }
                  className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-3 mb-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3
                      id="modal-decisao-plano-title"
                      className="text-[16px] font-bold text-slate-900 leading-snug"
                    >
                      Procedimento Encontrado no Plano
                    </h3>
                    <p className="text-[12px] font-medium text-slate-500">
                      {modalDecisaoPlano.catalogo?.nome || "Procedimento"}
                    </p>
                  </div>
                </div>

                <p className="text-[13px] text-slate-600 mb-4 leading-relaxed">
                  O paciente já possui este procedimento no plano de tratamento
                  ativo. Como deseja registrar este atendimento?
                </p>

                <div className="space-y-3">
                  {/* Opção 1: Realizar pelo Plano */}
                  <button
                    type="button"
                    disabled={acaoProcedimentoBusy}
                    onClick={handleConfirmarDecisaoPlano}
                    className="w-full text-left rounded-xl border-2 border-teal-500 bg-teal-50/40 p-3.5 hover:bg-teal-50/80 transition-all cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                        <span className="text-[13px] font-bold text-teal-950">
                          Realizar pelo Plano de Tratamento
                        </span>
                      </div>
                      <span className="rounded bg-teal-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white tracking-wider">
                        Recomendado
                      </span>
                    </div>
                    <ul className="text-[11px] text-teal-800 space-y-0.5 pl-6 list-disc">
                      <li>
                        Aproveita o Termo de Consentimento já assinado no plano
                      </li>
                      <li>
                        Dá baixa de 1 sessão no saldo do plano ao finalizar
                      </li>
                      <li>Sincroniza o atendimento clínico automaticamente</li>
                    </ul>
                  </button>

                  {/* Opção 2: Realizar como Avulso */}
                  <button
                    type="button"
                    disabled={acaoProcedimentoBusy}
                    onClick={handleConfirmarDecisaoAvulso}
                    className="w-full text-left rounded-xl border border-slate-200 bg-white p-3.5 hover:border-slate-300 hover:bg-slate-50 transition-all cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-slate-300 disabled:opacity-60"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[10px] font-bold text-slate-500">
                        !
                      </span>
                      <span className="text-[13px] font-bold text-slate-800">
                        Realizar como Procedimento Avulso (Fora do Plano)
                      </span>
                    </div>
                    <ul className="text-[11px] text-slate-500 space-y-0.5 pl-6 list-disc">
                      <li>Não desconta do saldo de sessões do plano</li>
                      <li>
                        Exige nova assinatura de Termo de Consentimento avulso
                      </li>
                    </ul>
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      <ConfirmarExclusaoProcedimentoModal
        open={Boolean(confirmRemoverProc)}
        procedimentoNome={
          confirmRemoverProc?.proc?.nomeProcedimento ||
          confirmRemoverProc?.proc?.procedimentoNome ||
          confirmRemoverProc?.proc?.nome ||
          "Procedimento"
        }
        pontosCount={confirmRemoverProc?.stats?.pontosCount || 0}
        doseTotal={confirmRemoverProc?.stats?.doseTotal || 0}
        unidadeMedida={confirmRemoverProc?.proc?.unidadeMedida || ""}
        vistasAfetadas={confirmRemoverProc?.stats?.vistasAfetadas || []}
        busy={acaoProcedimentoBusy}
        onCancel={() => setConfirmRemoverProc(null)}
        onConfirm={async () => {
          const alvoId = confirmRemoverProc?.procId;
          setConfirmRemoverProc(null);
          if (alvoId) {
            await executarRemocaoProcedimentoConfirmada(alvoId);
          }
        }}
      />
    </div>
  );
}
