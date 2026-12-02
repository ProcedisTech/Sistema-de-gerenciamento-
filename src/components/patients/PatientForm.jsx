import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  UserRound,
} from "lucide-react";
import {
  birthDateValidationUserMessage,
  maskCPF,
  maskRG,
  validateRgField,
  validateBirthDateDigits8,
} from "../utils/formatters";
import {
  formatPhoneAsYouType,
  getDdi,
  isPhoneValid,
} from "../../utils/phoneUtils";
import {
  COUNTRY_PHONE_CODES,
  countryCodeToFlagEmoji,
  getCountryByCode,
} from "../../data/countryPhoneCodes";
import { PACIENTE_FIELD_MAX } from "../../utils/patientFieldMaxLength";
import { normalizePatientName } from "../../utils/normalizePatientName";
import { EnderecoFields } from "../common/EnderecoFields.jsx";
import ProfissaoSelect from "./ProfissaoSelect";
import { EstadoCivilSelect } from "./EstadoCivilSelect";
import {
  formatarDataCalendario,
  parseDataCalendario,
} from "../../utils/datasClinica.js";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";

const juntar = (...partes) => partes.filter(Boolean).join(" ");

const FieldReq = () => <span className="text-red-500">*</span>;

// ---- Aparência: modo compacto (modal/profile) ----
const MODAL_CAMPO = juntar(
  "w-full rounded-lg border px-3 py-2.5 text-[14px]",
  "outline-none transition focus:border-[#00a88e]",
  "focus:ring-1 focus:ring-[#00a88e]/20",
);
const MODAL_NEUTRO = "border-slate-200 bg-white";
const MODAL_ERRO = "border-red-300 bg-red-50/60";

// ---- Aparência: modo página, uma paleta por seção ----
const PAGINA_CAMPO =
  "w-full px-4 py-3 border rounded-xl text-[14px] font-medium outline-none focus:ring-4 transition-all";
const PAGINA_ERRO = "border-red-400 bg-red-50";
const TONS = {
  verde: {
    fundo: "bg-[#f8fbfb]",
    anel: "focus:ring-[#00a88e]/20",
    borda: "border-[#00a88e]/25",
    foco: "focus:border-[#00a88e]",
  },
  azul: {
    fundo: "bg-[#eff6ff]",
    anel: "focus:ring-[#3b82f6]/20",
    borda: "border-[#3b82f6]/30",
    foco: "focus:border-[#3b82f6]",
    plana: "border-blue-200",
  },
  roxo: {
    fundo: "bg-[#faf5ff]",
    anel: "focus:ring-[#a855f7]/20",
    borda: "border-[#a855f7]/30",
    foco: "focus:border-[#a855f7]",
    plana: "border-[#a855f7]/30",
  },
  ambar: {
    fundo: "bg-[#fffbeb]",
    anel: "focus:ring-[#f59e0b]/20",
    foco: "focus:border-[#f59e0b]",
    plana: "border-amber-200",
  },
};

/** `erro` undefined = campo sem estado de erro (borda fixa). */
function estiloCampo(
  modal,
  tom,
  { erro, select = false, escuro = false } = {},
) {
  if (modal) {
    const tipo = select ? "appearance-none" : "placeholder:text-slate-400";
    return juntar(
      MODAL_CAMPO,
      tipo,
      "text-slate-900",
      erro ? MODAL_ERRO : MODAL_NEUTRO,
    );
  }
  const t = TONS[tom];
  const borda =
    erro === undefined
      ? juntar(t.plana, t.foco)
      : erro
        ? PAGINA_ERRO
        : juntar(t.borda, t.foco);
  return juntar(
    PAGINA_CAMPO,
    t.fundo,
    t.anel,
    escuro && "text-[#0f172a]",
    select && "appearance-none",
    borda,
  );
}

const IDADE_MODAL =
  "w-full cursor-not-allowed rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-[14px] font-medium text-slate-500";
