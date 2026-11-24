// Convite de pessoa para a equipe: formulário, perfil de acesso e criação do acesso.
// A validação, a governança do perfil, a janela de salvar perfil e os passos da criação ficam nos arquivos vizinhos.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useToast } from "../../contexts/useToast.js";
import { useEstadosCivis } from "../../hooks/useEstadosCivis.js";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";
import { COUNTRY_PHONE_CODES, countrySelectDisplayLabel } from "../../data/countryPhoneCodes";
import { formatPhoneAsYouType, formatPhoneForApi, getDdi } from "../../utils/phoneUtils";
import { maskCep, normalizeCepForApi, onlyDigitsCep } from "../../utils/cepUtils";
import { maskCPF } from "../utils/formatters";
import { ROLE_DISPLAY_ORDER, formatCargoLabel } from "./gestaoUsuariosUtils";
import { criarAcessoConvite } from "./criarAcessoConvite";
import { SalvarPerfilModal } from "./SalvarPerfilModal";
import {
  CartaoGovernanca,
  ofertaDePerfis,
  useGovernancaPerfil,
} from "./useGovernancaPerfil";
import {
  CAMPOS_OBRIGATORIOS,
  ID_DO_CAMPO,
  contarPreenchidos,
  validarConvite,
} from "./validacaoConvite";
import PrototypeIcon from "./PrototypeIcon";
import "./equipePrototypeBase.css";
import "./invitePrototype.css";

const FORM_VAZIO = {
  nome: "",
  email: "",
  senha: "",
  cpf: "",
  roleId: "",
  perfilAcessoId: "",
  dataNascimento: "",
  estadoCivilId: "",
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
  especialidades: [],
};

const FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Só o que está visível entra na ordem do Tab (o endereço recolhido fica escondido).
function focaveisDe(raiz) {
  return [...raiz.querySelectorAll(FOCAVEIS)].filter((el) => !el.closest("[hidden]"));
}

function Campo({ id, rotulo, obrigatorio, opcional, erro, cheio, children }) {
  return (
    <div className={`field-group${cheio ? " field-full" : ""}`}>
      <label className="field-label" htmlFor={id}>
        {rotulo}
        {obrigatorio ? (
          <span className="field-req" aria-hidden="true">
            {" *"}
          </span>
        ) : null}
        {opcional ? <span className="field-optional">{" (Opcional)"}</span> : null}
      </label>
      {children}
      {erro ? <p className="field-error-msg">{erro}</p> : null}
    </div>
  );
}

