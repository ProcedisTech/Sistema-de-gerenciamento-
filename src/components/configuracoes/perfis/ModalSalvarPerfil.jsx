// Janela "Salvar Alterações do Perfil". Sem regra de negócio: tudo chega por props.
// Portal próprio + useFocoPreso (padrão do AtribuirPerfilModal); o ViewportDialog ignora Esc dentro de campos.
import React, { useRef } from "react";
import { createPortal } from "react-dom";
import { Loader2, Lock, Shield, X } from "lucide-react";
import { useBodyScrollLock } from "../../../hooks/useBodyScrollLock";
import { useFocoPreso } from "../useFocoPreso";

const MSG_REPETIDO = "Já existe um perfil com este nome nesta clínica.";

function Opcao({
  marcada,
  bloqueada,
  desabilitada,
  focoInicial,
  onEscolher,
  titulo,
  children,
}) {
  const clicavel = !bloqueada && !desabilitada;
  return (
    <div
      role="button"
      tabIndex={clicavel ? 0 : -1}
      aria-pressed={marcada}
      data-foco-inicial={focoInicial ? "" : undefined}
      aria-disabled={!clicavel}
      onClick={clicavel ? onEscolher : undefined}
      onKeyDown={(e) => {
        if (clicavel && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onEscolher();
        }
      }}
      className={`rounded-lg border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00a88e] ${
        marcada ? "border-[#00a88e] bg-[#00a88e]/10" : "border-slate-200"
      } ${clicavel ? "cursor-pointer hover:bg-slate-50" : "cursor-default opacity-80"}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-1 grid size-4 shrink-0 place-items-center rounded-full border ${
            marcada ? "border-[#00a88e]" : "border-slate-300"
          }`}
        >
          {marcada && <span className="size-2 rounded-full bg-[#00a88e]" />}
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
  const confirmarBloqueado =
    salvando || (criando && (nomeRepetido || !String(nomeNovo).trim()));

  return createPortal(
    <div
      className="fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) fecharSeLivre();
      }}
    >
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="salvarPerfilTitulo"
        className="flex max-h-[90vh] w-full max-w-[560px] flex-col rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4">
          <Shield
            size={20}
            className="mt-0.5 shrink-0 text-[#00a88e]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <h3
              id="salvarPerfilTitulo"
              className="text-base font-semibold text-slate-900"
            >
              Salvar Alterações do Perfil
            </h3>
            <p className="text-xs text-slate-500">
              Você fez alterações no perfil {perfilNome}. Como deseja aplicar?
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            title="Fechar modal"
            disabled={salvando}
            onClick={onFechar}
            className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <Opcao
            marcada={opcao === "atualizar"}
            bloqueada={padraoBloqueado}
            focoInicial={!padraoBloqueado}
            desabilitada={salvando}
            onEscolher={() => onOpcao("atualizar")}
            titulo={
              <>
                {padraoBloqueado
                  ? `Atualizar modelo padrão (${perfilNome})`
                  : `Atualizar o perfil existente (${perfilNome})`}
                {padraoBloqueado && (
                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    <Lock size={12} aria-hidden="true" />
                    Bloqueado
                  </span>
                )}
              </>
            }
          >
            <p className="mt-1 text-xs text-slate-600">
              {padraoBloqueado
                ? "Modelos prontos do sistema são protegidos e não podem ser alterados diretamente. Crie um novo perfil abaixo."
                : "As permissões alteradas serão salvas no perfil existente e passarão a valer para todos os colaboradores vinculados a ele."}
            </p>
            {!salvando && membros.length > 0 && (
              <p className="mt-1 text-xs font-medium text-slate-700">
                Utilizado por {membros.length}{" "}
                {membros.length === 1 ? "colaborador" : "colaboradores"}:{" "}
                {membros.join(", ")}
              </p>
            )}
          </Opcao>

          <Opcao
            marcada={criando}
            focoInicial={padraoBloqueado}
            desabilitada={salvando}
            onEscolher={() => onOpcao("novo")}
            titulo="Criar um novo perfil com as edições feitas"
          >
            <p className="mt-1 text-xs text-slate-600">
              Mantém o perfil original intacto e cria um novo perfil de acesso
              na clínica com estas permissões específicas.
            </p>
          </Opcao>

          {criando && (
            <div className="space-y-3 rounded-lg bg-slate-50 p-3">
              <div>
                <label
                  htmlFor="salvarPerfilNome"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Nome do novo perfil *
                </label>
                <input
                  id="salvarPerfilNome"
                  type="text"
                  value={nomeNovo}
                  maxLength={50}
                  disabled={salvando}
                  placeholder="Ex: Atendimento Avançado, Médico Plantonista..."
                  onChange={(e) => onNome(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {nomeRepetido && (
                  <p
                    role="alert"
                    className="mt-1 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800"
                  >
                    {MSG_REPETIDO}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="salvarPerfilDescricao"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Descrição (opcional)
                </label>
                <input
                  id="salvarPerfilDescricao"
                  type="text"
                  value={descricaoNovo}
                  maxLength={200}
                  disabled={salvando}
                  placeholder="Breve descrição da função deste perfil"
                  onChange={(e) => onDescricao(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}
        </div>

        <footer className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            onClick={onFechar}
            disabled={salvando}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-40"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={confirmarBloqueado}
            className="rounded-lg bg-[#00a88e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {salvando ? (
              <span className="inline-flex items-center gap-2">
                <Loader2
                  size={14}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Salvando…
              </span>
            ) : (
              "Confirmar e salvar"
            )}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export function ModalSalvarPerfil({ aberto, membros = [], ...resto }) {
  return aberto ? <Conteudo membros={membros} {...resto} /> : null;
}