const IDADE_PAGINA =
  "w-full px-4 py-3 bg-[#e2e8f0]/40 border border-app-border rounded-xl text-[14px] text-[#0f172a] font-bold cursor-not-allowed";

/** Rótulo + caixa de um campo; `obrigatorio` acrescenta o asterisco. */
function Campo({ modal, cor, rotulo, obrigatorio, largo, children }) {
  return (
    <div className={juntar("space-y-1.5", largo && "md:col-span-2")}>
      <label
        className={
          modal
            ? "text-[13px] font-medium text-slate-800"
            : `text-[13px] font-bold ${cor}`
        }
      >
        {rotulo}
        {obrigatorio ? (
          <>
            {" "}
            <FieldReq />
          </>
        ) : null}
      </label>
      {children}
    </div>
  );
}

/** Input de texto simples de um campo (valor controlado, sem máscara própria). */
function Entrada({
  aparencia,
  tipo = "text",
  valor,
  desligado,
  limite,
  dica,
  ariaInvalid,
  aoMudar,
}) {
  return (
    <input
      placeholder={dica}
      type={tipo}
      maxLength={Number(limite)}
      value={valor ?? ""}
      disabled={desligado}
      aria-invalid={ariaInvalid}
      onChange={(e) => aoMudar(e.target.value)}
      className={aparencia}
    />
  );
}

/** Cartão numerado de uma seção do formulário. */
function Secao({ modal, numero, titulo, paleta, comErro, children }) {
  const { bolinha, titulo: corTitulo, moldura, molduraErro } = paleta;
  const cartao = modal
    ? juntar(
        "rounded-xl border bg-white p-5 transition-colors",
        comErro ? "border-red-300 bg-red-50/30" : "border-slate-200",
      )
    : molduraErro
      ? juntar(
          "rounded-2xl border p-6 transition-colors",
          comErro ? "border-red-300 bg-red-50/10" : moldura,
        )
      : juntar("rounded-2xl border p-6", moldura);
  return (
    <div className={cartao}>
      <div
        className={juntar("flex items-center gap-3", modal ? "mb-5" : "mb-6")}
      >
        <div
          className={juntar(
            "h-8 w-8 shrink-0 items-center justify-center rounded-full",
            bolinha,
            "text-[14px] font-bold text-white shadow-sm flex",
          )}
        >
          {numero}
        </div>
        <h4
          className={modal ? "text-[18px] font-bold text-slate-900" : corTitulo}
        >
          {titulo}
        </h4>
      </div>
      <div
        className={juntar(
          "grid grid-cols-1 md:grid-cols-2",
          modal ? "gap-x-5 gap-y-4" : "gap-x-6 gap-y-5",
        )}
      >
        {children}
      </div>
    </div>
  );
}

const PALETA = {
  pessoais: {
    bolinha: "bg-[#00a88e]",
    titulo: "text-[18px] font-bold text-[#0f766e]",
    moldura: "border-[#00a88e]/25 bg-white",
    molduraErro: true,
  },
  documentos: {
    bolinha: "bg-[#3b82f6]",
    titulo: "text-[18px] font-bold text-[#1d4ed8]",
    moldura: "border-blue-200 bg-white",
  },
  contato: {
    bolinha: "bg-[#a855f7]",
    titulo: "text-[18px] font-bold text-[#7e22ce]",
    moldura: "border-[#a855f7]/25 bg-white",
    molduraErro: true,
  },
  complementar: {
    bolinha: "bg-[#f59e0b]",
    titulo: "text-[18px] font-bold text-[#b45309]",
    moldura: "border-amber-200 bg-white",
  },
};

const botaoAlerta = juntar(
  "items-center gap-1 rounded-lg bg-[#dc2626] px-3 py-1.5",
  "text-[12px] font-semibold text-white transition-colors",
  "hover:bg-[#b91c1c] inline-flex",
);

const foiPreenchido = (v) => v != null && String(v).trim();

