import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Shield,
  X,
  Lock,
  Users,
  Loader2,
  AlertTriangle,
  Search,
  Trash2,
} from "lucide-react";
import { useToast } from "../../contexts/useToast";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useFocoPreso } from "./useFocoPreso";
import { useEditorPerfil } from "./perfis/useEditorPerfil";
import { MatrizModulosPerfil } from "./perfis/MatrizModulosPerfil";
import { ModalSalvarPerfil } from "./perfis/ModalSalvarPerfil";
import { ResumoPerfilLateral } from "./perfis/ResumoPerfilLateral";

const LIMITE_NOMES = 4;
const resumirNomes = (nomes) => {
  const sobra = nomes.length - LIMITE_NOMES;
  const inicio = nomes.slice(0, LIMITE_NOMES).join(", ");
  return sobra > 0 ? `${inicio} e mais ${sobra}` : inicio;
};

// Valores medidos na captura: abaixo de 768px a tela é estreita (barra empilhada, alvo 44px).
const CAIXA_CARTAO =
  "mb-3.5 rounded-[14px] border border-slate-200 bg-white p-4";
const ANEL_FOCO =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";
const CAMPO_TEXTO =
  "block w-full rounded-[10px] border border-slate-200 bg-white px-3 text-[14px] text-app-ink placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-500 focus:border-app-accent focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-app-accent/25";
const BOTAO_BASE =
  "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 max-[767px]:min-h-[44px] max-[767px]:grow";
const BOTAO_SECUNDARIO = `${BOTAO_BASE} whitespace-nowrap border border-slate-200 bg-white text-[13px] font-semibold text-slate-800`;
const BOTAO_PRIMARIO = `${BOTAO_BASE} whitespace-nowrap border border-app-accent bg-app-accent text-[13px] font-bold text-white enabled:hover:border-[#00977F] enabled:hover:bg-[#00977F] enabled:hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)] disabled:cursor-not-allowed disabled:opacity-[0.55]`;
const BOTAO_PERIGO = `${BOTAO_BASE} bg-rose-600 text-[14px] font-bold text-white disabled:opacity-50`;
// Avisos: portal no body (fonte 16px, entrelinha 1,5), fora da entrelinha do formulário.
const BOTAO_DECISAO =
  "h-10 rounded-[10px] px-4 text-[14px] font-bold leading-normal max-[767px]:min-h-[44px] max-[767px]:grow";
const BOTAO_DECISAO_CANCELAR = `${BOTAO_DECISAO} border border-slate-200 bg-white text-slate-800 hover:bg-slate-100`;
const BOTAO_DECISAO_CONFIRMAR = `${BOTAO_DECISAO} bg-app-accent text-white hover:bg-[#00977F]`;
const BOTAO_EXCLUIR_AVISO =
  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50 max-[767px]:min-h-[44px] max-[767px]:grow";
const BOTAO_FECHAR_AVISO =
  "grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-slate-500 hover:bg-slate-100";
const RODAPE_AVISO =
  "flex flex-wrap justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5";
const CORPO_AVISO = "overflow-auto px-5 py-4";
const CARTAO_AVISO =
  "flex w-full max-w-[560px] flex-col overflow-hidden rounded-[18px] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]";
const FUNDO_AVISO =
  "fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4";
const ERRO_CAIXA = "rounded-lg bg-red-50 px-3 py-2 text-red-800";
const ALERTA = { role: "alert" };
const STATUS = { role: "status" };
const OCULTO = { "aria-hidden": true };
const DIALOGO_MODAL = { role: "alertdialog", "aria-modal": "true" };

// ---- peças pequenas --------------------------------------------------------------------------

const Cartao = ({ titulo, texto, children }) => (
  <div className={CAIXA_CARTAO}>
    <h3 className="mb-1 text-[15px] font-bold text-app-ink">{titulo}</h3>
    <p className="mb-3 text-[13px] text-slate-500">{texto}</p>
    {children}
  </div>
);

