// Janela "Salvar Alterações do Perfil". Sem regra de negócio: tudo chega por props.
// Portal próprio + useFocoPreso (padrão do AtribuirPerfilModal); o ViewportDialog ignora Esc dentro de campos.
import React, { useRef } from "react";
import { createPortal } from "react-dom";
import { Loader2, Lock, Shield, X } from "lucide-react";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";
import { useFocoPreso } from "../useFocoPreso";

const MSG_REPETIDO = "Já existe um perfil com este nome nesta clínica.";
const TITULO_JANELA = "Salvar Alterações do Perfil";
const ID_TITULO = "salvarPerfilTitulo";

const CLASSE_FUNDO =
  "fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4";
const CLASSE_PAINEL =
  "flex max-h-[90vh] w-full max-w-[560px] flex-col rounded-2xl bg-white shadow-2xl";
const CLASSE_CAMPO =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm";
const CLASSE_ROTULO = "mb-1 block text-xs font-semibold text-slate-700";
const CLASSE_NOTA = "mt-1 text-xs text-slate-600";
const CLASSE_BTN_CANCELAR =
  "rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40";
const CLASSE_BTN_CONFIRMAR =
  "rounded-lg bg-[#00a88e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40";

const teclaDeAtivar = (e) => e.key === "Enter" || e.key === " ";

