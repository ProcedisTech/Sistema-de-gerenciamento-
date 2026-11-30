// Convite de pessoa para a equipe: formulário, perfil de acesso e criação do acesso.
// A validação, a governança do perfil, a janela de salvar perfil e os passos da criação ficam nos arquivos vizinhos.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useToast } from "../../contexts/useToast.js";
import PrototypeIcon from "./PrototypeIcon";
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

const CHAVES_DO_FORM = [
  "nome",
  "email",
  "senha",
  "cpf",
  "roleId",
  "perfilAcessoId",
  "dataNascimento",
  "estadoCivilId",
  "cep",
  "logradouro",
  "numero",
  "complemento",
  "bairro",
  "cidade",
  "uf",
];
const FORM_VAZIO = {
  ...Object.fromEntries(CHAVES_DO_FORM.map((chave) => [chave, ""])),
  especialidades: [],
};

// Campos de texto do bloco "Informações Pessoais e de Acesso" que seguem o mesmo molde.
// `erro` é a chave usada na validação e ao sair do campo.
const CAMPOS_PESSOAIS = [
  {
    chave: "nome",
    rotulo: "Nome Completo",
    id: "invite-nome",
    type: "text",
    autoComplete: "off",
  },
  {
    chave: "email",
    rotulo: "E-mail",
    id: "invite-email",
    type: "email",
    autoComplete: "off",
  },
  {
    chave: "cpf",
    rotulo: "CPF",
    id: "invite-cpf",
    type: "text",
    inputMode: "numeric",
    maxLength: 14,
    placeholder: "000.000.000-00",
  },
];

// Campos do endereço que seguem o mesmo molde (o CEP tem máscara e busca, por isso fica de fora).
const CAMPOS_ENDERECO = [
  { chave: "logradouro", rotulo: "Logradouro" },
  { chave: "numero", rotulo: "Número" },
  { chave: "complemento", rotulo: "Complemento" },
  { chave: "bairro", rotulo: "Bairro" },
  { chave: "cidade", rotulo: "Cidade" },
  { chave: "uf", rotulo: "Estado", maxLength: 2, maiusculas: true },
];

const ALVOS_DO_TAB =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Só o que está visível entra na ordem do Tab (o endereço recolhido fica escondido).
const focaveisVisiveis = (raiz) =>
  Array.from(raiz.querySelectorAll(ALVOS_DO_TAB)).filter(
    (el) => !el.closest("[hidden]"),
  );

const juntar = (...partes) => partes.filter(Boolean).join(" ");

const FOCO_DO_BOTAO = juntar(
  "focus-visible:outline-app-accent",
  "focus-visible:outline",
  "focus-visible:outline-2",
  "focus-visible:outline-offset-2",
);

// Em tela de toque (< 1024px ou ponteiro grosso): caixa mais alta e fonte 16px (evita o zoom do iOS).
const MOLDE_DA_CAIXA = juntar(
  "h-10 rounded-[10px] border px-3 text-[13.5px] text-app-ink",
  "toque:h-11 toque:text-base",
  "focus:[outline:none] focus:ring-[3px] focus:ring-app-accent/[.12]",
);

const corDaCaixa = (invalido) =>
  invalido
    ? "border-red-500 bg-[#FFFAFA]"
    : "border-slate-200 bg-white focus:border-app-accent";

function CaixaTexto({ invalido = false, className = "w-full", ...props }) {
  return (
    <input
      {...props}
      data-invalido={invalido ? "true" : undefined}
      className={juntar(
        MOLDE_DA_CAIXA,
        "leading-[1.45]",
        corDaCaixa(invalido),
        className,
      )}
    />
  );
}

function CaixaSelecao({
  invalido = false,
  className = "w-full",
  children,
  ...props
}) {
  return (
    <select
      {...props}
      data-invalido={invalido ? "true" : undefined}
      className={juntar(
        MOLDE_DA_CAIXA,
        "leading-[normal]",
        corDaCaixa(invalido),
        className,
      )}
    >
      {children}
    </select>
  );
}

const NOTA_DISCRETA = "text-xs font-normal leading-[1.45] text-slate-400";

