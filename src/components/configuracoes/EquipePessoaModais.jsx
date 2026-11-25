// Modais da ficha da pessoa: sair sem salvar, inativar colaborador (com conferência de senha),
// decisão ao salvar função personalizada, funções que dependem de outra, e a montagem do
// cadastro, da atribuição de perfil e do horário. O Esc e a trava de rolagem dos modais de
// acesso moram aqui, num lugar só.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { AtribuirPerfilModal } from "./AtribuirPerfilModal";
import { useFocoPreso } from "./useFocoPreso";
import DisponibilidadeProfissionalModal from "./DisponibilidadeProfissionalModal";
import UsuarioCadastroModal from "./UsuarioCadastroModal";

/** Trocar de aba com alteração de acesso não salva: confirmação antes de perder o que foi marcado. */
function ConfirmaSairSemSalvar({ onContinuar, onSair }) {
  const painelRef = useRef(null);
  useFocoPreso(painelRef, true, onContinuar);
  return createPortal(
    <div className="fixed inset-0 z-[300] grid place-items-center bg-slate-900/50 p-4">
      <div
        ref={painelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sairSemSalvarTitulo"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
      >
        <h3
          id="sairSemSalvarTitulo"
          className="mb-2 text-lg font-bold text-slate-900"
        >
          Sair sem salvar?
        </h3>
        <p className="mb-5 text-sm text-slate-500">
          As mudanças de acesso desta pessoa ainda não foram salvas e se perdem
          se você sair.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="toque:min-h-[44px]" onClick={onSair}>
            Sair sem salvar
          </button>
          <button
            type="button"
            className="toque:min-h-[44px]"
            data-foco-inicial=""
            onClick={onContinuar}
          >
            Continuar editando
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

const CAMPO_INATIVAR =
  "w-full rounded-[10px] border border-slate-200 bg-white px-3 text-[14px] leading-[21px] focus:border-app-accent focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-app-accent/25";

const FUNDO_MODAL =
  "fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4";
const CARTAO_MODAL =
  "flex max-h-[90vh] flex-col overflow-hidden rounded-[18px] bg-white text-app-ink shadow-[0_24px_60px_rgba(15,23,42,0.25)]";
const RODAPE_MODAL =
  "flex flex-wrap justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5";
const DESCRICAO_OPCAO = "text-[12.5px] leading-[1.5] text-slate-500";

const fecharPeloFundo = (aoFechar) => (e) => {
  if (e.target === e.currentTarget) aoFechar();
};

/** Inativar: pede a senha de quem inativa (conferida no navegador) e um motivo opcional. */
function InativarColaboradorModal({ pessoa, first, onClose, onDesativar }) {
  const [motivo, setMotivo] = useState("");
  const [senha, setSenha] = useState("");
  const [erroSenha, setErroSenha] = useState("");
  const [enviando, setEnviando] = useState(false);
  const fechar = () => {
    if (!enviando) onClose();
  };

  const confirmar = async () => {
    if (!senha) {
      setErroSenha("Informe sua senha para confirmar a inativação.");
      return;
    }
    setEnviando(true);
    setErroSenha("");
    try {
      // Sem sessão com e-mail, ou sem o serviço de login, a conferência é pulada (herdado).
      if (supabase?.auth) {
        const { data } = await supabase.auth.getSession();
        const email = data?.session?.user?.email;
        if (email) {
          const { error } = await supabase.auth.signInWithPassword({
            email,
            password: senha,
          });
          if (error) {
            setErroSenha("Senha incorreta. Verifique e tente novamente.");
            return;
          }
        }
      }
      const motivoLimpo = motivo.trim();
      if (motivoLimpo) await onDesativar?.(pessoa, motivoLimpo);
      else await onDesativar?.(pessoa);
      onClose();
    } catch (e) {
      setErroSenha(e?.message || "Erro ao processar inativação.");
    } finally {
      setEnviando(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4"
      onMouseDown={fecharPeloFundo(fechar)}
    >
      <div
        className="max-h-[calc(100dvh-2rem)] w-full max-w-[460px] overflow-auto rounded-[18px] bg-white text-app-ink shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inativar-modal-title"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h3 id="inativar-modal-title" className="m-0 text-base font-bold">
            Inativar colaborador?
          </h3>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-[10px] border-0 bg-transparent text-slate-500 hover:bg-slate-100"
            aria-label="Fechar"
            disabled={enviando}
            onClick={fechar}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="grid gap-3 px-5 py-4">
          <p className="m-0 text-sm text-slate-600">
            O histórico, os atendimentos e os prontuários de {first} ficam
            preservados. A pessoa deixa de entrar no sistema.
          </p>
          <div>
            <label
              htmlFor="inativar-colaborador-senha"
              className="mb-1 block text-sm font-semibold"
            >
              Sua senha *
            </label>
            <input
              id="inativar-colaborador-senha"
              type="password"
              autoComplete="current-password"
              className={`h-11 ${CAMPO_INATIVAR}`}
              placeholder="Digite sua senha de acesso"
              value={senha}
              disabled={enviando}
              onChange={(e) => {
                setSenha(e.target.value);
                setErroSenha("");
              }}
            />
            {erroSenha && (
              <div
                className="mt-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] leading-normal text-red-700"
                role="alert"
              >
                {erroSenha}
              </div>
            )}
          </div>
          <div>
            <label
              htmlFor="inativar-colaborador-motivo"
              className="mb-1 block text-sm font-semibold"
            >
              Motivo (opcional)
            </label>
            <textarea
              id="inativar-colaborador-motivo"
              className={`h-[84px] py-2.5 ${CAMPO_INATIVAR}`}
              placeholder="Ex.: desligamento, licença médica…"
              maxLength={500}
              value={motivo}
              disabled={enviando}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            className="h-10 rounded-[10px] border border-slate-200 bg-white px-4 text-base font-bold text-app-ink max-sm:grow"
            disabled={enviando}
            onClick={fechar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="h-10 rounded-[10px] border border-rose-600 bg-rose-600 px-4 text-base font-bold text-white max-sm:grow"
            disabled={enviando}
            onClick={confirmar}
          >
            {enviando && (
              <Loader2
                className="mr-1 inline h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            )}
            Desativar {first}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Funções marcadas à mão que mudam o perfil base: atualizar o perfil, ou criar um novo. */
function DecisaoSalvarModal({ acesso, first }) {
  const {
    draftPerfilObj,
    draftProfileType,
    decisaoTipo,
    setDecisaoTipo,
    decisaoNome,
    setDecisaoNome,
    decisaoDescricao,
    setDecisaoDescricao,
    decisaoErro,
    salvandoDecisao,
    isNomeDuplicado,
    nomesDosMembros,
    handleExecutarDecisaoSalvar,
    fecharDecisao,
  } = acesso;
  const ehClinica = draftProfileType === "cli";
  const nomePerfil = draftPerfilObj?.nome || "perfil";
  const escolher = (tipo) => {
    if (!salvandoDecisao) setDecisaoTipo(tipo);
  };
  const cartao = (tipo, titulo, descricao, extra) => {
    const ligado = decisaoTipo === tipo;
    return (
      <div
        className={`mb-2.5 cursor-pointer rounded-xl border-2 p-3 text-left ${ligado ? "border-app-accent bg-app-accent/[0.07]" : "border-slate-200 bg-white"}`}
      >
        <button
          type="button"
          role="radio"
          aria-checked={ligado}
          className="flex w-full cursor-pointer items-start gap-3 border-0 bg-transparent p-0 text-left"
          onClick={() => escolher(tipo)}
        >
          <span
            className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-[50%] border-2 bg-white ${ligado ? "border-app-accent" : "border-slate-300"}`}
          >
            {ligado && (
              <span className="size-2.5 rounded-[50%] bg-app-accent" />
            )}
          </span>
          <span>
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-bold">{titulo}</span>
            </span>
            <span className={`mt-1 block ${DESCRICAO_OPCAO}`}>{descricao}</span>
          </span>
        </button>
        {extra}
      </div>
    );
  };

  return createPortal(
    <div className={FUNDO_MODAL} onMouseDown={fecharPeloFundo(fecharDecisao)}>
      <div
        className={`${CARTAO_MODAL} w-[min(560px,100%)]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="decisao-modal-title"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-amber-50">
              <AlertTriangle
                size={18}
                className="text-amber-600"
                aria-hidden="true"
              />
            </span>
            <div>
              <h3
                id="decisao-modal-title"
                className="text-base font-bold leading-[1.3]"
              >
                Salvar Permissões Personalizadas
              </h3>
              <p className={`m-0 mt-0.5 ${DESCRICAO_OPCAO}`}>
                Você mudou as funções de {first} em relação ao perfil{" "}
                {nomePerfil}. Escolha o que fazer com elas.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-[10px] text-slate-500 hover:bg-slate-100"
            aria-label="Fechar"
            disabled={salvandoDecisao}
            onClick={fecharDecisao}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
          {nomesDosMembros.length > 0 && (
            <p className={`mb-3 mt-1 ${DESCRICAO_OPCAO}`}>
              Utilizado por {nomesDosMembros.length} colaborador(es):{" "}
              {nomesDosMembros.slice(0, 3).join(", ")}
              {nomesDosMembros.length > 3 &&
                ` e mais ${nomesDosMembros.length - 3}`}
            </p>
          )}
          <div role="radiogroup" aria-label="Como salvar as funções">
            {ehClinica ? (
              cartao(
                "existente",
                `Atualizar o perfil existente (${nomePerfil})`,
                "As funções novas passam a valer para todos que usam este perfil.",
              )
            ) : (
              <div
                role="radio"
                aria-checked="false"
                aria-disabled="true"
                className="mb-2.5 cursor-default rounded-xl border-2 border-slate-200 bg-white p-3 text-left opacity-70"
              >
                <span className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-[50%] border-2 border-slate-300 bg-white" />
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{`Atualizar modelo padrão (${nomePerfil})`}</span>
                      <span className="flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold leading-[1.5] text-slate-500">
                        Somente leitura
                      </span>
                    </span>
                    <span className={`mt-1 block ${DESCRICAO_OPCAO}`}>
                      Os modelos do sistema são protegidos e não podem ser
                      alterados.
                    </span>
                  </span>
                </span>
              </div>
            )}
            {cartao(
              "novo",
              `Criar um novo perfil e já vincular a ${first}`,
              "O perfil atual continua como está; só esta pessoa passa a usar o novo.",
              decisaoTipo === "novo" && (
                <div className="mt-2.5 grid gap-3 rounded-[10px] bg-slate-50 p-3 text-left">
                  <div className="grid gap-1">
                    <label
                      htmlFor="decisao-nome-perfil"
                      className="text-[12.5px] font-semibold leading-[1.5] text-slate-800"
                    >
                      Nome do novo perfil *
                    </label>
                    <input
                      id="decisao-nome-perfil"
                      type="text"
                      className={`h-11 ${CAMPO_INATIVAR}`}
                      placeholder="Ex: Atendimento Avançado, Médico Plantonista..."
                      value={decisaoNome}
                      disabled={salvandoDecisao}
                      onChange={(e) => setDecisaoNome(e.target.value)}
                    />
                    {isNomeDuplicado && (
                      <span className="mt-1 block rounded-lg bg-red-50 px-3 py-2 text-xs leading-[1.5] text-red-800">
                        Já existe um perfil com este nome nesta clínica.
                      </span>
                    )}
                  </div>
                  <div className="grid gap-1">
                    <label
                      htmlFor="decisao-descricao-perfil"
                      className="text-[12.5px] font-semibold leading-[1.5] text-slate-800"
                    >
                      Descrição (opcional)
                    </label>
                    <input
                      id="decisao-descricao-perfil"
                      type="text"
                      className={`h-11 ${CAMPO_INATIVAR}`}
                      value={decisaoDescricao}
                      disabled={salvandoDecisao}
                      onChange={(e) => setDecisaoDescricao(e.target.value)}
                    />
                  </div>
                </div>
              ),
            )}
          </div>
          {decisaoErro && (
            <div
              className="mt-3 flex items-start gap-2 rounded-[10px] border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] leading-normal text-red-700"
              role="alert"
            >
              {decisaoErro}
            </div>
          )}
        </div>
        <div className={RODAPE_MODAL}>
          <button
            type="button"
            className="h-10 cursor-pointer rounded-[10px] border border-slate-200 bg-white px-4 text-sm font-bold leading-[1.5] text-slate-800 hover:bg-slate-100 max-sm:grow"
            disabled={salvandoDecisao}
            onClick={fecharDecisao}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="h-10 cursor-pointer rounded-[10px] bg-app-accent px-4 text-sm font-bold leading-[1.5] text-white hover:bg-[#00977F] max-sm:grow"
            disabled={salvandoDecisao}
            onClick={handleExecutarDecisaoSalvar}
          >
            {salvandoDecisao ? "Salvando…" : "Confirmar e salvar"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Desmarcar uma função de entrada derruba as que dependem dela: pede confirmação. */
function DependentesModal({ pendente, onManter, onConfirmar }) {
  return createPortal(
    <div className={FUNDO_MODAL} onMouseDown={fecharPeloFundo(onManter)}>
      <div
        className={`${CARTAO_MODAL} w-[min(480px,100%)]`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dependentes-modal-title"
      >
        <div className="overflow-auto px-5 py-[18px]">
          <h3
            id="dependentes-modal-title"
            className="mb-2 mt-0 text-base font-bold"
          >
            Desativar função de base?
          </h3>
          <p className="m-0 text-sm text-slate-600">
            Este perfil possui {pendente.dependentes.length} função(ões) ativas
            que dependem desta visualização:
          </p>
          <ul className="mb-0 mt-2 pl-5 text-sm">
            {pendente.dependentes.map((p) => (
              <li key={p.permissaoId}>{p.nome}</li>
            ))}
          </ul>
        </div>
        <div className={`${RODAPE_MODAL} items-center`}>
          <button
            type="button"
            className="toque:min-h-[44px]"
            data-foco-inicial=""
            onClick={onManter}
          >
            Manter visualização
          </button>
          <button
            type="button"
            className="toque:min-h-[44px]"
            onClick={onConfirmar}
          >
            Desativar funções dependentes
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function EquipePessoaModais({
  pessoa,
  nome,
  first,
  isSelf,
  canManageUsers,
  perfisAcesso,
  permissoes,
  permissionsByProfile,
  acesso,
  irParaAba,
  setTab,
  abaPendente,
  setAbaPendente,
  showAtribuirPerfil,
  setShowAtribuirPerfil,
  confirmarAtribuirPerfil,
  showCadastro,
  setShowCadastro,
  aoSalvarCadastro,
  showInativar,
  setShowInativar,
  onDesativar,
  showAvailability,
  setShowAvailability,
  refreshAvailability,
}) {
  const { descartarAcesso, confirmacaoDesativarRaiz, showDecisao } = acesso;

  // Esc e rolagem dos modais de acesso: dependentes primeiro, depois a decisão (se não está salvando).
  const algumAberto = Boolean(confirmacaoDesativarRaiz) || showDecisao;
  const acessoVivo = useRef(acesso);
  useEffect(() => {
    acessoVivo.current = acesso;
  });
  useEffect(() => {
    if (!algumAberto) return undefined;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const aoTeclar = (e) => {
      if (e.key !== "Escape") return;
      const atual = acessoVivo.current;
      if (atual.confirmacaoDesativarRaiz) atual.fecharConfirmacaoRaiz();
      else if (atual.showDecisao && !atual.salvandoDecisao)
        atual.fecharDecisao();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.body.style.overflow = overflowAnterior;
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [algumAberto]);

  return (
    <>
      {showCadastro && (
        <UsuarioCadastroModal
          pessoa={pessoa}
          isSelf={isSelf}
          canManageUsers={canManageUsers}
          onAlterarAcesso={() => {
            setShowCadastro(false);
            irParaAba("acesso");
            window.requestAnimationFrame(() =>
              document
                .querySelector(
                  '[role="tablist"][aria-label="Informações da pessoa"]',
                )
                ?.scrollIntoView?.({ behavior: "smooth", block: "start" }),
            );
          }}
          onClose={() => setShowCadastro(false)}
          onMediaAtualizada={aoSalvarCadastro}
          onSaved={aoSalvarCadastro}
        />
      )}
      {showInativar && (
        <InativarColaboradorModal
          pessoa={pessoa}
          nome={nome}
          first={first}
          onClose={() => setShowInativar(false)}
          onDesativar={onDesativar}
        />
      )}
      {showAvailability && (
        <DisponibilidadeProfissionalModal
          roleUserId={pessoa.id}
          nome={nome}
          onClose={() => setShowAvailability(false)}
          onSaved={refreshAvailability}
        />
      )}
      {showDecisao && <DecisaoSalvarModal acesso={acesso} first={first} />}
      {confirmacaoDesativarRaiz && (
        <DependentesModal
          pendente={confirmacaoDesativarRaiz}
          onManter={acesso.fecharConfirmacaoRaiz}
          onConfirmar={acesso.confirmarDesativarRaiz}
        />
      )}
      {abaPendente && (
        <ConfirmaSairSemSalvar
          onContinuar={() => setAbaPendente(null)}
          onSair={() => {
            descartarAcesso();
            setTab(abaPendente);
            setAbaPendente(null);
          }}
        />
      )}
      <AtribuirPerfilModal
        aberto={showAtribuirPerfil}
        pessoa={pessoa}
        perfis={perfisAcesso}
        permissionsByProfile={permissionsByProfile || {}}
        catalogo={permissoes}
        onConfirmar={confirmarAtribuirPerfil}
        onFechar={() => setShowAtribuirPerfil(false)}
      />
    </>
  );
}