/**
 * Formulário compartilhado create/edit de paciente.
 * `variant`: `page` (telas cheias), `modal`, `profile` (painel no perfil — estilo denso).
 */
export function PatientForm({
  mode,
  readOnly = false,
  variant = "page",
  nome,
  dataNascimentoDisplay,
  idade,
  sexo,
  estadoCivilId,
  profissaoId,
  cpf,
  rg,
  telefoneCountryCode,
  telefoneNumero,
  telefoneTouched,
  email,
  instagram,
  tiktok,
  cep,
  enderecoRua,
  enderecoNumero,
  enderecoComplemento,
  enderecoBairro,
  enderecoCidade,
  enderecoEstado,
  nomeMae,
  nomePai,
  indicacao,
  dataNascimentoIso,
  fotoPerfilPreview,
  errors = {},
  cpfErrorText = "",
  rgErrorText = "",
  erroBanner = "",
  onNomeChange,
  onDataNascimentoDisplayChange,
  onSexoChange,
  onEstadoCivilChange,
  onProfissaoIdChange,
  onCpfChange,
  onCpfBlur,
  onRgChange,
  onTelefoneCountryChange,
  onTelefoneNumeroChange,
  onTelefoneBlur,
  onEmailChange,
  onInstagramChange,
  onTiktokChange,
  onCepChange,
  onEnderecoRuaChange,
  onEnderecoNumeroChange,
  onEnderecoComplementoChange,
  onEnderecoBairroChange,
  onEnderecoCidadeChange,
  onEnderecoEstadoChange,
  onNomeMaeChange,
  onNomePaiChange,
  onIndicacaoChange,
  clearError,
  onFotoChange,
  showPhotoUpload = false,
  onSubmit,
  onCancel,
  salvando = false,
  submitLabel,
  cancelLabel = "Cancelar",
  cpfInputId = "patient-form-cpf",
  onManageAlerts,
  showFormHeading = false,
  formHeading = "Editar Paciente",
}) {
  const modal = variant === "modal" || variant === "profile";
  const modalLargo = variant === "modal";
  const cpfTravado = mode === "edit";
  const desligado = !!readOnly;
  const rgInlineError = rgErrorText || (errors.rg ? validateRgField(rg).message : "");

  const { hojeIso } = useAgoraDaClinica();

  // ---- nome: capitalização automática com opção de desfazer ----
  const [nomeCapitalizacaoAviso, setNomeCapitalizacaoAviso] = useState(null);
  const skipNormalizeOnBlur = useRef(false);

  const handleNomeChange = (raw) => {
    const value = raw
      .replace(/[0-9]/g, "")
      .slice(0, PACIENTE_FIELD_MAX.nomeCompleto);
    skipNormalizeOnBlur.current = false;
    setNomeCapitalizacaoAviso(null);
    onNomeChange(value);
    clearError?.("nome");
  };

  const handleNomeBlur = () => {
    if (readOnly || skipNormalizeOnBlur.current) return;
    const ajustado = normalizePatientName(nome);
    if (ajustado == null || ajustado === nome) return;
    setNomeCapitalizacaoAviso({ original: nome });
    onNomeChange(ajustado);
  };

  const handleNomeDesfazer = () => {
    if (!nomeCapitalizacaoAviso) return;
    onNomeChange(nomeCapitalizacaoAviso.original);
    setNomeCapitalizacaoAviso(null);
    skipNormalizeOnBlur.current = true;
  };

  // ---- data de nascimento ----
  const digitosNascimento = String(dataNascimentoDisplay ?? "").replace(
    /\D/g,
    "",
  );
  const dataNascimentoFieldMessage = useMemo(() => {
    if (digitosNascimento.length !== 8 || dataNascimentoIso) return null;
    const veredito = validateBirthDateDigits8(digitosNascimento, hojeIso);
    if (veredito.ok) return null;
    return birthDateValidationUserMessage(
      veredito.reason,
      parseDataCalendario(hojeIso)?.ano,
    );
  }, [digitosNascimento, dataNascimentoIso, hojeIso]);

  const idadeTexto =
    idade !== "" && idade != null
      ? String(idade).includes("anos")
        ? String(idade)
        : `${idade} anos`
      : "";

  // ---- telefone ----
  const telefoneInvalido =
    telefoneTouched &&
    !isPhoneValid(telefoneCountryCode ?? "BR", telefoneNumero);
  const telefoneComErro = errors.telefone || telefoneInvalido;
  const paises = [
    COUNTRY_PHONE_CODES.find((c) => c.code === "BR"),
    ...COUNTRY_PHONE_CODES.filter((c) => c.code !== "BR"),
  ];

  // ---- contagem de obrigatórios ----
  const obrigatorios = [
    nome,
    dataNascimentoDisplay,
    sexo,
    estadoCivilId,
    profissaoId,
    cpf,
    telefoneNumero,
  ];
  const requiredTotal = obrigatorios.length;
  const requiredFilledCount = obrigatorios.filter(foiPreenchido).length;

  const secaoPessoalComErro = [
    "nome",
    "dataNascimento",
    "sexo",
    "estadoCivil",
    "profissao",
  ].some((campo) => Boolean(errors[campo]));
  const cpfComErro = Boolean(errors.cpf || cpfErrorText);
  const rotuloSubmit =
    mode === "create"
      ? "Cadastrar Paciente"
      : (submitLabel ?? "Salvar Alterações");
  const mostrarFoto = showPhotoUpload && (mode === "create" || modalLargo);

  const propsEndereco = {
    errors,
    clearError,
    readOnly,
    pageColorClass: "text-[#f59e0b]",
    variant: variant === "page" || variant === "profile" ? variant : "modal",
    cep,
    onCepChange,
    estado: enderecoEstado,
    onEstadoChange: onEnderecoEstadoChange,
    cidade: enderecoCidade,
    onCidadeChange: onEnderecoCidadeChange,
    bairro: enderecoBairro,
    onBairroChange: onEnderecoBairroChange,
    rua: enderecoRua,
    onRuaChange: onEnderecoRuaChange,
    numero: enderecoNumero,
    onNumeroChange: onEnderecoNumeroChange,
    complemento: enderecoComplemento,
    onComplementoChange: onEnderecoComplementoChange,
  };
  const campo = (tom, opcoes) => estiloCampo(modal, tom, opcoes);
  const aviso = nomeCapitalizacaoAviso ? (
    <p className="font-medium text-slate-500 text-[12px]">
      Nome ajustado. Digitado: «{nomeCapitalizacaoAviso.original}»{" "}
      <button
        type="button"
        onClick={handleNomeDesfazer}
        className="text-[#00a88e] underline-offset-2 hover:underline font-semibold"
      >
        Desfazer
      </button>
    </p>
  ) : null;

  return (
    <form onSubmit={onSubmit}
      className={modal && !modalLargo ? "space-y-5" : "space-y-6"}
      aria-busy={salvando ? "true" : undefined}
      data-obrigatorios-preenchidos={requiredFilledCount}
      data-obrigatorios-total={requiredTotal}
    >
      {showFormHeading ? (
        <div className="flex-col items-start justify-between gap-2 sm:flex-row sm:items-center flex">
          <h4 className="font-bold text-[#0f172a] text-[17px]">
            {formHeading}
          </h4>
          {mode === "edit" && typeof onManageAlerts === "function" ? (
            <button
              type="button"
              onClick={onManageAlerts}
              className={botaoAlerta}
            >
              Gerenciar Alertas do Paciente
              <ChevronRight className="h-4 w-4" strokeWidth={2.25} />
            </button>
          ) : null}
        </div>
      ) : null}

      {mostrarFoto ? (
        <>
          <div
            className={`flex justify-center ${modal ? "-mt-1 mb-1" : "mb-2"}`}
          >
            <label
              title="Adicionar foto de perfil"
              className="relative cursor-pointer group"
            >
              <div
                className={
                  modal
                    ? "flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 shadow-sm transition-all hover:border-[#00a88e]/40"
                    : "flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-app-border bg-[#e6f7f5] shadow-sm transition-all group-hover:border-[#00a88e]"
                }
              >
                {fotoPerfilPreview ? (
                  <img
                    alt=""
                    src={fotoPerfilPreview}
                    className="w-full object-cover h-full"
                  />
                ) : (
                  <UserRound
                    strokeWidth={1.5}
                    className={
                      modal
                        ? "h-9 w-9 text-slate-300"
                        : "h-10 w-10 text-[#00a88e]/50"
                    }
                  />
                )}
              </div>
              <div className="bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#00a88e] shadow absolute">
                <Plus className="w-3.5 text-white h-3.5" strokeWidth={2.5} />
              </div>
              <input
                type="file"
                className="hidden"
                accept="image/png,image/jpeg,image/webp"
                onChange={onFotoChange}
              />
            </label>
          </div>
          <p
            className={
              modal
                ? "-mt-2 mb-1 text-center text-[12px] font-medium text-slate-500"
                : "-mt-2 mb-2 text-center text-[12px] font-medium text-[#94a3b8]"
            }
          >
            Foto de perfil (opcional)
          </p>
        </>
      ) : null}

      {(Object.keys(errors).length > 0 || erroBanner) && (
        <div
          className={
            modal
              ? "flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/80 px-3 py-2.5 text-[13px] font-semibold text-red-700"
              : "flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] font-bold text-red-600"
          }
        >
          <AlertTriangle
            strokeWidth={2.5}
            className="h-5 w-5 shrink-0 mt-0.5"
          />
          <span>
            {erroBanner ||
              (Object.keys(errors).length > 0
                ? "Por favor, preencha todos os campos obrigatórios (*)."
                : "")}
          </span>
        </div>
      )}

      <Secao
        modal={modal}
        numero={1}
        titulo="Dados Pessoais"
        paleta={PALETA.pessoais}
        comErro={secaoPessoalComErro}
      >
        <Campo
          modal={modal}
          cor="text-[#00a88e]"
          rotulo="Nome Completo"
          obrigatorio
          largo
        >
          <input
            type="text"
            value={nome ?? ""}
            disabled={desligado}
            maxLength={PACIENTE_FIELD_MAX.nomeCompleto}
            placeholder="Nome completo do paciente"
            onChange={(e) => handleNomeChange(e.target.value)}
            onBlur={handleNomeBlur}
            className={campo("verde", {
              erro: Boolean(errors.nome),
              escuro: true,
            })}
          />
          {aviso}
        </Campo>

        <Campo
          modal={modal}
          cor="text-[#00a88e]"
          rotulo="Data de Nascimento"
          obrigatorio
        >
          <div className="items-stretch gap-2 flex">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="bday"
              value={dataNascimentoDisplay ?? ""}
              disabled={desligado}
              maxLength={10}
              placeholder={modal ? "dd/mm/aaaa" : "DD/MM/AAAA"}
              onChange={(e) => {
                onDataNascimentoDisplayChange(e.target.value);
                clearError?.("dataNascimento");
              }}
              className={`min-w-0 flex-1 ${campo("verde", { erro: Boolean(errors.dataNascimento), escuro: true })}`}
            />
            {modalLargo ? (
              <label className="w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#00a88e]/25 bg-white text-[#00a88e] flex">
                <Calendar className="h-4 w-4" />
                <input type="date"
                  className="sr-only"
                  aria-label="Calendário da data de nascimento"
                  disabled={desligado}
                  max={hojeIso || undefined}
                  onChange={({ target }) => {
                    const { value: iso } = target;
                    if (iso === "") return;
                    onDataNascimentoDisplayChange(formatarDataCalendario(iso));
                    clearError?.("dataNascimento");
                  }}
                />
              </label>
            ) : null}
          </div>
          {dataNascimentoFieldMessage ? (
            <p className="font-bold text-red-600 text-[12px]" role="alert">
              {dataNascimentoFieldMessage}
            </p>
          ) : null}
        </Campo>

        <Campo modal={modal} cor="text-[#00a88e]" rotulo="Idade">
          <input
            type="text"
            value={idadeTexto}
            disabled
            placeholder="Calculada automaticamente"
            className={modal ? IDADE_MODAL : IDADE_PAGINA}
          />
          {mode === "edit" ? (
            <p className="font-medium text-slate-500 text-[12px]">
              Calculada automaticamente.
            </p>
          ) : null}
        </Campo>

        <Campo modal={modal} cor="text-[#00a88e]" rotulo="Sexo" obrigatorio>
          <select
            value={sexo ?? ""}
            disabled={desligado}
            onChange={(e) => {
              onSexoChange(e.target.value);
              clearError?.("sexo");
            }}
            className={campo("verde", {
              erro: Boolean(errors.sexo),
              select: true,
            })}
          >
            <option value="">Selecione...</option>
            <option value="F">Feminino</option>
            <option value="M">Masculino</option>
            <option value="N">Prefiro não dizer</option>
          </select>
        </Campo>

        <Campo
          modal={modal}
          cor="text-[#00a88e]"
          rotulo="Estado Civil"
          obrigatorio
        >
          <EstadoCivilSelect
            id="patient-form-estado-civil"
            value={estadoCivilId ?? ""}
            disabled={desligado}
            error={Boolean(errors.estadoCivil)}
            onChange={(valor) => {
              onEstadoCivilChange(valor);
              clearError?.("estadoCivil");
            }}
            selectClassName={campo("verde", {
              erro: Boolean(errors.estadoCivil),
              select: true,
            })}
          />
        </Campo>

        <Campo
          modal={modal}
          cor="text-[#00a88e]"
          rotulo="Profissão"
          obrigatorio
          largo
        >
          <ProfissaoSelect
            value={profissaoId}
            disabled={desligado}
            error={Boolean(errors.profissao)}
            onChange={(valor) => {
              onProfissaoIdChange(valor);
              clearError?.("profissao");
            }}
            variant={modal ? "modal" : "default"}
          />
        </Campo>
      </Secao>

      <Secao
        modal={modal}
        numero={2}
        titulo="Documentos"
        paleta={PALETA.documentos}
        comErro={false}
      >
        <Campo modal={modal} cor="text-[#3b82f6]" rotulo="CPF" obrigatorio>
          <input
            id={cpfInputId}
            type="text"
            name="cpf"
            value={cpf ?? ""}
            readOnly={Boolean(cpfTravado)}
            aria-readonly={cpfTravado ? "true" : undefined}
            maxLength={Number(PACIENTE_FIELD_MAX.cpfFormatado)}
            placeholder="000.000.000-00"
            autoComplete="off"
            onChange={(e) => {
              if (cpfTravado) return;
              onCpfChange(maskCPF(e.target.value));
              clearError?.("cpf");
            }}
            onBlur={cpfTravado ? undefined : onCpfBlur}
            aria-invalid={cpfComErro}
            aria-describedby={cpfErrorText ? `${cpfInputId}-error` : undefined}
            className={
              cpfTravado || readOnly
                ? modal
                  ? IDADE_MODAL
                  : IDADE_PAGINA
                : campo("azul", { erro: cpfComErro })
            }
          />
          {cpfTravado ? (
            <p className="font-medium text-slate-500 text-[12px]">
              O CPF não pode ser alterado após o cadastro.
            </p>
          ) : null}
          {cpfErrorText ? (
            <p
              id={`${cpfInputId}-error`}
              role="alert"
              className="font-bold text-red-600 text-[12px]"
            >
              {cpfErrorText}
            </p>
          ) : null}
        </Campo>

        <Campo modal={modal} cor="text-[#3b82f6]" rotulo="RG">
          <Entrada
            aparencia={campo("azul", { erro: Boolean(errors.rg || rgInlineError) })}
            valor={rg}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.rgFormatado}
            dica="Ex.: 3.456.789 ou 12.345.678-X"
            ariaInvalid={Boolean(errors.rg || rgInlineError)}
            aoMudar={(v) => {
              onRgChange(maskRG(v));
              clearError?.("rg");
            }}
          />
          {rgInlineError ? (
            <p className="font-bold text-red-600 text-[12px]" role="alert">
              {rgInlineError}
            </p>
          ) : null}
        </Campo>
      </Secao>

      <Secao
        modal={modal}
        numero={3}
        titulo="Contato"
        paleta={PALETA.contato}
        comErro={Boolean(errors.telefone || errors.email)}
      >
        <Campo modal={modal} cor="text-[#a855f7]" rotulo="Telefone" obrigatorio>
          <div
            className={
              modal
                ? juntar(
                    "flex items-stretch gap-0 rounded-lg border bg-white transition",
                    "focus-within:border-[#00a88e] focus-within:ring-1 focus-within:ring-[#00a88e]/20",
                    telefoneComErro ? MODAL_ERRO : "border-slate-200",
                  )
                : juntar(
                    "flex items-stretch gap-1 rounded-xl border bg-[#faf5ff] transition-all",
                    "focus-within:ring-4 focus-within:ring-[#a855f7]/20",
                    telefoneComErro
                      ? PAGINA_ERRO
                      : "border-[#a855f7]/30 focus-within:border-[#a855f7]",
                  )
            }
          >
            <select
              value={telefoneCountryCode ?? ""}
              disabled={desligado}
              aria-label="País"
              title={getCountryByCode(telefoneCountryCode).name}
              onChange={(e) => {
                onTelefoneCountryChange(e.target.value);
                clearError?.("telefone");
              }}
              className={
                modal
                  ? "max-w-[7.5rem] min-w-0 shrink truncate rounded-l-lg border-0 bg-transparent py-2.5 pl-2 pr-1 text-[13px] font-medium text-slate-700 outline-none sm:max-w-[8.5rem]"
                  : "max-w-[7.5rem] min-w-0 shrink truncate rounded-l-xl border-0 bg-transparent py-3 pl-2 pr-1 text-[13px] font-medium outline-none sm:max-w-[8.5rem]"
              }
            >
              {paises.map((c) => (
                <option key={c.code} value={c.code} title={c.name}>
                  {countryCodeToFlagEmoji(c.code)} {c.code} {c.ddi}
                </option>
              ))}
            </select>
            <div className="min-w-0 flex-1 items-stretch gap-0.5 flex">
              <span
                className={juntar(
                  "flex shrink-0 items-center tabular-nums text-[13px] font-semibold",
                  modal ? "text-slate-500" : "text-[#a855f7]",
                )}
              >
                {getDdi(telefoneCountryCode)}
              </span>
              <input
                type="tel"
                autoComplete="tel-national"
                value={telefoneNumero ?? ""}
                disabled={desligado}
                maxLength={Number(PACIENTE_FIELD_MAX.telefoneNumero)}
                onChange={(e) => {
                  onTelefoneNumeroChange(
                    formatPhoneAsYouType(telefoneCountryCode, e.target.value),
                  );
                  clearError?.("telefone");
                }}
                onBlur={onTelefoneBlur}
                placeholder={
                  telefoneCountryCode === "BR" ? "(00) 00000-0000" : "Número"
                }
                className={
                  modal
                    ? "min-w-0 flex-1 rounded-r-lg bg-transparent py-2.5 pr-3 text-[14px] font-medium text-slate-900 outline-none"
                    : "min-w-0 flex-1 rounded-r-[9px] bg-transparent py-3 pr-3 text-[14px] font-medium outline-none"
                }
              />
            </div>
          </div>
          {telefoneInvalido && (
            <p className="font-bold text-red-600 text-[12px]">
              Número inválido para este país
            </p>
          )}
        </Campo>

        <Campo modal={modal} cor="text-[#a855f7]" rotulo="E-mail">
          <Entrada
            tipo="email"
            aparencia={campo("roxo", { erro: Boolean(errors.email) })}
            valor={email}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.email}
            dica="email@exemplo.com"
            aoMudar={(v) => {
              onEmailChange(v);
              clearError?.("email");
            }}
          />
        </Campo>

        <Campo modal={modal} cor="text-[#a855f7]" rotulo="Instagram">
          <Entrada
            aparencia={campo("roxo")}
            valor={instagram}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.instagram}
            dica="@usuario"
            aoMudar={(v) =>
              onInstagramChange(v.slice(0, PACIENTE_FIELD_MAX.instagram))
            }
          />
        </Campo>

        <Campo modal={modal} cor="text-[#a855f7]" rotulo="TikTok">
          <Entrada
            aparencia={campo("roxo")}
            valor={tiktok}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.tiktok}
            dica="@usuario"
            aoMudar={(v) =>
              onTiktokChange(v.slice(0, PACIENTE_FIELD_MAX.tiktok))
            }
          />
        </Campo>
      </Secao>

      <Secao
        modal={modal}
        numero={4}
        titulo="Informações Complementares"
        paleta={PALETA.complementar}
        comErro={false}
      >
        <div className="md:col-span-2">
          <EnderecoFields {...propsEndereco} />
        </div>

        <Campo modal={modal} cor="text-[#f59e0b]" rotulo="Nome da Mãe">
          <Entrada
            aparencia={campo("ambar")}
            valor={nomeMae}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.nomeMae}
            dica="Nome completo"
            aoMudar={onNomeMaeChange}
          />
        </Campo>

        <Campo modal={modal} cor="text-[#f59e0b]" rotulo="Nome do Pai">
          <Entrada
            aparencia={campo("ambar")}
            valor={nomePai}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.nomePai}
            dica="Nome completo"
            aoMudar={onNomePaiChange}
          />
        </Campo>

        <Campo modal={modal} cor="text-[#f59e0b]" rotulo="Indicação" largo>
          <Entrada
            aparencia={campo("ambar")}
            valor={indicacao}
            desligado={desligado}
            limite={PACIENTE_FIELD_MAX.indicacao}
            dica="Quem indicou o paciente?"
            aoMudar={onIndicacaoChange}
          />
        </Campo>
      </Secao>

      <div
        className={
          modal
            ? "flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center"
            : "flex flex-col-reverse items-stretch justify-between gap-3 border-t-[3px] border-[#00a88e]/15 pt-4 sm:flex-row sm:items-center"
        }
      >
        <button
          type="button"
          onClick={onCancel}
          className={
            modal
              ? "flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-[14px] font-semibold text-slate-700 outline-none transition hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
              : "flex w-full items-center justify-center gap-2 rounded-xl border border-app-border bg-white px-6 py-3 text-[14px] font-bold text-[#00a88e] shadow-sm outline-none transition hover:border-[#00a88e] hover:bg-[#e6f7f5] sm:w-auto"
          }
        >
          {readOnly ? "Fechar" : cancelLabel}
        </button>
        {!readOnly && (
          <button
            type="submit"
            disabled={salvando === true}
            className={
              modal
                ? "flex w-full items-center justify-center gap-2 rounded-lg border border-transparent bg-[#00a88e] px-5 py-2.5 text-[14px] font-semibold text-white outline-none transition hover:bg-[#00967f] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                : "flex w-full items-center justify-center gap-2 rounded-xl border border-transparent bg-[#00a88e] px-6 py-3 text-[14px] font-bold text-white shadow-md outline-none transition hover:bg-[#00967f] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            }
          >
            {salvando ? (
              <Loader2 className="w-4 animate-spin h-4" />
            ) : (
              <Save className="h-4 w-4" strokeWidth={2.5} />
            )}
            {rotuloSubmit}
          </button>
        )}
      </div>
    </form>
  );
}
