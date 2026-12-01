import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  FileText,
  Loader2,
  MapPin,
  PenLine,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { useToast } from "../../contexts/useToast.js";
import { SignatureFullscreenModal } from "../journey/Step4LGPD.jsx";
import { AgendaAvatarInitials } from "../agenda/AgendaAvatarInitials.jsx";
import { formatBrNationalParentheses } from "../../utils/phoneUtils";
import { ConfigFormSectionsSkeleton } from "../shared/ConfigPanelSkeletons";
import { hojeDaClinica } from "../../utils/datasClinica.js";
import { useFusoClinica } from "../hooks/useFusoClinica.js";
import { EnderecoFields } from "../common/EnderecoFields.jsx";
import { EstadoCivilSelect } from "../patients/EstadoCivilSelect.jsx";
import { perfilApi, getApiErrorToastMessage } from "../../services/api";
import { perfilFotoDisplaySrc as resolveFotoSrc } from "../layout/identityDisplay";
import { onlyDigitsCep } from "../../utils/cepUtils.js";
import { formatCargoLabel } from "./gestaoUsuariosUtils.js";
import {
  calculateAgeFromISODate,
  formatBirthDigitsBR,
  isCpfIncomplete,
  isCpfValidCheckDigits,
  maskCPF,
  sanitizeBirthDateDigits as soDigitosNascimento,
  validateBirthDateDigits8 as validarNascimento8,
} from "../utils/formatters.js";

const STATUS_OPTIONS = [
  { value: "online", label: "Online", color: "#22c55e" },
  { value: "atendendo", label: "Atendendo", color: "#3b82f6" },
  { value: "aguardando", label: "Aguardando", color: "#f59e0b" },
  { value: "offline", label: "Offline", color: "#94a3b8" },
];

const VALID_STATUS = new Set(STATUS_OPTIONS.map((o) => o.value));

const CAMPOS_ENDERECO = [
  "cep",
  "logradouro",
  "numero",
  "complemento",
  "bairro",
  "cidade",
  "uf",
];

const MSG_CPF = "CPF inválido ou já utilizado por outro usuário.";
const MSG_CPF_REPETIDO = "Já existe um usuário cadastrado com este CPF.";

function pick(obj, ...keys) {
  for (const k of keys) {
    if (
      obj != null &&
      typeof obj === "object" &&
      k in obj &&
      obj[k] != null &&
      obj[k] !== ""
    ) {
      return obj[k];
    }
  }
  return undefined;
}

function mapPerfilFromDto(data) {
  if (!data || typeof data !== "object") return null;
  const rawStatus = pick(data, "statusPresenca", "status_presenca");
  const txt = (...keys) => String(pick(data, ...keys) ?? "").trim();
  const statusPresenca = VALID_STATUS.has(rawStatus) ? rawStatus : "offline";
  return {
    fotoUrl: pick(data, "fotoUrl", "foto_url"),
    apelido: String(pick(data, "apelido") ?? "").trim(),
    telefone: String(pick(data, "telefone") ?? "").trim(),
    nomeCompleto: txt("nomeCompleto", "usuarioNome"),
    cpf: txt("cpf"),
    dataNascimento: txt("dataNascimento", "data_nascimento").slice(0, 10),
    estadoCivilId: txt("estadoCivilId", "estado_civil_id"),
    cargoNome: txt("cargoNome", "roleName"),
    perfilAcessoNome: txt("perfilAcessoNome"),
    cep: txt("cep"),
    logradouro: txt("logradouro"),
    numero: txt("numero"),
    complemento: txt("complemento"),
    bairro: txt("bairro"),
    cidade: txt("cidade"),
    uf: txt("uf"),
    statusPresenca,
  };
}

/** "AAAA-MM-DD" para "DD/MM/AAAA"; vazio se o texto não tem esse formato. */
function isoToDisplayDate(iso) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!partes) return "";
  const [, ano, mes, dia] = partes;
  return `${dia}/${mes}/${ano}`;
}

const CLASSE_ROTULO = "text-[13px] font-bold";
const CLASSE_ERRO = "text-[12px] font-semibold text-red-600";