const OpcaoAtende = ({ marcada, aoEscolher, titulo, exemplo }) => (
  <button
    type="button"
    onClick={aoEscolher}
    role="radio"
    aria-checked={marcada}
    className={`flex items-start gap-3 rounded-xl border-2 px-3.5 py-3 text-left ${ANEL_FOCO} ${
      marcada
        ? "border-app-accent bg-app-accent/[0.07]"
        : "border-slate-200 bg-white"
    }`}
  >
    <span
      {...OCULTO}
      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 bg-white ${
        marcada
          ? "border-app-accent after:h-2.5 after:w-2.5 after:rounded-full after:bg-app-accent after:content-['']"
          : "border-slate-300"
      }`}
    />
    <span className="flex flex-col">
      <b className="text-[14px] font-bold text-app-ink">{titulo}</b>
      <span className="text-[12px] text-slate-500">{exemplo}</span>
    </span>
  </button>
);

// Fundo escuro no body; só fecha quando o toque é no fundo, não nos filhos.
function AvisoDecisao({ aviso, aoClicarFora, children, ...resto }) {
  const tocouNoFundo = (evento) => {
    if (evento.target === evento.currentTarget) aoClicarFora();
  };
  return createPortal(
    <div
      ref={aviso}
      className={FUNDO_AVISO}
      onMouseDown={tocouNoFundo}
      {...resto}
    >
      {children}
    </div>,
    document.body,
  );
}

const CabecalhoAviso = ({ icone, id, titulo, subtitulo, fechar }) => (
  <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
    <div className="flex items-start gap-3">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-amber-50">
        {icone}
      </div>
      <div>
        <h3
          className="text-[16px] font-bold leading-[1.3] text-app-ink"
          id={id}
        >
          {titulo}
        </h3>
        <p className="mt-0.5 text-[12.5px] leading-normal text-slate-500">
          {subtitulo}
        </p>
      </div>
    </div>
    {fechar}
  </div>
);

const BotaoAviso = ({ tipo = "cancelar", children, ...resto }) => (
  <button
    type="button"
    className={
      tipo === "cancelar" ? BOTAO_DECISAO_CANCELAR : BOTAO_DECISAO_CONFIRMAR
    }
    {...resto}
  >
    {children}
  </button>
);

const Migalhas = ({ gravando, voltar }) => (
  <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[14px] text-slate-500">
    <button
      type="button"
      disabled={gravando}
      onClick={() => voltar?.()}
      className={`inline-flex items-center gap-1 font-bold text-[#007F6B] hover:underline ${ANEL_FOCO}`}
    >
      <span {...OCULTO}>←</span> Gestão de Equipe
    </button>
    <span {...OCULTO}>/</span>
    <span>Perfis de acesso</span>
  </div>
);

function FaixaEdicao({ editor, membros }) {
  const rotuloPessoas = membros.length === 1 ? "colaborador" : "colaboradores";
  const comMembros = membros.length > 0;
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-app-accent/25 bg-app-accent/[0.07] px-3.5 py-3 text-[14px] text-slate-800">
      <Users size={16} className="mt-0.5 shrink-0" {...OCULTO} />
      <div>
        <p>
          Você está editando o perfil{" "}
          <b className="font-bold">{editor.tituloNome}</b>
        </p>
        <p className="mt-0.5 text-[13px] text-slate-500">
          {comMembros ? (
            <>
              Este perfil é utilizado por{" "}
              <b className="font-bold">
                {membros.length} {rotuloPessoas} (
                {resumirNomes(editor.nomesMembros)})
              </b>
              . Ao salvar você poderá atualizar as permissões para todos os
              vinculados ou gerar um novo perfil.
            </>
          ) : (
            "Nenhum colaborador vinculado a este perfil atualmente. Ao salvar você poderá atualizar este perfil ou gerar um novo a partir destas permissões."
          )}
        </p>
      </div>
    </div>
  );
}