function Opcao({
  marcada,
  bloqueada,
  desabilitada,
  focoInicial,
  onEscolher,
  titulo,
  children,
}) {
  const clicavel = !(bloqueada || desabilitada);
  const aoTeclar = (e) => {
    if (!clicavel || !teclaDeAtivar(e)) return;
    e.preventDefault();
    onEscolher();
  };
  const moldura = [
    "rounded-lg border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00a88e]",
    marcada ? "border-[#00a88e] bg-[#00a88e]/10" : "border-slate-200",
    clicavel ? "cursor-pointer hover:bg-slate-50" : "cursor-default opacity-80",
  ].join(" ");
  const bolinha = marcada ? "border-[#00a88e]" : "border-slate-300";

  return (
    <div
      className={moldura}
      role="button"
      aria-pressed={marcada}
      aria-disabled={!clicavel}
      tabIndex={clicavel ? 0 : -1}
      data-foco-inicial={focoInicial ? "" : undefined}
      onClick={clicavel ? onEscolher : undefined}
      onKeyDown={aoTeclar}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 grid size-4 shrink-0 place-items-center rounded-full border ${bolinha}`}
          aria-hidden
        >
          {marcada ? (
            <span className="size-2 rounded-full bg-[#00a88e]" />
          ) : null}
        </span>
        <div className="min-w-0 flex-1">
          <b className="flex flex-wrap items-center gap-2 text-sm text-slate-900">
            {titulo}
          </b>
          {children}
        </div>
      </div>
    </div>
  );
}

function SeloBloqueado() {
  return (
    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
      <Lock size={12} aria-hidden />
      Bloqueado
    </span>
  );
}

function Cabecalho({ perfilNome, travado, onFechar }) {
  return (
    <header className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4">
      <Shield
        size={20}
        className="mt-0.5 shrink-0 text-[#00a88e]"
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold text-slate-900" id={ID_TITULO}>
          {TITULO_JANELA}
        </h3>
        <p className="text-xs text-slate-500">
          Você fez alterações no perfil {perfilNome}. Como deseja aplicar?
        </p>
      </div>
      <button
        type="button"
        className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
        onClick={onFechar}
        disabled={travado}
        aria-label="Fechar"
        title="Fechar modal"
      >
        <X size={18} aria-hidden />
      </button>
    </header>
  );
}

function CampoTexto({ id, rotulo, ...entrada }) {
  return (
    <div>
      <label htmlFor={id} className={CLASSE_ROTULO}>
        {rotulo}
      </label>
      <input id={id} type="text" className={CLASSE_CAMPO} {...entrada} />
    </div>
  );
}

function OpcaoAtualizar({
  perfilNome,
  membros,
  padraoBloqueado,
  salvando,
  marcada,
  onEscolher,
}) {
  const titulo = padraoBloqueado
    ? `Atualizar modelo padrão (${perfilNome})`
    : `Atualizar o perfil existente (${perfilNome})`;
  const explicacao = padraoBloqueado
    ? "Modelos prontos do sistema são protegidos e não podem ser alterados diretamente. Crie um novo perfil abaixo."
    : "As permissões alteradas serão salvas no perfil existente e passarão a valer para todos os colaboradores vinculados a ele.";
  const mostrarMembros = !salvando && membros.length > 0;
  return (
    <Opcao
      marcada={marcada}
      bloqueada={padraoBloqueado}
      desabilitada={salvando}
      focoInicial={!padraoBloqueado}
      onEscolher={onEscolher}
      titulo={
        <>
          {titulo}
          {padraoBloqueado ? <SeloBloqueado /> : null}
        </>
      }
    >
      <p className={CLASSE_NOTA}>{explicacao}</p>
      {mostrarMembros ? (
        <p className="mt-1 text-xs font-medium text-slate-700">
          Utilizado por {membros.length}{" "}
          {membros.length === 1 ? "colaborador" : "colaboradores"}:{" "}
          {membros.join(", ")}
        </p>
      ) : null}
    </Opcao>
  );
}

function FormularioNovo({
  nomeNovo,
  descricaoNovo,
  nomeRepetido,
  salvando,
  onNome,
  onDescricao,
}) {
  return (
    <div className="space-y-3 rounded-lg bg-slate-50 p-3">
      <div>
        <CampoTexto
          id="salvarPerfilNome"
          rotulo="Nome do novo perfil *"
          value={nomeNovo}
          disabled={salvando}
          maxLength={50}
          placeholder="Ex: Atendimento Avançado, Médico Plantonista..."
          onChange={(e) => onNome(e.target.value)}
        />
        {nomeRepetido ? (
          <p
            className="mt-1 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800"
            role="alert"
          >
            {MSG_REPETIDO}
          </p>
        ) : null}
      </div>
      <CampoTexto
        id="salvarPerfilDescricao"
        rotulo="Descrição (opcional)"
        value={descricaoNovo}
        disabled={salvando}
        maxLength={200}
        placeholder="Breve descrição da função deste perfil"
        onChange={(e) => onDescricao(e.target.value)}
      />
    </div>
  );
}

function Rodape({ salvando, confirmarBloqueado, onFechar, onConfirmar }) {
  const rotuloConfirmar = salvando ? (
    <span className="inline-flex items-center gap-2">
      <Loader2 size={14} className="animate-spin" aria-hidden />
      Salvando…
    </span>
  ) : (
    "Confirmar e salvar"
  );
  return (
    <footer className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3">
      <button
        type="button"
        className={CLASSE_BTN_CANCELAR}
        disabled={salvando}
        onClick={onFechar}
      >
        Cancelar
      </button>
      <button
        type="button"
        className={CLASSE_BTN_CONFIRMAR}
        disabled={confirmarBloqueado}
        onClick={onConfirmar}
      >
        {rotuloConfirmar}
      </button>
    </footer>
  );
}

function Conteudo({
  perfilNome,
  membros,
  padraoBloqueado,
  opcao,
  nomeNovo,
  descricaoNovo,
  nomeRepetido,
  salvando,
  onOpcao,
  onNome,
  onDescricao,
  onConfirmar,
  onFechar,
}) {
  const painelRef = useRef(null);
  useBodyScrollLock(true);
  // Durante a gravação, Esc, X e fundo escuro não fecham.
  const fecharSeLivre = () => {
    if (!salvando) onFechar();
  };
  useFocoPreso(painelRef, true, fecharSeLivre);

  const criando = opcao === "novo";
  const nomeInvalido = nomeRepetido || !String(nomeNovo).trim();
  const confirmarBloqueado = salvando || (criando && nomeInvalido);
  const tocouNoFundo = (e) => {
    if (e.target === e.currentTarget) fecharSeLivre();
  };

  const janela = (
    <div className={CLASSE_FUNDO} onMouseDown={tocouNoFundo}>
      <div
        className={CLASSE_PAINEL}
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ID_TITULO}
      >
        <Cabecalho
          perfilNome={perfilNome}
          travado={salvando}
          onFechar={onFechar}
        />

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <OpcaoAtualizar
            perfilNome={perfilNome}
            membros={membros}
            padraoBloqueado={padraoBloqueado}
            salvando={salvando}
            marcada={opcao === "atualizar"}
            onEscolher={() => onOpcao("atualizar")}
          />

          <Opcao
            marcada={criando}
            desabilitada={salvando}
            focoInicial={padraoBloqueado}
            onEscolher={() => onOpcao("novo")}
            titulo="Criar um novo perfil com as edições feitas"
          >
            <p className={CLASSE_NOTA}>
              Mantém o perfil original intacto e cria um novo perfil de acesso
              na clínica com estas permissões específicas.
            </p>
          </Opcao>

          {criando ? (
            <FormularioNovo
              nomeNovo={nomeNovo}
              descricaoNovo={descricaoNovo}
              nomeRepetido={nomeRepetido}
              salvando={salvando}
              onNome={onNome}
              onDescricao={onDescricao}
            />
          ) : null}
        </div>

        <Rodape
          salvando={salvando}
          confirmarBloqueado={confirmarBloqueado}
          onFechar={onFechar}
          onConfirmar={onConfirmar}
        />
      </div>
    </div>
  );
  const destino = document.body;
  return createPortal(janela, destino);
}

export function ModalSalvarPerfil({ aberto, membros = [], ...resto }) {
  return aberto ? <Conteudo membros={membros} {...resto} /> : null;
}
