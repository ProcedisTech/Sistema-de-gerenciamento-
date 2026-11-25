// Convite de pessoa para a equipe: formulário, perfil de acesso e criação do acesso.
// A validação, a governança do perfil, a janela de salvar perfil e os passos da criação ficam nos arquivos vizinhos.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useToast } from "../../contexts/useToast.js";
import { useEstadosCivis } from "../../hooks/useEstadosCivis.js";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";
import {
  COUNTRY_PHONE_CODES,
  countrySelectDisplayLabel,
} from "../../data/countryPhoneCodes";
import {
  formatPhoneAsYouType,
  formatPhoneForApi,
  getDdi,
} from "../../utils/phoneUtils";
import {
  maskCep,
  normalizeCepForApi,
  onlyDigitsCep,
} from "../../utils/cepUtils";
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

const DADOS_INICIAIS = {
  ...Object.fromEntries(
    ["nome", "email", "senha", "cpf", "roleId", "perfilAcessoId"].map((c) => [
      c,
      "",
    ]),
  ),
  ...Object.fromEntries(
    ["dataNascimento", "estadoCivilId", "cep", "logradouro", "numero"].map(
      (c) => [c, ""],
    ),
  ),
  ...Object.fromEntries(
    ["complemento", "bairro", "cidade", "uf"].map((c) => [c, ""]),
  ),
  especialidades: [],
};

// Campos do endereço que seguem o mesmo molde (o CEP tem máscara e busca, por isso fica de fora).
const CAMPOS_ENDERECO = [
  { chave: "logradouro", rotulo: "Logradouro" },
  { chave: "numero", rotulo: "Número" },
  { chave: "complemento", rotulo: "Complemento" },
  { chave: "bairro", rotulo: "Bairro" },
  { chave: "cidade", rotulo: "Cidade" },
  { chave: "uf", rotulo: "Estado", maxLength: 2, maiusculas: true },
];

const SELETOR_FOCAVEL =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Só o que está visível entra na ordem do Tab (o endereço recolhido fica escondido).
function itensDoTab(raiz) {
  return [...raiz.querySelectorAll(SELETOR_FOCAVEL)].filter(
    (el) => !el.closest("[hidden]"),
  );
}

const ANEL_BOTAO =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

// Em tela de toque (< 1024px ou ponteiro grosso): caixa mais alta e fonte 16px (evita o zoom do iOS).
const CAIXA_BASE =
  "h-10 rounded-[10px] border px-3 text-[13.5px] text-app-ink focus:[outline:none] focus:ring-[3px] focus:ring-app-accent/[.12] toque:h-11 toque:text-base";

function aparenciaDaCaixa(invalido) {
  return invalido
    ? "border-red-500 bg-[#FFFAFA]"
    : "border-slate-200 bg-white focus:border-app-accent";
}

function Entrada({ invalido = false, className = "w-full", ...resto }) {
  return (
    <input
      {...resto}
      data-invalido={invalido ? "true" : undefined}
      className={`${CAIXA_BASE} leading-[1.45] ${aparenciaDaCaixa(invalido)} ${className}`}
    />
  );
}

function Selecao({
  invalido = false,
  className = "w-full",
  children,
  ...resto
}) {
  return (
    <select
      {...resto}
      data-invalido={invalido ? "true" : undefined}
      className={`${CAIXA_BASE} leading-[normal] ${aparenciaDaCaixa(invalido)} ${className}`}
    >
      {children}
    </select>
  );
}

const TEXTO_OPCIONAL = "text-xs font-normal leading-[1.45] text-slate-400";