function SeletorBase({ opcoes, atual, escolher }) {
  return (
    <>
      <div className="mb-2 mt-4 text-[13px] font-bold text-app-ink">
        Começar a partir de
      </div>
      <div
        role="radiogroup"
        aria-label="Começar a partir de"
        className="flex flex-wrap gap-2"
      >
        {opcoes.map(([chave, nome, dica]) => (
          <button
            key={chave}
            type="button"
            title={dica}
            role="radio"
            aria-checked={atual === chave}
            onClick={() => escolher(chave)}
            className={`inline-flex h-10 items-center rounded-full border px-3.5 text-[13px] font-semibold ${ANEL_FOCO} ${
              atual === chave
                ? "border-app-accent bg-app-accent/[0.08] text-[#007F6B]"
                : "border-slate-200 bg-white text-slate-800"
            }`}
          >
            {nome}
          </button>
        ))}
      </div>
    </>
  );
}

function CartaoNome({ editor }) {
  const pontosDeBase = [
    ["BRANCO", "Em branco"],
    ...editor.bases.map((b) => [`base:${b.id}`, b.nome]),
    ...editor.presets.map((p) => [`preset:${p.id}`, p.nome, p.descricao]),
  ];
  return (
    <Cartao
      titulo="Nome e descrição"
      texto="Escolha um nome que a equipe reconheça, como Recepção ou Biomédica."
    >
      <div className="grid gap-1.5">
        <input
          required
          maxLength={50}
          aria-label="Nome do perfil"
          placeholder="Ex.: Recepção"
          className={`${CAMPO_TEXTO} h-11`}
          value={editor.nome}
          disabled={editor.nomeFixo}
          onChange={(e) => editor.mudarNome(e.target.value)}
        />
        {editor.nomeFixo ? (
          <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-slate-500">
            <Lock size={14} className="shrink-0" {...OCULTO} />
            Perfis padrão do sistema possuem nome fixo para manter a
            consistência da clínica. Você pode personalizar as permissões
            livremente abaixo.
          </p>
        ) : null}
        {editor.nomeRepetido ? (
          <p className={`mt-1 text-[12px] ${ERRO_CAIXA}`} {...ALERTA}>
            {editor.mensagemRepetido}
          </p>
        ) : null}
      </div>
      <textarea
        rows={2}
        maxLength={200}
        aria-label="Descrição"
        placeholder="Para que serve este perfil? (opcional)"
        className={`${CAMPO_TEXTO} mt-3 h-[70px] resize-y py-2.5`}
        value={editor.descricao}
        onChange={(e) => editor.mudarDescricao(e.target.value)}
      />
      {editor.modoNovo ? (
        <SeletorBase
          opcoes={pontosDeBase}
          atual={editor.base}
          escolher={editor.escolherBase}
        />
      ) : null}
    </Cartao>
  );
}

const ATENDIMENTO = [
  [true, "Sim, atende na agenda", "Ex.: dentista, biomédica, esteticista"],
  [false, "Não atende", "Ex.: recepção, administração, sócio"],
];

const CartaoAtendimento = ({ editor }) => (
  <Cartao
    titulo="Quem tiver este perfil atende pacientes?"
    texto="Quem atende aparece na agenda e pode ter horários."
  >
    <div
      role="radiogroup"
      aria-label="Atendimento na agenda"
      className="grid grid-cols-2 gap-2.5 max-[767px]:grid-cols-1"
    >
      {ATENDIMENTO.map(([atende, titulo, exemplo]) => (
        <OpcaoAtende
          key={titulo}
          titulo={titulo}
          exemplo={exemplo}
          marcada={editor.atende === atende}
          aoEscolher={() => editor.definirAtende(atende)}
        />
      ))}
    </div>
  </Cartao>
);