function MensagemCampo({ children }) {
  return (
    <p className={CLASSE_ERRO} role="alert">
      {children}
    </p>
  );
}

function CabecalhoCard({ icone, fundo, titulo, corTitulo, children }) {
  return (
    <div className="mb-6 flex items-center gap-3">
      <div className={`rounded-xl p-2.5 ${fundo}`}>{icone}</div>
      <div>
        <h4 className={`text-[18px] font-bold ${corTitulo}`}>{titulo}</h4>
        {children}
      </div>
    </div>
  );
}

/**
 * @param {{
 *   onPerfilAtualizado?: (data: { nomeCompleto: string, apelido?: string, fotoUrl: string }) => void,
 * }} props
 */
export function PerfilProfissionalPanel(props) {
  const { readOnly = false, modal = false, isSelf = true } = props;
  const { colaborador = null, canManageUsers = false } = props;
  const { onAlterarAcesso = null, onCancel } = props;
  const { onPerfilAtualizado, onMediaAtualizada } = props;
  const { onBusyChange, onSignatureOpenChange } = props;
  const toast = useToast();
  const { fuso } = useFusoClinica();
  const fileInputRef = useRef(null);
  const formId = useId();
  const sigCanvasRef = useRef(null);
  const sigHasStrokeRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingAssinatura, setSavingAssinatura] = useState(false);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [signatureError, setSignatureError] = useState(null);
  const [errors, setErrors] = useState({});

  const [nomeCompleto, setNomeCompleto] = useState("");
  const [apelido, setApelido] = useState("");
  const [telefone, setTelefone] = useState("");
  const [statusPresenca, setStatusPresenca] = useState("offline");
  const [cpf, setCpf] = useState("");
  const [cpfSavedOnServer, setCpfSavedOnServer] = useState(false);
  const [cpfUnlocked, setCpfUnlocked] = useState(false);
  const [dataNascimento, setDataNascimento] = useState("");
  const [dataNascimentoIso, setDataNascimentoIso] = useState("");
  const [estadoCivilId, setEstadoCivilId] = useState("");
  const [cep, setCep] = useState("");
  const [logradouro, setLogradouro] = useState("");
  const [numero, setNumero] = useState("");
  const [complemento, setComplemento] = useState("");
  const [bairro, setBairro] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [cargoNome, setCargoNome] = useState("");
  const [perfilAcessoNome, setPerfilAcessoNome] = useState("");

  /** URL persistida no servidor (vai no PUT quando o preview local é um blob). */
  const [fotoUrlServidor, setFotoUrlServidor] = useState("");
  /** O que a tela mostra: URL do servidor ou blob do arquivo escolhido. */
  const [fotoUrlPreview, setFotoUrlPreview] = useState("");
  const [assinaturaPadraoPreview, setAssinaturaPadraoPreview] = useState("");
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [mobilePortrait, setMobilePortrait] = useState(false);

  const busy = saving || savingAssinatura || uploadingFoto;
  const desabilitado = readOnly || busy;

  const limparErro = (campo) =>
    setErrors((antes) => {
      const depois = { ...antes };
      delete depois[campo];
      return depois;
    });

  const classeCampo = (campo) =>
    errors[campo]
      ? "w-full px-4 py-3 bg-red-50 border border-red-400 rounded-xl text-[14px] text-[#0f172a] font-medium outline-none transition"
      : "w-full px-4 py-3 bg-[#f8fbfb] border rounded-xl text-[14px] text-[#0f172a] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/20 transition-all border-[#00a88e]/25 focus:border-[#00a88e]";

  // As funções do pai são lidas pela versão mais recente, sem reiniciar efeitos.
  const viva = useRef({ colaborador, onBusyChange, onSignatureOpenChange });
  useEffect(() => {
    viva.current = { colaborador, onBusyChange, onSignatureOpenChange };
  });
  useEffect(() => {
    viva.current.onBusyChange?.(busy);
  }, [busy]);
  useEffect(() => {
    viva.current.onSignatureOpenChange?.(signatureModalOpen);
  }, [signatureModalOpen]);

  // Uma carga por vez por pessoa (o StrictMode roda o efeito de montagem duas vezes).
  const carregandoPerfilRef = useRef(null);
  const carregandoAssinaturaRef = useRef(false);
  const chave = isSelf
    ? "proprio"
    : `colaborador:${colaborador?.id ?? colaborador?.usuarioId ?? ""}`;

  const applyPerfilData = useCallback((m) => {
    const srv = m.fotoUrl ? String(m.fotoUrl) : "";
    const digitosFone = m.telefone.replace(/\D/g, "");
    setNomeCompleto(m.nomeCompleto);
    setApelido(m.apelido);
    setTelefone(digitosFone ? formatBrNationalParentheses(digitosFone) : "");
    setStatusPresenca(m.statusPresenca);
    setFotoUrlServidor(srv);
    setFotoUrlPreview(srv ? resolveFotoSrc(srv) : "");
    setCpf(m.cpf ? maskCPF(m.cpf) : "");
    setCpfSavedOnServer(Boolean(m.cpf));
    setCpfUnlocked(false);
    setDataNascimentoIso(m.dataNascimento);
    setDataNascimento(isoToDisplayDate(m.dataNascimento));
    setEstadoCivilId(m.estadoCivilId);
    const setters = {
      cep: setCep,
      logradouro: setLogradouro,
      numero: setNumero,
      complemento: setComplemento,
      bairro: setBairro,
      cidade: setCidade,
      uf: setUf,
    };
    CAMPOS_ENDERECO.forEach((campo) => setters[campo](m[campo]));
    setCargoNome(m.cargoNome);
    setPerfilAcessoNome(m.perfilAcessoNome);
  }, []);

  // Colaborador (não é o próprio): dados do pai, sem rede. Senão, GET do próprio perfil.
  const loadPerfil = useCallback(
    async ({ silent = false } = {}) => {
      const colab = viva.current.colaborador;
      if (!isSelf && colab) {
        applyPerfilData(mapPerfilFromDto(colab));
        setLoadError("");
        setLoading(false);
        return;
      }
      if (carregandoPerfilRef.current === chave) return;
      carregandoPerfilRef.current = chave;
      try {
        setLoadError("");
        const dados = mapPerfilFromDto(await perfilApi.buscar());
        if (dados) applyPerfilData(dados);
        else if (!silent) setLoadError("Resposta inválida do servidor.");
      } catch (err) {
        if (!silent) {
          setLoadError(
            getApiErrorToastMessage(err, "Falha de rede ao carregar o perfil."),
          );
        }
      } finally {
        carregandoPerfilRef.current = null;
        if (!silent) setLoading(false);
      }
    },
    [isSelf, chave, applyPerfilData],
  );

  const loadAssinaturaPadrao = useCallback(async () => {
    if (!isSelf || carregandoAssinaturaRef.current) return;
    carregandoAssinaturaRef.current = true;
    try {
      const data = await perfilApi.buscarAssinatura();
      const assinatura = data?.assinaturaPadrao ?? data?.assinatura_padrao;
      setAssinaturaPadraoPreview(String(assinatura ?? "").trim());
    } catch {
      // Sem assinatura carregada a tela só mostra o estado vazio.
    } finally {
      carregandoAssinaturaRef.current = false;
    }
  }, [isSelf]);

  useEffect(() => {
    loadPerfil();
  }, [loadPerfil]);

  useEffect(() => {
    loadAssinaturaPadrao();
  }, [loadAssinaturaPadrao]);

  // Orientação do aparelho, usada pelo modal de assinatura.
  useEffect(() => {
    const medir = () => {
      const celular = window.matchMedia("(max-width: 639px)").matches;
      const retrato = window.matchMedia("(orientation: portrait)").matches;
      setMobilePortrait(celular && retrato);
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  const saveAssinaturaPadrao = async (assinaturaPadrao) => {
    setSavingAssinatura(true);
    try {
      await perfilApi.salvarAssinatura(assinaturaPadrao);
      setSignatureError(null);
      setAssinaturaPadraoPreview(assinaturaPadrao);
      toast.success("Assinatura padrão salva com sucesso.");
      setSignatureModalOpen(false);
    } catch (err) {
      const msg = getApiErrorToastMessage(
        err,
        "Falha ao salvar assinatura padrão.",
      );
      setSignatureError(msg);
      toast.error(msg);
    } finally {
      setSavingAssinatura(false);
    }
  };

  const removeAssinaturaPadrao = async () => {
    setSavingAssinatura(true);
    try {
      await perfilApi.salvarAssinatura(null);
      setAssinaturaPadraoPreview("");
      toast.success("Assinatura removida.");
    } catch (err) {
      const msg = getApiErrorToastMessage(err, "Falha ao remover assinatura.");
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setSavingAssinatura(false);
    }
  };

  const abrirAssinatura = () => {
    setSignatureError(null);
    setSignatureModalOpen(true);
  };

  const onPickFoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || readOnly || busy || !String(file.type).startsWith("image/")) {
      return;
    }
    const previewAnterior = fotoUrlPreview;
    const podePrever = typeof URL.createObjectURL === "function";
    const previewLocal = podePrever ? URL.createObjectURL(file) : "";
    if (previewLocal) setFotoUrlPreview(previewLocal);
    setUploadingFoto(true);
    setSaveError("");
    try {
      const resp = await perfilApi.uploadFoto(file);
      const url = String(resp?.fotoUrl ?? resp?.foto_url ?? "");
      if (!url) throw new Error("Falha ao enviar a foto.");
      setFotoUrlServidor(url);
      setFotoUrlPreview(resolveFotoSrc(url));
      onMediaAtualizada?.({ fotoUrl: url });
      toast.success("Foto atualizada.");
    } catch (err) {
      setFotoUrlPreview(previewAnterior);
      const msg = getApiErrorToastMessage(err, "Falha ao enviar a foto.");
      setSaveError(msg);
      toast.error(msg);
    } finally {
      if (previewLocal && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(previewLocal);
      }
      setUploadingFoto(false);
    }
  };

  // Só limpa o formulário: o servidor fica sabendo no próximo Salvar.
  const removerFoto = () => {
    setFotoUrlServidor("");
    setFotoUrlPreview("");
  };

  const onDataNascimentoChange = (e) => {
    const digitos = soDigitosNascimento(e.target.value);
    setDataNascimento(formatBirthDigitsBR(digitos));
    setDataNascimentoIso("");
    limparErro("dataNascimento");
    if (digitos.length !== 8) return;
    const resultado = validarNascimento8(digitos, hojeDaClinica(fuso));
    if (resultado.ok) setDataNascimentoIso(resultado.iso);
  };

  const onCpfChange = (e) => {
    setCpf(maskCPF(e.target.value));
    limparErro("cpf");
  };

  const onCpfBlur = () => {
    if (isCpfIncomplete(cpf)) setErrors((antes) => ({ ...antes, cpf: true }));
  };

  const validar = () => {
    const falhas = {};
    if (!nomeCompleto.trim()) falhas.nome = true;
    if (!telefone.trim()) falhas.telefone = true;
    if (isCpfIncomplete(cpf) || !isCpfValidCheckDigits(cpf)) falhas.cpf = true;
    if (!dataNascimentoIso) falhas.dataNascimento = true;
    if (!estadoCivilId) falhas.estadoCivil = true;
    return falhas;
  };

  const montarCorpo = () => {
    const enderecoAparado = Object.fromEntries(
      Object.entries({ logradouro, numero, complemento, bairro, cidade, uf }).map(
        ([campo, texto]) => [campo, texto.trim()],
      ),
    );
    return {
      nomeCompleto: nomeCompleto.trim(),
      apelido: apelido.trim(),
      telefone: telefone.replace(/\D/g, ""),
      statusPresenca,
      fotoUrl: fotoUrlServidor,
      cpf: cpf.replace(/\D/g, ""),
      dataNascimento: dataNascimentoIso,
      estadoCivilId,
      cep: onlyDigitsCep(cep),
      ...enderecoAparado,
    };
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const falhas = validar();
    if (Object.keys(falhas).length) {
      setErrors(falhas);
      return;
    }
    setSaveError("");
    setSaving(true);
    try {
      const body = montarCorpo();
      const salvo = await perfilApi.atualizar(body);
      setCpfSavedOnServer(true);
      setCpfUnlocked(false);
      onPerfilAtualizado?.({
        ...body,
        ...(salvo && typeof salvo === "object" ? salvo : {}),
      });
      if (!modal) void loadPerfil({ silent: true });
      toast.success("Perfil salvo com sucesso.");
    } catch (err) {
      const cpfRepetido = err?.status === 409;
      const msg = cpfRepetido
        ? MSG_CPF_REPETIDO
        : getApiErrorToastMessage(err, "Falha ao salvar. Tente novamente.");
      if (cpfRepetido) {
        setErrors((antes) => ({ ...antes, cpf: true }));
        setCpfUnlocked(true);
      }
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    setErrors({});
    setSaveError("");
    void loadPerfil();
    void loadAssinaturaPadrao();
  };

  if (loadError && !loading) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-5 text-center">
        <p className="text-[14px] font-semibold text-red-800">{loadError}</p>
        <button
          type="button"
          onClick={() => loadPerfil()}
          className="mt-3 rounded-lg border border-red-300 bg-white px-4 py-2 text-[13px] font-bold text-red-700 hover:bg-red-50"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const cpfTravado = cpfSavedOnServer && !cpfUnlocked;
  const idade = dataNascimentoIso
    ? calculateAgeFromISODate(dataNascimentoIso, hojeDaClinica(fuso))
    : "";
  const rotulo = (cor) => `${CLASSE_ROTULO} ${cor}`;
  const rotuloPrincipal = rotulo("text-[#00a88e]");
  const obrigatorio = <span className="text-red-500">*</span>;
  const rotuloAssinatura = readOnly
    ? "Assinatura padrão"
    : assinaturaPadraoPreview
      ? "Alterar assinatura padrão"
      : "Adicionar assinatura padrão";
  const textoAssinaturaVazia = readOnly
    ? "Assinatura não cadastrada"
    : "Clique para adicionar sua assinatura";
  const enderecoProps = {
    cep,
    onCepChange: setCep,
    rua: logradouro,
    onRuaChange: setLogradouro,
    numero,
    onNumeroChange: setNumero,
    complemento,
    onComplementoChange: setComplemento,
    bairro,
    onBairroChange: setBairro,
    cidade,
    onCidadeChange: setCidade,
    estado: uf,
    onEstadoChange: setUf,
  };

  const cabecalho = modal ? null : (
    <div className="mb-2 flex items-center gap-4">
      <div className="rounded-2xl border border-app-border bg-[#e6f7f5] p-3 text-[#00a88e]">
        <User className="h-7 w-7" strokeWidth={2.5} aria-hidden />
      </div>
      <div>
        <h3 className="text-[20px] font-bold text-[#0f172a]">Meu Perfil</h3>
        <p className="text-[13px] font-medium text-slate-500">
          Informações pessoais e identidade profissional
        </p>
      </div>
    </div>
  );

  const esqueleto = (
    <>
      <div className="mb-2 flex justify-center">
        <div className="h-24 w-24 animate-pulse rounded-full bg-[#f1f5f9]" />
      </div>
      <div className="mb-4 flex flex-wrap justify-center gap-1.5">
        {STATUS_OPTIONS.map((o) => (
          <div
            key={o.value}
            className="h-7 w-20 animate-pulse rounded-full bg-[#f1f5f9]"
          />
        ))}
      </div>
      <ConfigFormSectionsSkeleton sections={4} cardRounded="2xl" />
    </>
  );

  const blocoFoto = (
    <div className="flex flex-col items-center">
      <button
        type="button"
        disabled={desabilitado}
        onClick={() => fileInputRef.current?.click()}
        className="group relative mb-2 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-app-border bg-[#e6f7f5] shadow-sm transition-all hover:border-[#00a88e] focus:outline-none focus:ring-2 focus:ring-[#00a88e]/40"
        aria-label="Alterar foto de perfil"
      >
        {fotoUrlPreview ? (
          <img
            src={fotoUrlPreview}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <AgendaAvatarInitials name={nomeCompleto || "Usuário"} size={96} />
        )}
        <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#00a88e] shadow">
          <Plus
            className="h-3.5 w-3.5 text-white"
            strokeWidth={2.5}
            aria-hidden
          />
        </span>
      </button>
      <input
        ref={fileInputRef}
        id={`${formId}-foto`}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={onPickFoto}
      />
      <p className="mt-1 text-[12px] font-semibold text-slate-500">
        Foto de perfil (opcional)
      </p>
      {!readOnly && fotoUrlPreview ? (
        <button
          type="button"
          onClick={removerFoto}
          disabled={busy}
          className="mt-1 text-[12px] font-bold text-red-600 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
        >
          Remover foto
        </button>
      ) : null}
      <p className="mb-3 mt-2 text-center text-[11px] font-medium text-slate-400">
        Foto enviada e assinatura confirmada são salvas imediatamente.
      </p>
      <p className="mb-1.5 text-[12px] font-bold text-slate-500">Presença</p>
      <div className="flex flex-wrap justify-center gap-1.5">
        {STATUS_OPTIONS.map((o) => {
          const ativo = statusPresenca === o.value;
          return (
            <button
              key={o.value}
              type="button"
              disabled={desabilitado}
              aria-pressed={ativo}
              onClick={() => setStatusPresenca(o.value)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                ativo
                  ? "border-[#00a88e]/30 bg-white text-[#0f172a] shadow-sm"
                  : "border-transparent bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );

  const cardPessoal = (
    <div className="rounded-2xl border border-[#00a88e]/25 bg-white p-6 transition-colors">
      <CabecalhoCard
        icone={<User className="h-5 w-5" strokeWidth={2.5} aria-hidden />}
        fundo="bg-[#e6f7f5] text-[#00a88e]"
        titulo="Informações Pessoais & Documentos"
        corTitulo="text-[#0f172a]"
      />
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
        <div className="space-y-1.5 md:col-span-2">
          <label htmlFor={`${formId}-nome`} className={rotuloPrincipal}>
            Nome completo {obrigatorio}
          </label>
          <input
            id={`${formId}-nome`}
            type="text"
            disabled={desabilitado}
            value={nomeCompleto}
            onChange={(e) => {
              setNomeCompleto(e.target.value);
              limparErro("nome");
            }}
            className={classeCampo("nome")}
            autoComplete="name"
            aria-invalid={Boolean(errors.nome)}
          />
          {errors.nome ? (
            <MensagemCampo>Nome é obrigatório.</MensagemCampo>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-apelido`} className={rotuloPrincipal}>
            Apelido
          </label>
          <input
            id={`${formId}-apelido`}
            type="text"
            disabled={desabilitado}
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            className={classeCampo("apelido")}
            autoComplete="nickname"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-tel`} className={rotuloPrincipal}>
            Telefone / WhatsApp {obrigatorio}
          </label>
          <input
            id={`${formId}-tel`}
            type="tel"
            disabled={desabilitado}
            inputMode="numeric"
            value={telefone}
            onChange={(e) => {
              setTelefone(formatBrNationalParentheses(e.target.value));
              limparErro("telefone");
            }}
            placeholder="(00) 00000-0000"
            className={classeCampo("telefone")}
            autoComplete="tel"
            aria-invalid={Boolean(errors.telefone)}
          />
          {errors.telefone ? (
            <MensagemCampo>Telefone é obrigatório.</MensagemCampo>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-cpf`} className={rotuloPrincipal}>
            CPF {obrigatorio}
          </label>
          <div className="flex items-start gap-2">
            <input
              value={cpf}
              placeholder="000.000.000-00"
              onChange={onCpfChange}
              className={classeCampo("cpf")}
              maxLength={14}
              id={`${formId}-cpf`}
              disabled={desabilitado || cpfTravado}
              autoComplete="off"
              onBlur={onCpfBlur}
              aria-invalid={Boolean(errors.cpf)}
              type="text"
              inputMode="numeric"
            />
            {cpfTravado && !readOnly ? (
              <button
                onClick={() => setCpfUnlocked(true)}
                disabled={busy}
                type="button"
                className="shrink-0 rounded-xl border border-[#00a88e] px-3 py-3 text-[13px] font-bold text-[#00a88e] transition hover:bg-[#e6f7f5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                Alterar CPF
              </button>
            ) : null}
          </div>
          {cpfTravado && !readOnly ? (
            <p className="text-[12px] font-medium text-slate-500">
              CPF já cadastrado. Use “Alterar CPF” apenas para corrigir seu
              documento.
            </p>
          ) : null}
          {errors.cpf ? <MensagemCampo>{MSG_CPF}</MensagemCampo> : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-nasc`} className={rotuloPrincipal}>
            Data de nascimento {obrigatorio}
          </label>
          <input
            id={`${formId}-nasc`}
            value={dataNascimento}
            placeholder="DD/MM/AAAA"
            onChange={onDataNascimentoChange}
            maxLength={10}
            disabled={desabilitado}
            autoComplete="bday"
            inputMode="numeric"
            type="text"
            className={classeCampo("dataNascimento")}
            aria-invalid={Boolean(errors.dataNascimento)}
          />
          {idade !== "" ? (
            <p className="text-[12px] font-semibold text-slate-500">
              {idade} anos
            </p>
          ) : null}
          {errors.dataNascimento ? (
            <MensagemCampo>
              Data de nascimento é obrigatória e deve ser válida.
            </MensagemCampo>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-estcivil`} className={rotuloPrincipal}>
            Estado civil {obrigatorio}
          </label>
          <EstadoCivilSelect
            id={`${formId}-estcivil`}
            value={estadoCivilId}
            disabled={desabilitado}
            error={Boolean(errors.estadoCivil)}
            selectClassName={classeCampo("estadoCivil")}
            onChange={(novoId) => {
              setEstadoCivilId(novoId);
              limparErro("estadoCivil");
            }}
          />
          {errors.estadoCivil ? (
            <MensagemCampo>Estado civil é obrigatório.</MensagemCampo>
          ) : null}
        </div>
      </div>
    </div>
  );

  const cardEndereco = (
    <div className="rounded-2xl border border-amber-200 bg-white p-6 transition-colors">
      <CabecalhoCard
        icone={<MapPin className="h-5 w-5" strokeWidth={2.5} aria-hidden />}
        fundo="bg-amber-50 text-amber-600"
        titulo="Endereço"
        corTitulo="text-[#0f172a]"
      >
        <p className="text-[12px] font-medium text-slate-500">
          Opcional — informe o CEP para preencher automaticamente
        </p>
      </CabecalhoCard>
      <EnderecoFields
        {...enderecoProps}
        variant="profile"
        readOnly={readOnly}
        lookupOnMount={false}
      />
    </div>
  );

  const cardCargo = (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 transition-colors">
      <CabecalhoCard
        icone={<ShieldCheck className="h-5 w-5" strokeWidth={2.5} aria-hidden />}
        fundo="bg-slate-100 text-slate-600"
        titulo="Cargo e Perfil de Acesso"
        corTitulo="text-[#0f172a]"
      />
      <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <dt className={rotulo("text-slate-500")}>Cargo</dt>
          <dd className="text-[14px] font-semibold text-[#0f172a]">
            {formatCargoLabel(cargoNome) || "Sem cargo atribuído"}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className={rotulo("text-slate-500")}>Perfil de Acesso</dt>
          <dd className="text-[14px] font-semibold text-[#0f172a]">
            {perfilAcessoNome || "Perfil Personalizado"}
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-[12px] font-medium text-slate-500">
        Cargo e perfil de acesso são definidos pela administração da clínica. Só
        o proprietário ou um administrador pode alterá-los.
      </p>
      {canManageUsers && onAlterarAcesso ? (
        <button
          type="button"
          title="Alterar cargo e permissões na aba Acesso"
          aria-label="Alterar Acesso & Permissões"
          onClick={() => onAlterarAcesso()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#00a88e] bg-[#e6f7f5] px-4 py-2 text-[13px] font-bold text-[#00a88e] transition hover:bg-[#00a88e] hover:text-white"
        >
          <FileText className="h-4 w-4" strokeWidth={2.5} aria-hidden />
          Alterar Acesso
        </button>
      ) : null}
    </div>
  );

  const cardAssinatura = (
    <div className="rounded-2xl border border-blue-200 bg-white p-6 transition-colors">
      <CabecalhoCard
        icone={<PenLine className="h-5 w-5" strokeWidth={2.5} aria-hidden />}
        fundo="bg-blue-50 text-[#3b82f6]"
        titulo="Identidade Profissional"
        corTitulo="text-[#1d4ed8]"
      />
      <div className="space-y-2">
        <span className={rotulo("text-[#3b82f6]")}>Assinatura padrão</span>
        <button
          type="button"
          onClick={abrirAssinatura}
          disabled={readOnly || savingAssinatura}
          aria-label={rotuloAssinatura}
          className={`group flex w-full flex-col items-center justify-center gap-3 rounded-xl border-2 py-6 transition ${
            assinaturaPadraoPreview
              ? "border-[#3b82f6]/40 bg-[#eff6ff]"
              : "border-dashed border-blue-200 bg-[#eff6ff]/50 hover:border-[#3b82f6]/50 hover:bg-[#eff6ff]"
          }`}
        >
          {assinaturaPadraoPreview ? (
            <>
              <img
                src={assinaturaPadraoPreview}
                alt="Assinatura padrão"
                className="mx-auto h-16 max-w-[200px] object-contain"
              />
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#3b82f6]">
                <PenLine
                  className="h-3.5 w-3.5"
                  strokeWidth={2.5}
                  aria-hidden
                />
                {readOnly ? "Assinatura cadastrada" : "Alterar assinatura"}
              </span>
            </>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-[#3b82f6] group-hover:bg-blue-200">
                <PenLine
                  className="h-7 w-7"
                  strokeWidth={1.75}
                  aria-hidden
                />
              </div>
              <span className="text-[12px] font-semibold text-slate-500 group-hover:text-[#3b82f6]">
                {textoAssinaturaVazia}
              </span>
            </>
          )}
        </button>
        {!readOnly && assinaturaPadraoPreview ? (
          <button
            type="button"
            onClick={removeAssinaturaPadrao}
            disabled={savingAssinatura}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 py-2.5 text-[12px] font-bold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {savingAssinatura ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
            )}
            Remover assinatura
          </button>
        ) : null}
      </div>
    </div>
  );

  const rodape = readOnly ? null : (
    <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t-[3px] border-[#00a88e]/15 pt-4 sm:flex-row sm:items-center">
      <button
        type="button"
        disabled={busy}
        onClick={handleCancel}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-app-border bg-white px-6 py-3 text-[14px] font-bold text-[#00a88e] shadow-sm outline-none transition hover:border-[#00a88e] hover:bg-[#e6f7f5] sm:w-auto"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-transparent bg-[#00a88e] px-6 py-3 text-[14px] font-bold text-white shadow-md outline-none transition hover:bg-[#00967f] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Save className="h-4 w-4" strokeWidth={2.5} aria-hidden />
        )}
        {saving ? "Salvando…" : "Salvar alterações"}
      </button>
    </div>
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-busy={busy || undefined}
      role={signatureModalOpen ? "dialog" : undefined}
      aria-modal={signatureModalOpen ? "true" : undefined}
      aria-label={signatureModalOpen ? "Assinatura padrão" : undefined}
      className={modal ? "space-y-6 p-5" : "space-y-6"}
    >
      {cabecalho}
      {loading ? (
        esqueleto
      ) : (
        <>
          {saveError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] font-semibold text-red-700"
            >
              {saveError}
            </div>
          ) : null}
          {blocoFoto}
          <div className="space-y-6">
            {cardPessoal}
            {cardEndereco}
            {cardCargo}
            {cardAssinatura}
          </div>
          {rodape}
        </>
      )}
      <SignatureFullscreenModal
        open={signatureModalOpen}
        title="Assinatura Padrão"
        onClose={() => {
          if (!savingAssinatura) setSignatureModalOpen(false);
        }}
        canvasRef={sigCanvasRef}
        hasStrokeRef={sigHasStrokeRef}
        mobilePortrait={mobilePortrait}
        saving={savingAssinatura}
        error={signatureError}
        onConfirm={saveAssinaturaPadrao}
      />
    </form>
  );
}