function GrupoCampo({
  id,
  rotulo,
  obrigatorio,
  opcional,
  erro,
  largo,
  children,
}) {
  return (
    <div className={`flex flex-col ${largo ? "min-[769px]:col-span-2" : ""}`}>
      <label
        className="mb-[5px] block text-[13px] font-semibold leading-[1.45] text-slate-800"
        htmlFor={id}
      >
        {rotulo}
        {obrigatorio ? (
          <span className="text-red-500" aria-hidden="true">
            {" *"}
          </span>
        ) : null}
        {opcional ? (
          <span className={TEXTO_OPCIONAL}>{" (Opcional)"}</span>
        ) : null}
      </label>
      {children}
      {erro ? (
        <p className="mt-1 text-xs leading-[1.45] text-red-500">{erro}</p>
      ) : null}
    </div>
  );
}

function GradeDeCampos({ children }) {
  return (
    <div className="grid grid-cols-1 gap-[14px] min-[769px]:grid-cols-2">
      {children}
    </div>
  );
}

function CabecalhoDaSecao({ icone, titulo, subtitulo, children }) {
  return (
    <div className="mb-3">
      <h3 className="flex items-center gap-2 text-[15px] font-bold leading-[1.45] text-app-ink">
        {icone ? <PrototypeIcon name={icone} /> : null}
        {titulo}
        {children}
      </h3>
      {subtitulo ? (
        <p className="mt-0.5 text-[13px] leading-[1.45] text-slate-500">
          {subtitulo}
        </p>
      ) : null}
    </div>
  );
}

function Cabecalho({ aoFechar }) {
  return (
    <div className="flex items-center gap-[14px] border-b border-slate-200 px-4 py-[18px] min-[769px]:px-[26px]">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#E6F6F2] text-[#007F6B]">
        <PrototypeIcon name="uplus" size="l" />
      </span>
      <div className="min-w-0 flex-1 text-[13px] leading-[1.45] text-slate-500">
        <h2
          id="invite-titulo"
          className="text-xl font-extrabold leading-6 text-app-ink"
        >
          Convidar pessoa
        </h2>
        <p id="invite-descricao" className="m-0">
          Adicione alguém à equipe e configure suas informações de acesso.
        </p>
      </div>
      <button
        type="button"
        className={`grid size-9 shrink-0 place-items-center rounded-[10px] border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-app-ink ${ANEL_BOTAO}`}
        aria-label="Fechar convite"
        onClick={aoFechar}
      >
        <PrototypeIcon name="x" />
      </button>
    </div>
  );
}

function CartaoProgresso({ preenchidos, total, porcentagem }) {
  return (
    <div className="rounded-xl border border-app-accent/[.22] bg-[#F2FBF9] px-[14px] py-[10px]">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-[1.45] text-slate-800">
          <PrototypeIcon name="check" size="s" />
          {`${preenchidos} de ${total} campos obrigatórios preenchidos`}
        </span>
        <span className="text-xs leading-[1.45] text-slate-500">
          * Campos obrigatórios
        </span>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-app-accent/[.16]"
        role="progressbar"
        aria-label="Campos obrigatórios preenchidos"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentagem}
      >
        <div
          className="h-1.5 rounded-full bg-app-accent transition-[width] duration-[250ms]"
          style={{ width: `${porcentagem}%` }}
        />
      </div>
    </div>
  );
}

const BOTAO_RODAPE =
  "flex h-10 items-center justify-center gap-1.5 rounded-[10px] border px-5 text-[14px] leading-[1.45] toque:h-11";