export function InviteModal({
  equipeMembros = [],
  roles = [],
  perfisAcesso = [],
  permissoes = [],
  especialidadesList = [],
  onClose,
  onSuccess,
  fetchHeaders,
  // Recebidos e sem efeito: a casca antiga também os ignorava. O rascunho (initialDraft) morreu junto.
  canEditConfigPerfil: _canEditConfigPerfil = false,
  onEditarPerfilNaAba: _onEditarPerfilNaAba,
  initialDraft: _initialDraft,
}) {
  const toast = useToast();
  const { estadosCivis } = useEstadosCivis();
  const comCabecalhos = useMemo(
    () => fetchHeaders || (async () => ({})),
    [fetchHeaders],
  );
  const gov = useGovernancaPerfil({ permissoes, fetchHeaders: comCabecalhos });
  const { hojeIso } = useAgoraDaClinica(60000);

  const [form, setForm] = useState(FORM_VAZIO);
  const [telefonePais, setTelefonePais] = useState("BR");
  const [telefoneNumero, setTelefoneNumero] = useState("");
  const [tocados, setTocados] = useState({});
  const [enviado, setEnviado] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroCpfServidor, setErroCpfServidor] = useState("");
  const [perfilManual, setPerfilManual] = useState(false);
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [enderecoAberto, setEnderecoAberto] = useState(false);
  const [novoPerfil, setNovoPerfil] = useState(null);

  const dialogoRef = useRef(null);
  const salvarPerfilRef = useRef(null);
  // Segura um segundo envio enquanto o primeiro ainda corre (o botão desabilitado só chega no próximo render).
  const enviandoRef = useRef(false);
  const janelaDoPerfilAberta = novoPerfil !== null;

  const oferta = useMemo(() => ofertaDePerfis(perfisAcesso), [perfisAcesso]);
  const perfilEscolhido =
    oferta.todos.find((p) => String(p.id) === form.perfilAcessoId) || null;
  const cargos = useMemo(() => {
    const posto = (r) => ROLE_DISPLAY_ORDER[String(r.nome ?? "").toUpperCase()] ?? 99;
    return [...roles].sort((a, b) => posto(a) - posto(b));
  }, [roles]);
  const cargoEscolhido = roles.find((r) => String(r.id) === form.roleId) || null;
  const sugerido =
    !!perfilEscolhido &&
    !perfilManual &&
    String(cargoEscolhido?.perfilAcessoPadraoId ?? "") === form.perfilAcessoId;

  const erros = useMemo(
    () =>
      validarConvite({ form, telefonePais, telefoneNumero, hojeIso, equipeMembros, erroCpfServidor }),
    [form, telefonePais, telefoneNumero, hojeIso, equipeMembros, erroCpfServidor],
  );
  const preenchidos = contarPreenchidos(erros);
  const porcentagem = Math.round((preenchidos / CAMPOS_OBRIGATORIOS.length) * 100);
  const erroVisivel = (campo) => (tocados[campo] || enviado ? erros[campo] : "");
  const classeErro = (campo) => (erroVisivel(campo) ? " has-error" : "");

  const tocar = (campo) => setTocados((t) => (t[campo] ? t : { ...t, [campo]: true }));
  const mudar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  // Ao abrir: guarda o foco de quem chamou, trava a rolagem e foca a janela; ao fechar, devolve os dois.
  useEffect(() => {
    const anterior = document.activeElement;
    const rolagemAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogoRef.current?.focus();
    return () => {
      document.body.style.overflow = rolagemAnterior;
      anterior?.focus?.();
    };
  }, []);

  // Fechar o convite também recolhe o módulo aberto.
  function fechar() {
    gov.recolherModulo();
    onClose?.();
  }

  // Escape fecha só a camada de cima; Tab fica preso na camada de cima.
  useEffect(() => {
    function aoTeclar(e) {
      if (e.key === "Escape") {
        if (janelaDoPerfilAberta) setNovoPerfil(null);
        else if (seletorAberto) setSeletorAberto(false);
        else fechar();
        return;
      }
      if (e.key !== "Tab") return;
      const camada = janelaDoPerfilAberta ? salvarPerfilRef.current : dialogoRef.current;
      if (!camada) return;
      const itens = focaveisDe(camada);
      if (!itens.length) return;
      const ativo = document.activeElement;
      const dentro = camada.contains(ativo) && ativo !== camada;
      if (e.shiftKey && (!dentro || ativo === itens[0])) {
        e.preventDefault();
        itens[itens.length - 1].focus();
      } else if (!e.shiftKey && (!dentro || ativo === itens[itens.length - 1])) {
        e.preventDefault();
        itens[0].focus();
      }
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [janelaDoPerfilAberta, seletorAberto, onClose]);

  function escolherPerfil(perfilId) {
    mudar("perfilAcessoId", perfilId);
    setPerfilManual(perfilId !== "");
    setSeletorAberto(false);
    tocar("perfilAcessoId");
    gov.carregar(perfilId);
  }

  // Trocar o cargo sugere o perfil padrão dele, a menos que o perfil já tenha sido escolhido à mão.
  function trocarCargo(roleId) {
    tocar("roleId");
    if (perfilManual) {
      mudar("roleId", roleId);
      return;
    }
    const padrao = roles.find((r) => String(r.id) === roleId)?.perfilAcessoPadraoId;
    const sugestao = oferta.todos.find(
      (p) => padrao != null && String(p.id) === String(padrao) && p.ativo !== false,
    );
    const perfilAcessoId = sugestao ? String(sugestao.id) : "";
    setForm((f) => ({ ...f, roleId, perfilAcessoId }));
    gov.carregar(perfilAcessoId);
  }

  function trocarCpf(valor) {
    mudar("cpf", maskCPF(valor));
    setErroCpfServidor("");
  }

  function trocarPais(pais) {
    setTelefonePais(pais);
    setTelefoneNumero((n) => formatPhoneAsYouType(pais, n));
  }

  function alternarEspecialidade(id) {
    setForm((f) => ({
      ...f,
      especialidades: f.especialidades.includes(id)
        ? f.especialidades.filter((x) => x !== id)
        : [...f.especialidades, id],
    }));
  }

  async function buscarCep(cep8) {
    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${cep8}/json/`);
      const achado = await resposta.json();
      if (achado.erro) return;
      setForm((f) =>
        f.cep !== cep8
          ? f
          : {
              ...f,
              logradouro: achado.logradouro || "",
              bairro: achado.bairro || "",
              cidade: achado.localidade || "",
              uf: achado.uf || "",
            },
      );
      document.getElementById("invite-numero")?.focus();
    } catch (e) {
      console.error("Falha ao consultar o CEP", e);
    }
  }

  function trocarCep(valor) {
    const digitos = onlyDigitsCep(valor);
    mudar("cep", digitos);
    if (digitos.length === 8) buscarCep(digitos);
  }

  function focarCampo(campo) {
    const id = ID_DO_CAMPO[campo];
    const alvo = id
      ? document.getElementById(id)
      : document.getElementById("emptyProfileBtn") ||
        document.querySelector(".btn-change-profile");
    alvo?.focus();
  }

  function dadosDoConvite() {
    return {
      nome: form.nome.trim(),
      email: form.email.trim(),
      senha: form.senha,
      cpf: form.cpf,
      dataNascimento: form.dataNascimento,
      estadoCivilId: form.estadoCivilId,
      telefone: formatPhoneForApi(telefonePais, telefoneNumero),
      cep: normalizeCepForApi(form.cep),
      logradouro: form.logradouro,
      numero: form.numero,
      complemento: form.complemento,
      bairro: form.bairro,
      cidade: form.cidade,
      uf: form.uf,
      especialidades: form.especialidades,
      roleId: form.roleId,
    };
  }

  // Falha que não é o CPF repetido: toast e erro sobem (ver criarAcessoConvite).
  async function criarAcesso(perfilAcessoId) {
    enviandoRef.current = true;
    setSalvando(true);
    try {
      const { cpfRepetido } = await criarAcessoConvite({
        dados: dadosDoConvite(),
        perfilAcessoId,
        toast,
      });
      if (cpfRepetido) {
        setErroCpfServidor(cpfRepetido);
        tocar("cpf");
        focarCampo("cpf");
        toast.error(cpfRepetido);
        return;
      }
      toast.success("Acesso criado com sucesso!");
      onSuccess?.();
    } finally {
      enviandoRef.current = false;
      setSalvando(false);
    }
  }

  function abrirSalvarPerfil() {
    const cargo = formatCargoLabel(cargoEscolhido?.nome);
    setNovoPerfil({
      nome: `${cargo || perfilEscolhido?.nome || ""} Personalizado`,
      descricao: `Perfil personalizado na clínica com base em ${perfilEscolhido?.nome ?? ""} (${gov.marcados.length} funções liberadas).`,
    });
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (enviandoRef.current) return;
    setEnviado(true);
    const primeiro = CAMPOS_OBRIGATORIOS.find((c) => erros[c]);
    if (primeiro) {
      focarCampo(primeiro);
      toast.error(erros[primeiro]);
      return;
    }
    if (gov.customizado) {
      abrirSalvarPerfil();
      return;
    }
    // Sem try/catch de propósito, como sempre foi: falha do passo 1, 2 ou 3 vira rejeição solta (🔴 herdado).
    await criarAcesso(form.perfilAcessoId);
  }

  function restaurarPermissoes() {
    gov.restaurar();
    toast.success("Permissões restauradas para o modelo base.");
  }

  const bloqueado = salvando || gov.carregando || gov.erro;
  const paises = [
    COUNTRY_PHONE_CODES.find((c) => c.code === "BR"),
    ...COUNTRY_PHONE_CODES.filter((c) => c.code !== "BR"),
  ].filter(Boolean);

  return createPortal(
    <div className="prototype-equipe prototype-invite">
      <div className="modal-backdrop-animate">
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={fechar}
          style={{ position: "absolute", inset: 0, padding: 0, border: 0, background: "transparent", cursor: "default" }}
        />
        <form
          ref={dialogoRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-titulo"
          aria-describedby="invite-descricao"
          tabIndex={-1}
          noValidate
          className="invite-dialog"
          onSubmit={enviar}
        >
          <div className="invite-head">
            <span className="head-icon">
              <PrototypeIcon name="uplus" size="l" />
            </span>
            <div className="head-info">
              <h2 id="invite-titulo" className="invite-heading">
                Convidar pessoa
              </h2>
              <p id="invite-descricao" style={{ margin: 0 }}>
                Adicione alguém à equipe e configure suas informações de acesso.
              </p>
            </div>
            <button
              type="button"
              className="invite-close"
              aria-label="Fechar convite"
              onClick={fechar}
            >
              <PrototypeIcon name="x" />
            </button>
          </div>

          <div className="invite-scroll">
            <div className="required-progress-card">
              <div className="required-progress-header">
                <span className="required-progress-text">
                  <PrototypeIcon name="check" size="s" />
                  {`${preenchidos} de ${CAMPOS_OBRIGATORIOS.length} campos obrigatórios preenchidos`}
                </span>
                <span className="required-legend">* Campos obrigatórios</span>
              </div>
              <div
                className="required-progress-track"
                role="progressbar"
                aria-label="Campos obrigatórios preenchidos"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={porcentagem}
              >
                <div className="required-progress-bar" style={{ width: `${porcentagem}%` }} />
              </div>
            </div>

            <section>
              <div className="section-title-wrap">
                <h3 className="section-title">
                  <PrototypeIcon name="users" />
                  Informações Pessoais e de Acesso
                </h3>
                <p className="section-subtitle">
                  Dados de identificação e a senha com que a pessoa entra pela primeira vez.
                </p>
              </div>
              <div className="fields-grid">
                <Campo id="invite-nome" rotulo="Nome Completo" obrigatorio erro={erroVisivel("nome")}>
                  <input
                    id="invite-nome"
                    type="text"
                    aria-label="Nome Completo"
                    className={`input-control${classeErro("nome")}`}
                    value={form.nome}
                    onChange={(e) => mudar("nome", e.target.value)}
                    onBlur={() => tocar("nome")}
                    autoComplete="off"
                  />
                </Campo>
                <Campo id="invite-email" rotulo="E-mail" obrigatorio erro={erroVisivel("email")}>
                  <input
                    id="invite-email"
                    type="email"
                    aria-label="E-mail"
                    className={`input-control${classeErro("email")}`}
                    value={form.email}
                    onChange={(e) => mudar("email", e.target.value)}
                    onBlur={() => tocar("email")}
                    autoComplete="off"
                  />
                </Campo>
                <Campo id="invite-cpf" rotulo="CPF" obrigatorio erro={erroVisivel("cpf")}>
                  <input
                    id="invite-cpf"
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    aria-label="CPF"
                    className={`input-control${classeErro("cpf")}`}
                    value={form.cpf}
                    onChange={(e) => trocarCpf(e.target.value)}
                    onBlur={() => tocar("cpf")}
                    placeholder="000.000.000-00"
                  />
                </Campo>
                <Campo id="invite-senha" rotulo="Senha inicial" obrigatorio erro={erroVisivel("senha")}>
                  <div className="password-wrap">
                    <input
                      id="invite-senha"
                      type={mostrarSenha ? "text" : "password"}
                      aria-label="Senha inicial"
                      className={`input-control${classeErro("senha")}`}
                      value={form.senha}
                      onChange={(e) => mudar("senha", e.target.value)}
                      onBlur={() => tocar("senha")}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                      onClick={() => setMostrarSenha((v) => !v)}
                    >
                      {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </Campo>
                <Campo id="invite-data-nascimento" rotulo="Data de Nascimento" obrigatorio erro={erroVisivel("dataNascimento")}>
                  <input
                    id="invite-data-nascimento"
                    type="date"
                    aria-label="Data de Nascimento"
                    className={`input-control${classeErro("dataNascimento")}`}
                    value={form.dataNascimento}
                    onChange={(e) => mudar("dataNascimento", e.target.value)}
                    onBlur={() => tocar("dataNascimento")}
                    min="1900-01-01"
                    max={hojeIso ?? undefined}
                  />
                </Campo>
                <Campo id="invite-estado-civil" rotulo="Estado Civil" obrigatorio erro={erroVisivel("estadoCivil")}>
                  <select
                    id="invite-estado-civil"
                    aria-label="Estado Civil"
                    className={`select-control${classeErro("estadoCivil")}`}
                    value={form.estadoCivilId}
                    onChange={(e) => mudar("estadoCivilId", e.target.value)}
                    onBlur={() => tocar("estadoCivil")}
                  >
                    <option value="">Selecione</option>
                    {estadosCivis.map((ec) => (
                      <option key={ec.id} value={ec.id}>
                        {ec.nome}
                      </option>
                    ))}
                  </select>
                  {estadosCivis.length === 0 ? (
                    <span className="field-optional">Nenhum estado civil cadastrado no sistema.</span>
                  ) : null}
                </Campo>
                <Campo id="invite-telefone" rotulo="Telefone Celular" obrigatorio cheio erro={erroVisivel("telefone")}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <select
                      aria-label="País"
                      className="select-control"
                      style={{ width: 140, flex: "none" }}
                      value={telefonePais}
                      onChange={(e) => trocarPais(e.target.value)}
                    >
                      {paises.map((c) => (
                        <option key={c.code} value={c.code} title={c.name}>
                          {countrySelectDisplayLabel(c)}
                        </option>
                      ))}
                    </select>
                    <span className="field-label" style={{ margin: 0 }}>
                      {getDdi(telefonePais)}
                    </span>
                    <input
                      id="invite-telefone"
                      type="tel"
                      aria-label="Telefone Celular"
                      className={`input-control${classeErro("telefone")}`}
                      style={{ flex: 1, minWidth: 0 }}
                      value={telefoneNumero}
                      onChange={(e) => setTelefoneNumero(formatPhoneAsYouType(telefonePais, e.target.value))}
                      onBlur={() => tocar("telefone")}
                      autoComplete="tel-national"
                      placeholder={telefonePais === "BR" ? "(00) 00000-0000" : "Número"}
                    />
                  </div>
                </Campo>
              </div>
            </section>

            {especialidadesList.length > 0 ? (
              <section>
                <div className="section-title-wrap">
                  <h3 className="section-title">
                    Especialidades Clínicas
                    <span className="field-optional">(Opcional)</span>
                  </h3>
                </div>
                <div className="specialties-grid">
                  {especialidadesList.map((esp) => {
                    const marcada = form.especialidades.includes(esp.id);
                    return (
                      <label key={esp.id} className={`specialty-chip${marcada ? " on" : ""}`}>
                        <input
                          type="checkbox"
                          checked={marcada}
                          onChange={() => alternarEspecialidade(esp.id)}
                        />
                        {esp.nome}
                      </label>
                    );
                  })}
                </div>
              </section>
            ) : null}

            <section>
              <button
                type="button"
                className="btn-change-profile"
                aria-expanded={enderecoAberto}
                aria-controls="invite-endereco"
                onClick={() => setEnderecoAberto((v) => !v)}
              >
                <PrototypeIcon name={enderecoAberto ? "cd" : "cr"} size="s" />
                Endereço (opcional)
                <span className="field-optional">
                  {enderecoAberto ? "Toque para recolher" : "Toque para expandir"}
                </span>
              </button>
              <div
                id="invite-endereco"
                className="address-content"
                hidden={!enderecoAberto}
                style={enderecoAberto ? undefined : { display: "none" }}
              >
                <div className="fields-grid">
                  <Campo id="invite-cep" rotulo="CEP">
                    <input
                      id="invite-cep"
                      type="text"
                      inputMode="numeric"
                      aria-label="CEP"
                      className="input-control"
                      value={maskCep(form.cep)}
                      onChange={(e) => trocarCep(e.target.value)}
                      placeholder="00000-000"
                    />
                  </Campo>
                  <Campo id="invite-logradouro" rotulo="Logradouro">
                    <input
                      id="invite-logradouro"
                      type="text"
                      aria-label="Logradouro"
                      className="input-control"
                      value={form.logradouro}
                      onChange={(e) => mudar("logradouro", e.target.value)}
                    />
                  </Campo>
                  <Campo id="invite-numero" rotulo="Número">
                    <input
                      id="invite-numero"
                      type="text"
                      aria-label="Número"
                      className="input-control"
                      value={form.numero}
                      onChange={(e) => mudar("numero", e.target.value)}
                    />
                  </Campo>
                  <Campo id="invite-complemento" rotulo="Complemento">
                    <input
                      id="invite-complemento"
                      type="text"
                      aria-label="Complemento"
                      className="input-control"
                      value={form.complemento}
                      onChange={(e) => mudar("complemento", e.target.value)}
                    />
                  </Campo>
                  <Campo id="invite-bairro" rotulo="Bairro">
                    <input
                      id="invite-bairro"
                      type="text"
                      aria-label="Bairro"
                      className="input-control"
                      value={form.bairro}
                      onChange={(e) => mudar("bairro", e.target.value)}
                    />
                  </Campo>
                  <Campo id="invite-cidade" rotulo="Cidade">
                    <input
                      id="invite-cidade"
                      type="text"
                      aria-label="Cidade"
                      className="input-control"
                      value={form.cidade}
                      onChange={(e) => mudar("cidade", e.target.value)}
                    />
                  </Campo>
                  <Campo id="invite-uf" rotulo="Estado">
                    <input
                      id="invite-uf"
                      type="text"
                      maxLength={2}
                      aria-label="Estado"
                      className="input-control"
                      value={form.uf}
                      onChange={(e) => mudar("uf", e.target.value.toUpperCase())}
                    />
                  </Campo>
                </div>
              </div>
            </section>

            <div className="section-divider" />

            <section>
              <div className="section-title-wrap">
                <h3 className="section-title">
                  <PrototypeIcon name="ucog" />
                  Cargo e Perfil de Acesso
                </h3>
                <p className="section-subtitle">
                  O cargo é a função na clínica; o perfil define o que a pessoa pode fazer no sistema.
                </p>
              </div>
              <div className="fields-grid">
                <Campo id="invite-cargo" rotulo="Cargo na Clínica" obrigatorio erro={erroVisivel("roleId")}>
                  <select
                    id="invite-cargo"
                    aria-label="Cargo na Clínica"
                    className={`select-control${classeErro("roleId")}`}
                    value={form.roleId}
                    onChange={(e) => trocarCargo(e.target.value)}
                  >
                    <option value="">Selecione</option>
                    {cargos.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {formatCargoLabel(r.nome) || r.nome}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo id="invite-perfil" rotulo="Perfil de acesso" obrigatorio erro={erroVisivel("perfilAcessoId")}>
                  <select
                    id="invite-perfil"
                    aria-label="Perfil de acesso"
                    className={`select-control${classeErro("perfilAcessoId")}`}
                    value={form.perfilAcessoId}
                    onChange={(e) => escolherPerfil(e.target.value)}
                  >
                    <option value="">Selecione</option>
                    {oferta.daClinica.length > 0 ? (
                      <optgroup label="Perfis da sua clínica">
                        {oferta.daClinica.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.nome}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {oferta.modelos.length > 0 ? (
                      <optgroup label="Modelos prontos do sistema">
                        {oferta.modelos.map((p) => (
                          <option key={p.id} value={String(p.id)}>
                            {p.nome}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                </Campo>
              </div>
              <CartaoGovernanca
                gov={gov}
                perfil={perfilEscolhido}
                oferta={oferta}
                seletorAberto={seletorAberto}
                sugerido={sugerido}
                aoAlternarSeletor={() => setSeletorAberto((v) => !v)}
                aoEscolherPerfil={escolherPerfil}
                aoRestaurar={restaurarPermissoes}
              />
            </section>
          </div>

          <div className="invite-foot">
            <span className="foot-hint">
              <PrototypeIcon name="shield" size="s" />
              Você controla o acesso à sua clínica.
            </span>
            <div className="foot-buttons">
              <button type="button" className="invite-footer-button btn-cancel" onClick={fechar}>
                Cancelar
              </button>
              <button type="submit" className="invite-footer-button btn-submit" disabled={bloqueado}>
                {salvando ? (
                  <>
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    Criando...
                  </>
                ) : (
                  <>
                    Criar acesso
                    <PrototypeIcon name="cr" size="s" />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
      {janelaDoPerfilAberta ? (
        <SalvarPerfilModal
          nomeInicial={novoPerfil.nome}
          descricaoInicial={novoPerfil.descricao}
          permissoes={gov.marcados}
          fetchHeaders={comCabecalhos}
          salvando={salvando}
          aoSalvando={setSalvando}
          aoUsarPerfil={(perfil) => criarAcesso(String(perfil.id))}
          aoFechar={() => setNovoPerfil(null)}
          painelRef={salvarPerfilRef}
          toast={toast}
        />
      ) : null}
    </div>,
    document.body,
  );
}