function BlocoCampo({ id, rotulo, obrigatorio, erro, largo, children }) {
  return (
    <div className={juntar("flex flex-col", largo && "min-[769px]:col-span-2")}>
      <label
        htmlFor={id}
        className="mb-[5px] block text-[13px] font-semibold leading-[1.45] text-slate-800"
      >
        {rotulo}
        {obrigatorio && (
          <span className="text-red-500" aria-hidden="true">
            {" *"}
          </span>
        )}
      </label>
      {children}
      {erro && (
        <p className="mt-1 text-xs leading-[1.45] text-red-500">{erro}</p>
      )}
    </div>
  );
}

const Grade = ({ children }) => (
  <div className="grid grid-cols-1 gap-[14px] min-[769px]:grid-cols-2">
    {children}
  </div>
);

function TituloDaSecao({ icone, titulo, subtitulo, children }) {
  return (
    <div className="mb-3">
      <h3 className="flex items-center gap-2 text-[15px] font-bold leading-[1.45] text-app-ink">
        {icone && <PrototypeIcon name={icone} />}
        {titulo}
        {children}
      </h3>
      {subtitulo && (
        <p className="mt-0.5 text-[13px] leading-[1.45] text-slate-500">
          {subtitulo}
        </p>
      )}
    </div>
  );
}

function Topo({ aoFechar }) {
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
        aria-label="Fechar convite"
        onClick={aoFechar}
        className={juntar(
          "grid size-9 shrink-0 place-items-center rounded-[10px] border border-slate-200 bg-white text-slate-500",
          "hover:bg-slate-100 hover:text-app-ink",
          FOCO_DO_BOTAO,
        )}
      >
        <PrototypeIcon name="x" />
      </button>
    </div>
  );
}

function Progresso({ preenchidos, total, porcentagem }) {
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
        role="progressbar"
        aria-label="Campos obrigatórios preenchidos"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={porcentagem}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-app-accent/[.16]"
      >
        <div
          style={{ width: `${porcentagem}%` }}
          className="h-1.5 rounded-full bg-app-accent transition-[width] duration-[250ms]"
        />
      </div>
    </div>
  );
}

const MOLDE_DO_BOTAO_FINAL =
  "flex h-10 toque:h-11 items-center justify-center gap-1.5 rounded-[10px] border px-5 text-[14px] leading-[1.45]";