function Rodape({ aoCancelar, gravando, bloqueado }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-4 min-[769px]:px-[26px]">
      <span className="flex items-center gap-1.5 text-xs leading-[1.45] text-slate-500">
        <PrototypeIcon name="shield" size="s" />
        Você controla o acesso à sua clínica.
      </span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          className={`${BOTAO_RODAPE} border-slate-200 bg-white font-semibold text-slate-800 hover:bg-slate-100 ${ANEL_BOTAO}`}
          onClick={aoCancelar}
        >
          Cancelar
        </button>
        <button
          type="submit"
          className={`${BOTAO_RODAPE} border-app-accent bg-app-accent font-bold text-white enabled:hover:bg-[#00977F] disabled:cursor-not-allowed disabled:opacity-60 ${ANEL_BOTAO}`}
          disabled={bloqueado}
        >
          {gravando ? (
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
  );
}

export function InviteModal({
  equipeMembros: membros = [],
  roles: cargosRecebidos = [],
  perfisAcesso: perfisRecebidos = [],
  permissoes: permissoesDoUsuario,
  especialidadesList: listaEspecialidades = [],
  onClose: fecharModal,
  onSuccess: aoConcluir,
  fetchHeaders: obterCabecalhos,
  // Recebidos e sem efeito: a casca antiga também os ignorava. O rascunho (initialDraft) morreu junto.
  canEditConfigPerfil: _canEditConfigPerfil = false,
  onEditarPerfilNaAba: _onEditarPerfilNaAba,
  initialDraft: _initialDraft,
}) {
  const toast = useToast();
  const { estadosCivis } = useEstadosCivis();
  const cabecalhosDaApi = useMemo(
    () => obterCabecalhos || (async () => ({})),
    [obterCabecalhos],
  );
  const gov = useGovernancaPerfil({
    permissoes: permissoesDoUsuario,
    fetchHeaders: cabecalhosDaApi,
  });
  const { hojeIso } = useAgoraDaClinica(60000);

  const [dados, setDados] = useState(DADOS_INICIAIS);
  const [paisTel, setPaisTel] = useState("BR");
  const [numeroTel, setNumeroTel] = useState("");
  const [visitados, setVisitados] = useState({});
  const [tentouEnviar, setTentouEnviar] = useState(false);
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [cpfDuplicado, setCpfDuplicado] = useState("");
  const [perfilEscolhidoNaMao, setPerfilEscolhidoNaMao] = useState(false);
  const [seletorVisivel, setSeletorVisivel] = useState(false);
  const [enderecoVisivel, setEnderecoVisivel] = useState(false);
  const [propostaPerfil, setPropostaPerfil] = useState(null);

  const caixaRef = useRef(null);
  // Entrada: nasce transparente e, um quadro depois, a troca de estado dispara a transição.
  const [entrou, setEntrou] = useState(false);
  useEffect(() => {
    const quadro = requestAnimationFrame(() => setEntrou(true));
    return () => cancelAnimationFrame(quadro);
  }, []);
  const painelPerfilRef = useRef(null);
  // Segura um segundo envio enquanto o primeiro ainda corre (o botão desabilitado só chega no próximo render).
  const emVooRef = useRef(false);
  const janelaDoPerfilAberta = propostaPerfil !== null;

  const oferta = useMemo(
    () => ofertaDePerfis(perfisRecebidos),
    [perfisRecebidos],
  );
  const perfilEscolhido =
    oferta.todos.find((p) => String(p.id) === dados.perfilAcessoId) || null;
  const cargos = useMemo(() => {
    const posicao = (r) =>
      ROLE_DISPLAY_ORDER[String(r.nome ?? "").toUpperCase()] ?? 99;
    return [...cargosRecebidos].sort((a, b) => posicao(a) - posicao(b));
  }, [cargosRecebidos]);
  const cargoEscolhido =
    cargosRecebidos.find((r) => String(r.id) === dados.roleId) || null;
  const sugerido =
    !!perfilEscolhido &&
    !perfilEscolhidoNaMao &&
    String(cargoEscolhido?.perfilAcessoPadraoId ?? "") === dados.perfilAcessoId;

  const erros = useMemo(
    () =>
      validarConvite({
        form: dados,
        telefonePais: paisTel,
        telefoneNumero: numeroTel,
        hojeIso,
        equipeMembros: membros,
        erroCpfServidor: cpfDuplicado,
      }),
    [dados, paisTel, numeroTel, hojeIso, membros, cpfDuplicado],
  );
  const preenchidos = contarPreenchidos(erros);
  const porcentagem = Math.round(
    (preenchidos / CAMPOS_OBRIGATORIOS.length) * 100,
  );
  const erroDe = (campo) =>
    visitados[campo] || tentouEnviar ? erros[campo] : "";

  const marcarVisitado = (campo) =>
    setVisitados((v) => (v[campo] ? v : { ...v, [campo]: true }));
  const definir = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }));

  // Ao abrir: guarda o foco de quem chamou, trava a rolagem e foca a janela; ao fechar, devolve os dois.
  useEffect(() => {
    const focoAnterior = document.activeElement;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caixaRef.current?.focus();
    return () => {
      document.body.style.overflow = overflowAnterior;
      focoAnterior?.focus?.();
    };
  }, []);

  // Fechar o convite também recolhe o módulo aberto.
  function encerrar() {
    gov.recolherModulo();
    fecharModal?.();
  }

  // Escape fecha só a camada de cima; Tab fica preso na camada de cima.
  useEffect(() => {
    function aoPressionar(e) {
      if (e.key === "Escape") {
        if (janelaDoPerfilAberta) setPropostaPerfil(null);
        else if (seletorVisivel) setSeletorVisivel(false);
        else encerrar();
        return;
      }
      if (e.key !== "Tab") return;
      const topo = janelaDoPerfilAberta
        ? painelPerfilRef.current
        : caixaRef.current;
      if (!topo) return;
      const ordem = itensDoTab(topo);
      if (!ordem.length) return;
      const ativo = document.activeElement;
      const estaDentro = topo.contains(ativo) && ativo !== topo;
      if (e.shiftKey && (!estaDentro || ativo === ordem[0])) {
        e.preventDefault();
        ordem[ordem.length - 1].focus();
      } else if (
        !e.shiftKey &&
        (!estaDentro || ativo === ordem[ordem.length - 1])
      ) {
        e.preventDefault();
        ordem[0].focus();
      }
    }
    document.addEventListener("keydown", aoPressionar);
    return () => document.removeEventListener("keydown", aoPressionar);
  }, [janelaDoPerfilAberta, seletorVisivel, fecharModal]);

  function escolherPerfil(perfilId) {
    definir("perfilAcessoId", perfilId);
    setPerfilEscolhidoNaMao(perfilId !== "");
    setSeletorVisivel(false);
    marcarVisitado("perfilAcessoId");
    gov.carregar(perfilId);
  }

  // Trocar o cargo sugere o perfil padrão dele, a menos que o perfil já tenha sido escolhido à mão.
  function trocarCargo(roleId) {
    marcarVisitado("roleId");
    if (perfilEscolhidoNaMao) {
      definir("roleId", roleId);
      return;
    }
    const padraoId = cargosRecebidos.find(
      (r) => String(r.id) === roleId,
    )?.perfilAcessoPadraoId;
    const sugestao = oferta.todos.find(
      (p) =>
        padraoId != null &&
        String(p.id) === String(padraoId) &&
        p.ativo !== false,
    );
    const perfilAcessoId = sugestao ? String(sugestao.id) : "";
    setDados((d) => ({ ...d, roleId, perfilAcessoId }));
    gov.carregar(perfilAcessoId);
  }

  function trocarCpf(valor) {
    definir("cpf", maskCPF(valor));
    setCpfDuplicado("");
  }

  function trocarPais(pais) {
    setPaisTel(pais);
    setNumeroTel((n) => formatPhoneAsYouType(pais, n));
  }

  function alternarEspecialidade(id) {
    setDados((d) => ({
      ...d,
      especialidades: d.especialidades.includes(id)
        ? d.especialidades.filter((x) => x !== id)
        : [...d.especialidades, id],
    }));
  }

  async function preencherPeloCep(cep8) {
    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${cep8}/json/`);
      const achado = await resposta.json();
      if (achado.erro) return;
      setDados((d) =>
        d.cep !== cep8
          ? d
          : {
              ...d,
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
    definir("cep", digitos);
    if (digitos.length === 8) preencherPeloCep(digitos);
  }

  function focarNoCampo(campo) {
    const id = ID_DO_CAMPO[campo];
    const alvo = id
      ? document.getElementById(id)
      : document.getElementById("emptyProfileBtn") ||
        document.querySelector(".btn-change-profile");
    alvo?.focus();
  }

  function montarPayload() {
    return {
      nome: dados.nome.trim(),
      email: dados.email.trim(),
      senha: dados.senha,
      cpf: dados.cpf,
      dataNascimento: dados.dataNascimento,
      estadoCivilId: dados.estadoCivilId,
      telefone: formatPhoneForApi(paisTel, numeroTel),
      cep: normalizeCepForApi(dados.cep),
      logradouro: dados.logradouro,
      numero: dados.numero,
      complemento: dados.complemento,
      bairro: dados.bairro,
      cidade: dados.cidade,
      uf: dados.uf,
      especialidades: dados.especialidades,
      roleId: dados.roleId,
    };
  }

  // Falha que não é o CPF repetido: toast e erro sobem (ver criarAcessoConvite).
  async function gravarAcesso(perfilAcessoId) {
    emVooRef.current = true;
    setGravando(true);
    try {
      const { cpfRepetido } = await criarAcessoConvite({
        dados: montarPayload(),
        perfilAcessoId,
        toast,
      });
      if (cpfRepetido) {
        setCpfDuplicado(cpfRepetido);
        marcarVisitado("cpf");
        focarNoCampo("cpf");
        toast.error(cpfRepetido);
        return;
      }
      toast.success("Acesso criado com sucesso!");
      aoConcluir?.();
    } finally {
      emVooRef.current = false;
      setGravando(false);
    }
  }

  function proporPerfilPersonalizado() {
    const cargo = formatCargoLabel(cargoEscolhido?.nome);
    setPropostaPerfil({
      nome: `${cargo || perfilEscolhido?.nome || ""} Personalizado`,
      descricao: `Perfil personalizado na clínica com base em ${perfilEscolhido?.nome ?? ""} (${gov.marcados.length} funções liberadas).`,
    });
  }

  async function aoEnviar(evento) {
    evento.preventDefault();
    if (emVooRef.current) return;
    setTentouEnviar(true);
    const primeiroComErro = CAMPOS_OBRIGATORIOS.find((c) => erros[c]);
    if (primeiroComErro) {
      focarNoCampo(primeiroComErro);
      toast.error(erros[primeiroComErro]);
      return;
    }
    if (gov.customizado) {
      proporPerfilPersonalizado();
      return;
    }
    // Sem try/catch de propósito, como sempre foi: falha do passo 1, 2 ou 3 vira rejeição solta (🔴 herdado).
    await gravarAcesso(dados.perfilAcessoId);
  }

  function restaurarPermissoes() {
    gov.restaurar();
    toast.success("Permissões restauradas para o modelo base.");
  }

  const bloqueado = gravando || gov.carregando || gov.erro;
  const paises = [
    COUNTRY_PHONE_CODES.find((c) => c.code === "BR"),
    ...COUNTRY_PHONE_CODES.filter((c) => c.code !== "BR"),
  ].filter(Boolean);

  return createPortal(
    <div className="font-sans text-[14px] leading-[1.45] text-app-ink">
      <div
        className={`fixed inset-0 z-[70] grid grid-cols-1 items-center bg-app-ink/55 p-4 backdrop-blur-[3px] transition-opacity duration-200 ease-[cubic-bezier(0,0,0.58,1)] ${entrou ? "opacity-100" : "opacity-0"}`}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={encerrar}
          className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
        />
        <form
          ref={caixaRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-titulo"
          aria-describedby="invite-descricao"
          tabIndex={-1}
          noValidate
          className={`relative z-[71] flex max-h-[90vh] w-full max-w-[930px] flex-col justify-self-center overflow-hidden rounded-[20px] bg-white font-sans text-[14px] leading-[1.45] text-app-ink shadow-[0_30px_80px_0_rgba(15,23,42,0.3)] transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0,0,0.58,1)] ${entrou ? "scale-100 opacity-100" : "scale-[.96] opacity-0"}`}
          onSubmit={aoEnviar}
        >
          <Cabecalho aoFechar={encerrar} />

          <div className="flex flex-1 flex-col gap-[18px] overflow-auto px-4 py-[18px] min-[769px]:px-[26px] min-[769px]:py-[22px]">
            <CartaoProgresso
              preenchidos={preenchidos}
              total={CAMPOS_OBRIGATORIOS.length}
              porcentagem={porcentagem}
            />

            <section>
              <CabecalhoDaSecao
                icone="users"
                titulo="Informações Pessoais e de Acesso"
                subtitulo="Dados de identificação e a senha com que a pessoa entra pela primeira vez."
              />
              <GradeDeCampos>
                <GrupoCampo
                  id="invite-nome"
                  rotulo="Nome Completo"
                  obrigatorio
                  erro={erroDe("nome")}
                >
                  <Entrada
                    id="invite-nome"
                    type="text"
                    aria-label="Nome Completo"
                    invalido={!!erroDe("nome")}
                    value={dados.nome}
                    onChange={(e) => definir("nome", e.target.value)}
                    onBlur={() => marcarVisitado("nome")}
                    autoComplete="off"
                  />
                </GrupoCampo>
                <GrupoCampo
                  id="invite-email"
                  rotulo="E-mail"
                  obrigatorio
                  erro={erroDe("email")}
                >
                  <Entrada
                    id="invite-email"
                    type="email"
                    aria-label="E-mail"
                    invalido={!!erroDe("email")}
                    value={dados.email}
                    onChange={(e) => definir("email", e.target.value)}
                    onBlur={() => marcarVisitado("email")}
                    autoComplete="off"
                  />
                </GrupoCampo>
                <GrupoCampo
                  id="invite-cpf"
                  rotulo="CPF"
                  obrigatorio
                  erro={erroDe("cpf")}
                >
                  <Entrada
                    id="invite-cpf"
                    type="text"
                    inputMode="numeric"
                    maxLength={14}
                    aria-label="CPF"
                    invalido={!!erroDe("cpf")}
                    value={dados.cpf}
                    onChange={(e) => trocarCpf(e.target.value)}
                    onBlur={() => marcarVisitado("cpf")}
                    placeholder="000.000.000-00"
                  />
                </GrupoCampo>
                <GrupoCampo
                  id="invite-senha"
                  rotulo="Senha inicial"
                  obrigatorio
                  erro={erroDe("senha")}
                >
                  <div className="relative">
                    <Entrada
                      id="invite-senha"
                      type={senhaVisivel ? "text" : "password"}
                      aria-label="Senha inicial"
                      className="w-full pl-3 pr-11"
                      invalido={!!erroDe("senha")}
                      value={dados.senha}
                      onChange={(e) => definir("senha", e.target.value)}
                      onBlur={() => marcarVisitado("senha")}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className={`absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-app-ink ${ANEL_BOTAO}`}
                      aria-label={
                        senhaVisivel ? "Ocultar senha" : "Mostrar senha"
                      }
                      onClick={() => setSenhaVisivel((v) => !v)}
                    >
                      {senhaVisivel ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </GrupoCampo>
                <GrupoCampo
                  id="invite-data-nascimento"
                  rotulo="Data de Nascimento"
                  obrigatorio
                  erro={erroDe("dataNascimento")}
                >
                  <Entrada
                    id="invite-data-nascimento"
                    type="date"
                    aria-label="Data de Nascimento"
                    invalido={!!erroDe("dataNascimento")}
                    value={dados.dataNascimento}
                    onChange={(e) => definir("dataNascimento", e.target.value)}
                    onBlur={() => marcarVisitado("dataNascimento")}
                    min="1900-01-01"
                    max={hojeIso ?? undefined}
                  />
                </GrupoCampo>
                <GrupoCampo
                  id="invite-estado-civil"
                  rotulo="Estado Civil"
                  obrigatorio
                  erro={erroDe("estadoCivil")}
                >
                  <Selecao
                    id="invite-estado-civil"
                    aria-label="Estado Civil"
                    invalido={!!erroDe("estadoCivil")}
                    value={dados.estadoCivilId}
                    onChange={(e) => definir("estadoCivilId", e.target.value)}
                    onBlur={() => marcarVisitado("estadoCivil")}
                  >
                    <option value="">Selecione</option>
                    {estadosCivis.map((ec) => (
                      <option key={ec.id} value={ec.id}>
                        {ec.nome}
                      </option>
                    ))}
                  </Selecao>
                  {estadosCivis.length === 0 ? (
                    <span className={TEXTO_OPCIONAL}>
                      Nenhum estado civil cadastrado no sistema.
                    </span>
                  ) : null}
                </GrupoCampo>
                <GrupoCampo
                  id="invite-telefone"
                  rotulo="Telefone Celular"
                  obrigatorio
                  largo
                  erro={erroDe("telefone")}
                >
                  <div className="flex items-center gap-2">
                    <Selecao
                      aria-label="País"
                      className="w-[140px] flex-none"
                      value={paisTel}
                      onChange={(e) => trocarPais(e.target.value)}
                    >
                      {paises.map((c) => (
                        <option key={c.code} value={c.code} title={c.name}>
                          {countrySelectDisplayLabel(c)}
                        </option>
                      ))}
                    </Selecao>
                    <span className="m-0 text-[13px] font-semibold leading-[1.45] text-slate-800">
                      {getDdi(paisTel)}
                    </span>
                    <Entrada
                      id="invite-telefone"
                      type="tel"
                      aria-label="Telefone Celular"
                      className="min-w-0 flex-1"
                      invalido={!!erroDe("telefone")}
                      value={numeroTel}
                      onChange={(e) =>
                        setNumeroTel(
                          formatPhoneAsYouType(paisTel, e.target.value),
                        )
                      }
                      onBlur={() => marcarVisitado("telefone")}
                      autoComplete="tel-national"
                      placeholder={
                        paisTel === "BR" ? "(00) 00000-0000" : "Número"
                      }
                    />
                  </div>
                </GrupoCampo>
              </GradeDeCampos>
            </section>

            {listaEspecialidades.length > 0 ? (
              <section>
                <CabecalhoDaSecao titulo="Especialidades Clínicas">
                  <span className={TEXTO_OPCIONAL}>(Opcional)</span>
                </CabecalhoDaSecao>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
                  {listaEspecialidades.map((esp) => {
                    const marcada = dados.especialidades.includes(esp.id);
                    return (
                      <label
                        key={esp.id}
                        className={`flex min-h-10 cursor-pointer toque:min-h-11 items-center gap-2 rounded-[10px] border px-3 py-2 text-[12.5px] font-semibold leading-[1.45] ${marcada ? "border-app-accent bg-[#E6F6F2] text-[#007F6B]" : "border-slate-200 bg-[#F5F8FA] text-app-ink"}`}
                      >
                        <input
                          type="checkbox"
                          className="accent-app-accent"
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
                className={`inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 text-[12.5px] font-semibold leading-[1.45] text-slate-800 hover:border-app-accent hover:text-[#007F6B] ${ANEL_BOTAO}`}
                aria-expanded={enderecoVisivel}
                aria-controls="invite-endereco"
                onClick={() => setEnderecoVisivel((v) => !v)}
              >
                <PrototypeIcon name={enderecoVisivel ? "cd" : "cr"} size="s" />
                Endereço (opcional)
                <span className={TEXTO_OPCIONAL}>
                  {enderecoVisivel
                    ? "Toque para recolher"
                    : "Toque para expandir"}
                </span>
              </button>
              <div
                id="invite-endereco"
                className={`gap-[14px] pt-[14px] ${enderecoVisivel ? "grid" : "hidden"}`}
                hidden={!enderecoVisivel}
              >
                <GradeDeCampos>
                  <GrupoCampo id="invite-cep" rotulo="CEP">
                    <Entrada
                      id="invite-cep"
                      type="text"
                      inputMode="numeric"
                      aria-label="CEP"
                      value={maskCep(dados.cep)}
                      onChange={(e) => trocarCep(e.target.value)}
                      placeholder="00000-000"
                    />
                  </GrupoCampo>
                  {CAMPOS_ENDERECO.map(
                    ({ chave, rotulo, maxLength, maiusculas }) => (
                      <GrupoCampo
                        key={chave}
                        id={`invite-${chave}`}
                        rotulo={rotulo}
                      >
                        <Entrada
                          id={`invite-${chave}`}
                          type="text"
                          maxLength={maxLength}
                          aria-label={rotulo}
                          value={dados[chave]}
                          onChange={(e) =>
                            definir(
                              chave,
                              maiusculas
                                ? e.target.value.toUpperCase()
                                : e.target.value,
                            )
                          }
                        />
                      </GrupoCampo>
                    ),
                  )}
                </GradeDeCampos>
              </div>
            </section>

            <div className="border-t border-slate-200" />

            <section>
              <CabecalhoDaSecao
                icone="ucog"
                titulo="Cargo e Perfil de Acesso"
                subtitulo="O cargo é a função na clínica; o perfil define o que a pessoa pode fazer no sistema."
              />
              <GradeDeCampos>
                <GrupoCampo
                  id="invite-cargo"
                  rotulo="Cargo na Clínica"
                  obrigatorio
                  erro={erroDe("roleId")}
                >
                  <Selecao
                    id="invite-cargo"
                    aria-label="Cargo na Clínica"
                    invalido={!!erroDe("roleId")}
                    value={dados.roleId}
                    onChange={(e) => trocarCargo(e.target.value)}
                  >
                    <option value="">Selecione</option>
                    {cargos.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {formatCargoLabel(r.nome) || r.nome}
                      </option>
                    ))}
                  </Selecao>
                </GrupoCampo>
                <GrupoCampo
                  id="invite-perfil"
                  rotulo="Perfil de acesso"
                  obrigatorio
                  erro={erroDe("perfilAcessoId")}
                >
                  <Selecao
                    id="invite-perfil"
                    data-testid="invite-perfil-select"
                    aria-label="Perfil de acesso"
                    invalido={!!erroDe("perfilAcessoId")}
                    value={dados.perfilAcessoId}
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
                  </Selecao>
                </GrupoCampo>
              </GradeDeCampos>
              <CartaoGovernanca
                gov={gov}
                perfil={perfilEscolhido}
                oferta={oferta}
                seletorAberto={seletorVisivel}
                sugerido={sugerido}
                aoAlternarSeletor={() => setSeletorVisivel((v) => !v)}
                aoEscolherPerfil={escolherPerfil}
                aoRestaurar={restaurarPermissoes}
              />
            </section>
          </div>

          <Rodape
            aoCancelar={encerrar}
            gravando={gravando}
            bloqueado={bloqueado}
          />
        </form>
      </div>
      {janelaDoPerfilAberta ? (
        <SalvarPerfilModal
          nomeInicial={propostaPerfil.nome}
          descricaoInicial={propostaPerfil.descricao}
          permissoes={gov.marcados}
          fetchHeaders={cabecalhosDaApi}
          salvando={gravando}
          aoSalvando={setGravando}
          aoUsarPerfil={(perfil) => gravarAcesso(String(perfil.id))}
          aoFechar={() => setPropostaPerfil(null)}
          painelRef={painelPerfilRef}
          toast={toast}
        />
      ) : null}
    </div>,
    document.body,
  );
}