const AvisoDaLista = ({ cor, tag = "p", atributos, children }) => {
  const Tag = tag;
  return (
    <Tag className={cor} {...atributos}>
      {children}
    </Tag>
  );
};

function CartaoFuncoes({ editor, busca, setBusca }) {
  return (
    <Cartao
      titulo="O que este perfil pode fazer"
      texto="Escolha um nível por área. Se precisar de algo no meio do caminho, escolha as funções uma a uma."
    >
      {editor.carregando ? (
        <AvisoDaLista cor="mb-3 text-[14px] text-slate-500" atributos={STATUS}>
          Carregando permissões...
        </AvisoDaLista>
      ) : null}
      {editor.erroCarga ? (
        <AvisoDaLista cor={`mb-3 text-[14px] ${ERRO_CAIXA}`} atributos={ALERTA}>
          Não foi possível carregar as permissões. Abra o perfil novamente antes
          de salvar.
        </AvisoDaLista>
      ) : null}
      {editor.modeloVazio ? (
        <AvisoDaLista cor={`mb-3 text-[14px] ${ERRO_CAIXA}`} atributos={ALERTA}>
          O modelo escolhido não tem funções nesta clínica. O que você já marcou
          foi mantido. Quando as funções dele forem restauradas, escolha o
          modelo de novo.
        </AvisoDaLista>
      ) : null}
      <label className="relative mb-3 block">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 shrink-0 text-slate-400"
          {...OCULTO}
        />
        <input
          type="search"
          aria-label="Buscar função"
          placeholder="Buscar função: cancelar, orçamento, senha…"
          className={`${CAMPO_TEXTO} h-11 pl-9 max-[767px]:min-h-[44px]`}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </label>
      {editor.semResultadoBusca ? (
        <AvisoDaLista
          cor="py-4 text-center text-[14px] text-slate-500"
          atributos={STATUS}
        >
          Nenhuma função com “{busca.trim()}”. Tente outra palavra, como
          “agenda” ou “excluir”.
        </AvisoDaLista>
      ) : null}
      <MatrizModulosPerfil
        modulos={editor.modulos}
        desabilitado={editor.campoDesabilitado}
        aoEscolherNivel={editor.definirNivel}
        aoAlternarModulo={editor.alternarModulo}
        aoAlternarFuncao={editor.alternarFuncao}
      />
    </Cartao>
  );
}

function BarraSalvar({ editor, podeEditar, voltar }) {
  const gravando = editor.salvando;
  const { forte, resto, membros } = editor.textoBarra;
  return (
    <div
      data-testid="perfil-barra-salvar"
      className="fixed bottom-0 left-0 right-0 z-40 flex items-center gap-2.5 border-t border-slate-200 bg-white px-6 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] min-[1024px]:left-[220px] min-[1024px]:px-8 max-[767px]:bottom-16 max-[767px]:flex-wrap max-[767px]:gap-2 max-[767px]:px-4 max-[767px]:py-2.5"
    >
      <span
        data-testid="perfil-barra-texto"
        className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[14px] max-[767px]:basis-full max-[767px]:overflow-visible max-[767px]:whitespace-normal"
      >
        <b className="whitespace-nowrap font-bold max-[767px]:block">{forte}</b>
        <span data-testid="perfil-barra-resto" className="max-[767px]:block">
          <span
            data-testid="perfil-barra-sep"
            className="max-[767px]:hidden"
            {...OCULTO}
          >
            {"· "}
          </span>
          {resto}
        </span>
        {membros ? (
          <span
            data-testid="perfil-barra-membros"
            className="max-[767px]:hidden"
          >
            {membros}
          </span>
        ) : null}
      </span>
      {editor.podeExcluir ? (
        <button
          type="button"
          disabled={gravando}
          onClick={editor.excluir.abrir}
          className={BOTAO_PERIGO}
        >
          <Trash2
            data-testid="perfil-barra-ico-excluir"
            className="h-4 w-4 shrink-0 max-[399px]:hidden"
            {...OCULTO}
          />
          Excluir perfil
        </button>
      ) : null}
      <button
        type="button"
        disabled={gravando}
        onClick={() => voltar?.()}
        className={BOTAO_SECUNDARIO}
      >
        Cancelar
      </button>
      {podeEditar ? (
        <button
          type="submit"
          className={BOTAO_PRIMARIO}
          disabled={editor.salvarDesabilitado}
        >
          <Check
            data-testid="perfil-barra-ico-salvar"
            className="h-4 w-4 max-[399px]:hidden"
            {...OCULTO}
          />
          {gravando ? "Salvando..." : "Salvar perfil"}
        </button>
      ) : null}
    </div>
  );
}