function Base({ aoCancelar, gravando, bloqueado }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-4 min-[769px]:px-[26px]">
      <span className="flex items-center gap-1.5 text-xs leading-[1.45] text-slate-500">
        <PrototypeIcon name="shield" size="s" />
        Você controla o acesso à sua clínica.
      </span>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={aoCancelar}
          className={juntar(
            MOLDE_DO_BOTAO_FINAL,
            "border-slate-200 bg-white font-semibold text-slate-800 hover:bg-slate-100",
            FOCO_DO_BOTAO,
          )}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={bloqueado}
          className={juntar(
            MOLDE_DO_BOTAO_FINAL,
            "border-app-accent bg-app-accent font-bold text-white",
            "enabled:hover:bg-[#00977F] disabled:cursor-not-allowed disabled:opacity-60",
            FOCO_DO_BOTAO,
          )}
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
  especialidadesList: especialidades = [],
  onClose: aoFechar,
  onSuccess: aoCriar,
  fetchHeaders: cabecalhosRecebidos,
  // Recebidos e sem efeito: a casca antiga também os ignorava. O rascunho (initialDraft) morreu junto.
  canEditConfigPerfil: _canEditConfigPerfil = false,
  onEditarPerfilNaAba: _onEditarPerfilNaAba,
  initialDraft: _initialDraft,
}) {
  const toast = useToast();
  const { estadosCivis } = useEstadosCivis();
  const cabecalhos = useMemo(
    () => cabecalhosRecebidos || (async () => ({})),
    [cabecalhosRecebidos],
  );
  const gov = useGovernancaPerfil({
    permissoes: permissoesDoUsuario,
    fetchHeaders: cabecalhos,
  });
  const { hojeIso } = useAgoraDaClinica(60000);

  const [form, setForm] = useState(FORM_VAZIO);
  const [pais, setPais] = useState("BR");
  const [telefone, setTelefone] = useState("");
  const [tocados, setTocados] = useState({});
  const [jaTentou, setJaTentou] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [erroDoCpf, setErroDoCpf] = useState("");
  const [perfilManual, setPerfilManual] = useState(false);
  const [listaAberta, setListaAberta] = useState(false);
  const [enderecoAberto, setEnderecoAberto] = useState(false);
  const [proposta, setProposta] = useState(null);

  const janelaRef = useRef(null);
  const painelPerfilRef = useRef(null);
  // Segura um segundo envio enquanto o primeiro ainda corre (o botão desabilitado só chega no próximo render).
  const ocupadoRef = useRef(false);

  // Entrada: nasce transparente e, um quadro depois, a troca de estado dispara a transição.
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const quadro = requestAnimationFrame(() => setVisivel(true));
    return () => cancelAnimationFrame(quadro);
  }, []);

  const salvandoPerfil = proposta !== null;
  const oferta = useMemo(
    () => ofertaDePerfis(perfisRecebidos),
    [perfisRecebidos],
  );
  const perfilAtual =
    oferta.todos.find((p) => String(p.id) === form.perfilAcessoId) || null;
  const cargosOrdenados = useMemo(() => {
    const ordem = (c) =>
      ROLE_DISPLAY_ORDER[String(c.nome ?? "").toUpperCase()] ?? 99;
    return [...cargosRecebidos].sort((a, b) => ordem(a) - ordem(b));
  }, [cargosRecebidos]);
  const cargoAtual =
    cargosRecebidos.find((c) => String(c.id) === form.roleId) || null;
  const perfilVeioDoCargo =
    !!perfilAtual &&
    !perfilManual &&
    String(cargoAtual?.perfilAcessoPadraoId ?? "") === form.perfilAcessoId;

  const erros = useMemo(
    () =>
      validarConvite({
        form,
        telefonePais: pais,
        telefoneNumero: telefone,
        hojeIso,
        equipeMembros: membros,
        erroCpfServidor: erroDoCpf,
      }),
    [form, pais, telefone, hojeIso, membros, erroDoCpf],
  );
  const preenchidos = contarPreenchidos(erros);
  const percentual = Math.round(
    (preenchidos / CAMPOS_OBRIGATORIOS.length) * 100,
  );
  const erroVisivel = (chave) =>
    tocados[chave] || jaTentou ? erros[chave] : "";

  const tocar = (chave) =>
    setTocados((atual) => (atual[chave] ? atual : { ...atual, [chave]: true }));
  const atribuir = (chave, valor) =>
    setForm((atual) => ({ ...atual, [chave]: valor }));
  const aoSairDe = (chave) => () => tocar(chave);

  // Ao abrir: guarda o foco de quem chamou, trava a rolagem e foca a janela; ao fechar, devolve os dois.
  useEffect(() => {
    const quemChamou = document.activeElement;
    const rolagemAntes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    janelaRef.current?.focus();
    return () => {
      document.body.style.overflow = rolagemAntes;
      quemChamou?.focus?.();
    };
  }, []);

  // Fechar o convite também recolhe o módulo aberto.
  function fechar() {
    gov.recolherModulo();
    aoFechar?.();
  }

  // Escape fecha só a camada de cima; Tab fica preso na camada de cima.
  useEffect(() => {
    function aoTeclar(evento) {
      if (evento.key === "Escape") {
        if (salvandoPerfil) setProposta(null);
        else if (listaAberta) setListaAberta(false);
        else fechar();
        return;
      }
      if (evento.key !== "Tab") return;
      const camada = salvandoPerfil
        ? painelPerfilRef.current
        : janelaRef.current;
      if (!camada) return;
      const itens = focaveisVisiveis(camada);
      if (itens.length === 0) return;
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      const foco = document.activeElement;
      const dentro = camada.contains(foco) && foco !== camada;
      if (
        evento.shiftKey
          ? !dentro || foco === primeiro
          : !dentro || foco === ultimo
      ) {
        evento.preventDefault();
        (evento.shiftKey ? ultimo : primeiro).focus();
      }
    }
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [salvandoPerfil, listaAberta, aoFechar]);

  function aoEscolherPerfil(perfilId) {
    atribuir("perfilAcessoId", perfilId);
    setPerfilManual(perfilId !== "");
    setListaAberta(false);
    tocar("perfilAcessoId");
    gov.carregar(perfilId);
  }

  // Trocar o cargo sugere o perfil padrão dele, a menos que o perfil já tenha sido escolhido à mão.
  function aoEscolherCargo(roleId) {
    tocar("roleId");
    if (perfilManual) {
      atribuir("roleId", roleId);
      return;
    }
    const padrao = cargosRecebidos.find(
      (c) => String(c.id) === roleId,
    )?.perfilAcessoPadraoId;
    const sugerido = oferta.todos.find(
      (p) =>
        padrao != null && String(p.id) === String(padrao) && p.ativo !== false,
    );
    const perfilAcessoId = sugerido ? String(sugerido.id) : "";
    setForm((atual) => ({ ...atual, roleId, perfilAcessoId }));
    gov.carregar(perfilAcessoId);
  }

  function aoDigitarCpf(valor) {
    atribuir("cpf", maskCPF(valor));
    setErroDoCpf("");
  }

  function aoTrocarPais(codigo) {
    setPais(codigo);
    setTelefone((atual) => formatPhoneAsYouType(codigo, atual));
  }

  function alternarEspecialidade(id) {
    setForm((atual) => {
      const marcadas = atual.especialidades;
      return {
        ...atual,
        especialidades: marcadas.includes(id)
          ? marcadas.filter((outra) => outra !== id)
          : [...marcadas, id],
      };
    });
  }

  async function buscarEndereco(cep8) {
    try {
      const retorno = await fetch(`https://viacep.com.br/ws/${cep8}/json/`);
      const endereco = await retorno.json();
      if (endereco.erro) return;
      setForm((atual) =>
        atual.cep !== cep8
          ? atual
          : {
              ...atual,
              logradouro: endereco.logradouro || "",
              bairro: endereco.bairro || "",
              cidade: endereco.localidade || "",
              uf: endereco.uf || "",
            },
      );
      document.getElementById("invite-numero")?.focus();
    } catch (falha) {
      console.error("Falha ao consultar o CEP", falha);
    }
  }

  function aoDigitarCep(valor) {
    const digitos = onlyDigitsCep(valor);
    atribuir("cep", digitos);
    if (digitos.length === 8) buscarEndereco(digitos);
  }

  function focar(chave) {
    const idDoCampo = ID_DO_CAMPO[chave];
    const elemento = idDoCampo
      ? document.getElementById(idDoCampo)
      : document.getElementById("emptyProfileBtn") ||
        document.querySelector(".btn-change-profile");
    elemento?.focus();
  }

  function dadosParaApi() {
    const { nome, email, ...resto } = form;
    return {
      nome: nome.trim(),
      email: email.trim(),
      senha: resto.senha,
      cpf: resto.cpf,
      dataNascimento: resto.dataNascimento,
      estadoCivilId: resto.estadoCivilId,
      telefone: formatPhoneForApi(pais, telefone),
      cep: normalizeCepForApi(resto.cep),
      logradouro: resto.logradouro,
      numero: resto.numero,
      complemento: resto.complemento,
      bairro: resto.bairro,
      cidade: resto.cidade,
      uf: resto.uf,
      especialidades: resto.especialidades,
      roleId: resto.roleId,
    };
  }

  // Falha que não é o CPF repetido: toast e erro sobem (ver criarAcessoConvite).
  async function criarAcesso(perfilAcessoId) {
    ocupadoRef.current = true;
    setGravando(true);
    try {
      const resultado = await criarAcessoConvite({
        dados: dadosParaApi(),
        perfilAcessoId,
        toast,
      });
      if (resultado.cpfRepetido) {
        setErroDoCpf(resultado.cpfRepetido);
        tocar("cpf");
        focar("cpf");
        toast.error(resultado.cpfRepetido);
        return;
      }
      toast.success("Acesso criado com sucesso!");
      aoCriar?.();
    } finally {
      ocupadoRef.current = false;
      setGravando(false);
    }
  }

  function abrirSalvarPerfil() {
    const cargo = formatCargoLabel(cargoAtual?.nome);
    const base = perfilAtual?.nome ?? "";
    setProposta({
      nome: `${cargo || base} Personalizado`,
      descricao: `Perfil personalizado na clínica com base em ${base} (${gov.marcados.length} funções liberadas).`,
    });
  }

  async function aoEnviar(evento) {
    evento.preventDefault();
    if (ocupadoRef.current) return;
    setJaTentou(true);
    const invalido = CAMPOS_OBRIGATORIOS.find((chave) => erros[chave]);
    if (invalido) {
      focar(invalido);
      toast.error(erros[invalido]);
      return;
    }
    if (gov.customizado) {
      abrirSalvarPerfil();
      return;
    }
    // Sem try/catch de propósito, como sempre foi: falha do passo 1, 2 ou 3 vira rejeição solta (🔴 herdado).
    await criarAcesso(form.perfilAcessoId);
  }

  function voltarAoModelo() {
    gov.restaurar();
    toast.success("Permissões restauradas para o modelo base.");
  }

  const travado = gravando || gov.carregando || gov.erro;
  const paises = [
    COUNTRY_PHONE_CODES.find((p) => p.code === "BR"),
    ...COUNTRY_PHONE_CODES.filter((p) => p.code !== "BR"),
  ].filter(Boolean);

  const campoPessoal = ({ chave, rotulo, id, ...atributos }) => (
    <BlocoCampo
      key={chave}
      id={id}
      rotulo={rotulo}
      obrigatorio
      erro={erroVisivel(chave)}
    >
      <CaixaTexto
        {...atributos}
        id={id}
        aria-label={rotulo}
        invalido={!!erroVisivel(chave)}
        value={form[chave]}
        onChange={(e) =>
          chave === "cpf"
            ? aoDigitarCpf(e.target.value)
            : atribuir(chave, e.target.value)
        }
        onBlur={aoSairDe(chave)}
      />
    </BlocoCampo>
  );

  return createPortal(
    <div className="font-sans text-[14px] leading-[1.45] text-app-ink">
      <div
        className={juntar(
          "fixed inset-0 z-[70] grid grid-cols-1 items-center bg-app-ink/55 p-4 backdrop-blur-[3px]",
          "transition-opacity duration-200 ease-[cubic-bezier(0,0,0.58,1)]",
          visivel ? "opacity-100" : "opacity-0",
        )}
      >
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={fechar}
          className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
        />
        <form
          ref={janelaRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
          aria-labelledby="invite-titulo"
          aria-describedby="invite-descricao"
          noValidate
          onSubmit={aoEnviar}
          className={juntar(
            "relative z-[71] flex max-h-[90vh] w-full max-w-[930px] flex-col justify-self-center overflow-hidden",
            "rounded-[20px] bg-white font-sans text-[14px] leading-[1.45] text-app-ink",
            "shadow-[0_30px_80px_0_rgba(15,23,42,0.3)]",
            "transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0,0,0.58,1)]",
            visivel ? "scale-100 opacity-100" : "scale-[.96] opacity-0",
          )}
        >
          <Topo aoFechar={fechar} />
          <div className="flex flex-1 flex-col gap-[18px] overflow-auto px-4 py-[18px] min-[769px]:px-[26px] min-[769px]:py-[22px]">
            <Progresso
              preenchidos={preenchidos}
              total={CAMPOS_OBRIGATORIOS.length}
              porcentagem={percentual}
            />
            <section>
              <TituloDaSecao
                icone="users"
                titulo="Informações Pessoais e de Acesso"
                subtitulo="Dados de identificação e a senha com que a pessoa entra pela primeira vez."
              />
              <Grade>
                {CAMPOS_PESSOAIS.slice(0, 3).map(campoPessoal)}
                <BlocoCampo
                  id="invite-senha"
                  rotulo="Senha inicial"
                  obrigatorio
                  erro={erroVisivel("senha")}
                >
                  <div className="relative">
                    <CaixaTexto
                      id="invite-senha"
                      aria-label="Senha inicial"
                      type={mostrarSenha ? "text" : "password"}
                      className="w-full pl-3 pr-11"
                      invalido={!!erroVisivel("senha")}
                      value={form.senha}
                      onChange={(e) => atribuir("senha", e.target.value)}
                      onBlur={aoSairDe("senha")}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      aria-label={
                        mostrarSenha ? "Ocultar senha" : "Mostrar senha"
                      }
                      onClick={() => setMostrarSenha((v) => !v)}
                      className={juntar(
                        "absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500",
                        "hover:bg-slate-100 hover:text-app-ink",
                        FOCO_DO_BOTAO,
                      )}
                    >
                      {mostrarSenha ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </BlocoCampo>
                <BlocoCampo
                  id="invite-data-nascimento"
                  rotulo="Data de Nascimento"
                  obrigatorio
                  erro={erroVisivel("dataNascimento")}
                >
                  <CaixaTexto
                    id="invite-data-nascimento"
                    aria-label="Data de Nascimento"
                    type="date"
                    min="1900-01-01"
                    max={hojeIso ?? undefined}
                    invalido={!!erroVisivel("dataNascimento")}
                    value={form.dataNascimento}
                    onChange={(e) => atribuir("dataNascimento", e.target.value)}
                    onBlur={aoSairDe("dataNascimento")}
                  />
                </BlocoCampo>
                <BlocoCampo
                  id="invite-estado-civil"
                  rotulo="Estado Civil"
                  obrigatorio
                  erro={erroVisivel("estadoCivil")}
                >
                  <CaixaSelecao
                    id="invite-estado-civil"
                    aria-label="Estado Civil"
                    invalido={!!erroVisivel("estadoCivil")}
                    value={form.estadoCivilId}
                    onChange={(e) => atribuir("estadoCivilId", e.target.value)}
                    onBlur={aoSairDe("estadoCivil")}
                  >
                    <option value="">Selecione</option>
                    {estadosCivis.map((estado) => (
                      <option key={estado.id} value={estado.id}>
                        {estado.nome}
                      </option>
                    ))}
                  </CaixaSelecao>
                  {estadosCivis.length === 0 && (
                    <span className={NOTA_DISCRETA}>
                      Nenhum estado civil cadastrado no sistema.
                    </span>
                  )}
                </BlocoCampo>
                <BlocoCampo
                  id="invite-telefone"
                  rotulo="Telefone Celular"
                  obrigatorio
                  largo
                  erro={erroVisivel("telefone")}
                >
                  <div className="flex items-center gap-2">
                    <CaixaSelecao
                      aria-label="País"
                      className="w-[140px] flex-none"
                      value={pais}
                      onChange={(e) => aoTrocarPais(e.target.value)}
                    >
                      {paises.map((p) => (
                        <option key={p.code} value={p.code} title={p.name}>
                          {countrySelectDisplayLabel(p)}
                        </option>
                      ))}
                    </CaixaSelecao>
                    <span className="m-0 text-[13px] font-semibold leading-[1.45] text-slate-800">
                      {getDdi(pais)}
                    </span>
                    <CaixaTexto
                      id="invite-telefone"
                      aria-label="Telefone Celular"
                      type="tel"
                      className="min-w-0 flex-1"
                      invalido={!!erroVisivel("telefone")}
                      value={telefone}
                      onChange={(e) =>
                        setTelefone(formatPhoneAsYouType(pais, e.target.value))
                      }
                      onBlur={aoSairDe("telefone")}
                      autoComplete="tel-national"
                      placeholder={pais === "BR" ? "(00) 00000-0000" : "Número"}
                    />
                  </div>
                </BlocoCampo>
              </Grade>
            </section>
            {especialidades.length > 0 && (
              <section>
                <TituloDaSecao titulo="Especialidades Clínicas">
                  <span className={NOTA_DISCRETA}>(Opcional)</span>
                </TituloDaSecao>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-2">
                  {especialidades.map((esp) => {
                    const ligada = form.especialidades.includes(esp.id);
                    return (
                      <label
                        key={esp.id}
                        className={juntar(
                          "flex min-h-10 toque:min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2",
                          "text-[12.5px] font-semibold leading-[1.45]",
                          ligada
                            ? "border-app-accent bg-[#E6F6F2] text-[#007F6B]"
                            : "border-slate-200 bg-[#F5F8FA] text-app-ink",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="accent-app-accent"
                          checked={ligada}
                          onChange={() => alternarEspecialidade(esp.id)}
                        />
                        {esp.nome}
                      </label>
                    );
                  })}
                </div>
              </section>
            )}
            <section>
              <button
                type="button"
                aria-expanded={enderecoAberto}
                aria-controls="invite-endereco"
                onClick={() => setEnderecoAberto((v) => !v)}
                className={juntar(
                  "inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3",
                  "text-[12.5px] font-semibold leading-[1.45] text-slate-800",
                  "hover:border-app-accent hover:text-[#007F6B]",
                  FOCO_DO_BOTAO,
                )}
              >
                <PrototypeIcon name={enderecoAberto ? "cd" : "cr"} size="s" />
                Endereço (opcional)
                <span className={NOTA_DISCRETA}>
                  {enderecoAberto
                    ? "Toque para recolher"
                    : "Toque para expandir"}
                </span>
              </button>
              <div
                id="invite-endereco"
                hidden={!enderecoAberto}
                className={juntar(
                  "gap-[14px] pt-[14px]",
                  enderecoAberto ? "grid" : "hidden",
                )}
              >
                <Grade>
                  <BlocoCampo id="invite-cep" rotulo="CEP">
                    <CaixaTexto
                      id="invite-cep"
                      aria-label="CEP"
                      type="text"
                      inputMode="numeric"
                      placeholder="00000-000"
                      value={maskCep(form.cep)}
                      onChange={(e) => aoDigitarCep(e.target.value)}
                    />
                  </BlocoCampo>
                  {CAMPOS_ENDERECO.map((campo) => (
                    <BlocoCampo
                      key={campo.chave}
                      id={`invite-${campo.chave}`}
                      rotulo={campo.rotulo}
                    >
                      <CaixaTexto
                        id={`invite-${campo.chave}`}
                        type="text"
                        maxLength={campo.maxLength}
                        aria-label={campo.rotulo}
                        value={form[campo.chave]}
                        onChange={(e) =>
                          atribuir(
                            campo.chave,
                            campo.maiusculas
                              ? e.target.value.toUpperCase()
                              : e.target.value,
                          )
                        }
                      />
                    </BlocoCampo>
                  ))}
                </Grade>
              </div>
            </section>
            <div className="border-t border-slate-200" />
            <section>
              <TituloDaSecao
                icone="ucog"
                titulo="Cargo e Perfil de Acesso"
                subtitulo="O cargo é a função na clínica; o perfil define o que a pessoa pode fazer no sistema."
              />
              <Grade>
                <BlocoCampo
                  id="invite-cargo"
                  rotulo="Cargo na Clínica"
                  obrigatorio
                  erro={erroVisivel("roleId")}
                >
                  <CaixaSelecao
                    id="invite-cargo"
                    aria-label="Cargo na Clínica"
                    invalido={!!erroVisivel("roleId")}
                    value={form.roleId}
                    onChange={(e) => aoEscolherCargo(e.target.value)}
                  >
                    <option value="">Selecione</option>
                    {cargosOrdenados.map((cargo) => (
                      <option key={cargo.id} value={String(cargo.id)}>
                        {formatCargoLabel(cargo.nome) || cargo.nome}
                      </option>
                    ))}
                  </CaixaSelecao>
                </BlocoCampo>
                <BlocoCampo
                  id="invite-perfil"
                  rotulo="Perfil de acesso"
                  obrigatorio
                  erro={erroVisivel("perfilAcessoId")}
                >
                  <CaixaSelecao
                    id="invite-perfil"
                    aria-label="Perfil de acesso"
                    data-testid="invite-perfil-select"
                    invalido={!!erroVisivel("perfilAcessoId")}
                    value={form.perfilAcessoId}
                    onChange={(e) => aoEscolherPerfil(e.target.value)}
                  >
                    <option value="">Selecione</option>
                    {[
                      ["Perfis da sua clínica", oferta.daClinica],
                      ["Modelos prontos do sistema", oferta.modelos],
                    ].map(
                      ([titulo, perfis]) =>
                        perfis.length > 0 && (
                          <optgroup key={titulo} label={titulo}>
                            {perfis.map((perfil) => (
                              <option key={perfil.id} value={String(perfil.id)}>
                                {perfil.nome}
                              </option>
                            ))}
                          </optgroup>
                        ),
                    )}
                  </CaixaSelecao>
                </BlocoCampo>
              </Grade>
              <CartaoGovernanca
                gov={gov}
                perfil={perfilAtual}
                oferta={oferta}
                seletorAberto={listaAberta}
                sugerido={perfilVeioDoCargo}
                aoAlternarSeletor={() => setListaAberta((v) => !v)}
                aoEscolherPerfil={aoEscolherPerfil}
                aoRestaurar={voltarAoModelo}
              />
            </section>
          </div>
          <Base aoCancelar={fechar} gravando={gravando} bloqueado={travado} />
        </form>
      </div>
      {salvandoPerfil && (
        <SalvarPerfilModal
          nomeInicial={proposta.nome}
          descricaoInicial={proposta.descricao}
          permissoes={gov.marcados}
          fetchHeaders={cabecalhos}
          salvando={gravando}
          aoSalvando={setGravando}
          aoUsarPerfil={(perfil) => criarAcesso(String(perfil.id))}
          aoFechar={() => setProposta(null)}
          painelRef={painelPerfilRef}
          toast={toast}
        />
      )}
    </div>,
    document.body,
  );
}