function AvisoDesativar({ editor, refAviso }) {
  const { modulo, dependentes } = editor.desativar;
  const botaoFechar = (
    <button
      type="button"
      aria-label="Fechar"
      className={BOTAO_FECHAR_AVISO}
      onClick={editor.cancelarDesativar}
    >
      <X size={18} {...OCULTO} />
    </button>
  );
  return (
    <AvisoDecisao aviso={refAviso} aoClicarFora={editor.cancelarDesativar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="desativar-raiz-title"
        className={CARTAO_AVISO}
      >
        <CabecalhoAviso
          id="desativar-raiz-title"
          titulo={`Desativar visualização em ${modulo}?`}
          subtitulo="Ação com impacto em outras funções do módulo"
          fechar={botaoFechar}
          icone={
            <Shield className="h-5 w-5 shrink-0 text-amber-600" {...OCULTO} />
          }
        />
        <div className={CORPO_AVISO}>
          <p className="text-sm text-slate-700">
            Este perfil possui {dependentes.length} função(ões) ativas que
            dependem desta visualização:
          </p>
          <ul className="my-2 space-y-1 text-sm text-slate-700">
            {dependentes.map((p) => (
              <li key={p.permissaoId}>✕ {p.nome}</li>
            ))}
          </ul>
          <p className="text-sm text-slate-600">
            Não é possível agir no módulo sem permissão para vê-lo. Ao
            confirmar, essas funções também serão desmarcadas.
          </p>
        </div>
        <div className={RODAPE_AVISO}>
          <BotaoAviso onClick={editor.cancelarDesativar}>
            Manter visualização
          </BotaoAviso>
          <BotaoAviso tipo="confirmar" onClick={editor.confirmarDesativar}>
            Desativar funções dependentes
          </BotaoAviso>
        </div>
      </div>
    </AvisoDecisao>
  );
}

function AvisoZero({ refAviso, voltar, confirmar }) {
  return (
    <AvisoDecisao
      aviso={refAviso}
      aoClicarFora={voltar}
      aria-labelledby="zero-perfil-title"
      {...DIALOGO_MODAL}
    >
      <div className={CARTAO_AVISO}>
        <CabecalhoAviso
          id="zero-perfil-title"
          titulo="Salvar sem nenhuma função?"
          subtitulo="Quem receber este perfil não vai conseguir entrar em nenhuma área do sistema."
          icone={
            <AlertTriangle
              className="h-5 w-5 shrink-0 text-amber-600"
              {...OCULTO}
            />
          }
        />
        <div className={RODAPE_AVISO}>
          <BotaoAviso autoFocus onClick={voltar}>
            Voltar e escolher
          </BotaoAviso>
          <BotaoAviso tipo="confirmar" onClick={confirmar}>
            Salvar assim mesmo
          </BotaoAviso>
        </div>
      </div>
    </AvisoDecisao>
  );
}

function AvisoExcluir({ editor, refAviso }) {
  const exclusao = editor.excluir;
  const confirmarComEnter = (e) => {
    if (e.key !== "Enter" || !exclusao.senha) return;
    e.preventDefault();
    exclusao.confirmar();
  };
  const iconeDoBotao = exclusao.excluindo ? (
    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
  ) : (
    <Trash2 className="h-4 w-4 shrink-0" {...OCULTO} />
  );
  return (
    <AvisoDecisao
      aviso={refAviso}
      aoClicarFora={exclusao.fechar}
      aria-labelledby="excluir-perfil-title"
      {...DIALOGO_MODAL}
    >
      <div className={CARTAO_AVISO}>
        <CabecalhoAviso
          id="excluir-perfil-title"
          titulo={`Excluir o perfil “${editor.perfil.nome}”?`}
          subtitulo="Ninguém usa este perfil. A exclusão não pode ser desfeita."
          icone={
            <Trash2 className="h-5 w-5 shrink-0 text-rose-600" {...OCULTO} />
          }
        />
        <div className={CORPO_AVISO}>
          <label
            className="block text-[12.5px] font-semibold leading-normal text-slate-800"
            htmlFor="excluir-perfil-senha"
          >
            Sua senha, para confirmar
          </label>
          <input
            id="excluir-perfil-senha"
            autoFocus
            type="password"
            autoComplete="off"
            className="h-11 w-full rounded-[10px] border border-slate-200 bg-white px-3 text-[16px] text-app-ink focus:border-app-accent focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-app-accent/25 max-[767px]:min-h-[44px]"
            value={exclusao.senha}
            disabled={exclusao.excluindo}
            aria-invalid={Boolean(exclusao.erro)}
            onChange={(e) => exclusao.mudarSenha(e.target.value)}
            onKeyDown={confirmarComEnter}
          />
          {exclusao.erro ? (
            <div
              className="mt-2 flex items-start gap-1.5 text-xs font-medium text-rose-600"
              {...ALERTA}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
              <span>{exclusao.erro}</span>
            </div>
          ) : null}
        </div>
        <div className={RODAPE_AVISO}>
          <BotaoAviso onClick={exclusao.fechar} disabled={exclusao.excluindo}>
            Cancelar
          </BotaoAviso>
          <button
            type="button"
            className={BOTAO_EXCLUIR_AVISO}
            disabled={exclusao.excluindo || !exclusao.senha}
            onClick={exclusao.confirmar}
          >
            {iconeDoBotao}
            Excluir perfil
          </button>
        </div>
      </div>
    </AvisoDecisao>
  );
}

// ---- tela ------------------------------------------------------------------------------------

export function GestaoPerfisTab(props) {
  const { onBack } = props;
  const canEdit = props.canEdit ?? false;
  const toast = useToast();
  const editor = useEditorPerfil(props);
  const gravando = editor.salvando;
  const excluirAberto = editor.modal === "excluir";
  const [busca, setBusca] = useState("");
  const [zeroAberto, setZeroAberto] = useState(false);
  const refDesativar = useRef(null);
  const refZero = useRef(null);
  const refExcluir = useRef(null);
  const fecharZero = () => setZeroAberto(false);
  // A caixa de busca é desta casca, o filtro das funções é do hook.
  if (editor.busca !== busca) editor.mudarBusca(busca);
  useBodyScrollLock(Boolean(editor.desativar) || excluirAberto || zeroAberto);
  useFocoPreso(
    refDesativar,
    Boolean(editor.desativar),
    editor.cancelarDesativar,
  );
  useFocoPreso(refZero, zeroAberto, fecharZero);
  useFocoPreso(refExcluir, excluirAberto, editor.excluir.fechar);

  const salvarPerfil = (evento, confirmouZero = false) => {
    evento?.preventDefault();
    // Mesmas 3 condições do botão desabilitado; não uso salvarDesabilitado inteiro porque ele inclui "existente sem alteração", que hoje ainda segue para o modal.
    const travado =
      !canEdit ||
      gravando ||
      editor.carregando ||
      editor.erroCarga ||
      editor.modeloVazio;
    if (travado) return;
    if (editor.modoNovo && !editor.nome.trim()) {
      toast.error("Informe o nome do perfil.");
      return;
    }
    if (editor.nomeRepetido) {
      toast.error(editor.mensagemRepetido);
      return;
    }
    if (editor.marcadas === 0 && confirmouZero !== true) {
      setZeroAberto(true);
      return;
    }
    if (confirmouZero === true) editor.salvarMesmoSemFuncao();
    else editor.salvar();
  };
  const confirmarZero = () => {
    fecharZero();
    salvarPerfil(undefined, true);
  };
  // Enter na busca não pode salvar o perfil.
  const barrarEnterNaBusca = (e) => {
    if (e.key === "Enter" && e.target.type === "search") e.preventDefault();
  };
  const titulo = editor.modoNovo
    ? "Novo perfil de acesso"
    : `Editar perfil: ${editor.tituloNome}`;
  const { salvarModal } = editor;

  return (
    <form
      noValidate
      className="pb-[72px] text-[14px] leading-[1.45] text-app-ink max-[767px]:pb-24"
      onSubmit={salvarPerfil}
      onKeyDown={barrarEnterNaBusca}
    >
      <Migalhas gravando={gravando} voltar={onBack} />
      <div
        data-testid="perfil-titulo-barra"
        className="mb-3.5 flex flex-wrap items-center justify-between gap-3"
      >
        <h2 className="truncate text-[22px] font-extrabold leading-tight text-app-ink max-[767px]:flex-1 max-[767px]:text-[18px]">
          {titulo}
        </h2>
      </div>
      {editor.modoNovo ? null : (
        <FaixaEdicao editor={editor} membros={editor.membrosAtivos} />
      )}
      <div className="grid [align-items:start] gap-5 grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <fieldset
            className="m-0 min-w-0 border-0 p-0"
            disabled={editor.campoDesabilitado}
          >
            <CartaoNome editor={editor} />
            <CartaoAtendimento editor={editor} />
            <CartaoFuncoes editor={editor} busca={busca} setBusca={setBusca} />
          </fieldset>
          <BarraSalvar editor={editor} podeEditar={canEdit} voltar={onBack} />
        </div>
        <aside data-testid="perfil-coluna-resumo" className="top-4 xl:sticky">
          <ResumoPerfilLateral
            marcadas={editor.marcadas}
            total={editor.totalFuncoes}
            atende={editor.atende}
            niveis={editor.niveisPorModulo}
            membros={editor.membrosAtivos}
            menu={editor.menu}
            modoNovo={editor.modoNovo}
          />
        </aside>
      </div>
      {editor.desativar ? (
        <AvisoDesativar editor={editor} refAviso={refDesativar} />
      ) : null}
      {zeroAberto ? (
        <AvisoZero
          refAviso={refZero}
          voltar={fecharZero}
          confirmar={confirmarZero}
        />
      ) : null}
      {excluirAberto && editor.perfil ? (
        <AvisoExcluir editor={editor} refAviso={refExcluir} />
      ) : null}

      <ModalSalvarPerfil
        aberto={editor.modal === "salvar"}
        perfilNome={editor.tituloNome}
        membros={salvarModal.membros}
        padraoBloqueado={salvarModal.padraoBloqueado}
        opcao={salvarModal.opcao}
        nomeNovo={salvarModal.nomeNovo}
        descricaoNovo={salvarModal.descricaoNovo}
        nomeRepetido={salvarModal.nomeRepetido}
        salvando={gravando}
        onOpcao={salvarModal.trocarOpcao}
        onNome={salvarModal.mudarNome}
        onDescricao={salvarModal.mudarDescricao}
        onConfirmar={salvarModal.confirmar}
        onFechar={editor.fecharModal}
      />
    </form>
  );
}
