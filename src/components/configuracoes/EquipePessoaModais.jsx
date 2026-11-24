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
        <h3 id="sairSemSalvarTitulo" className="mb-2 text-lg font-bold text-slate-900">
          Sair sem salvar?
        </h3>
        <p className="mb-5 text-sm text-slate-500">
          As mudanças de acesso desta pessoa ainda não foram salvas e se perdem se você sair.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-s toque:min-h-[44px]" onClick={onSair}>
            Sair sem salvar
          </button>
          <button
            type="button"
            className="btn-p toque:min-h-[44px]"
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
          const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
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
    <div className="inativar-modal-backdrop" onMouseDown={fecharPeloFundo(fechar)}>
      <div
        className="inativar-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inativar-modal-title"
      >
        <div className="inativar-modal-head">
          <h3 id="inativar-modal-title" className="m-0 text-base font-bold">
            Inativar colaborador?
          </h3>
          <button
            type="button"
            className="inativar-modal-close"
            aria-label="Fechar"
            disabled={enviando}
            onClick={fechar}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="inativar-modal-body">
          <p className="m-0 text-sm text-slate-600">
            O histórico, os atendimentos e os prontuários de {first} ficam preservados. A pessoa
            deixa de entrar no sistema.
          </p>
          <div>
            <label htmlFor="inativar-colaborador-senha" className="mb-1 block text-sm font-semibold">
              Sua senha *
            </label>
            <input
              id="inativar-colaborador-senha"
              type="password"
              autoComplete="current-password"
              className="inativar-modal-input-password"
              placeholder="Digite sua senha de acesso"
              value={senha}
              disabled={enviando}
              onChange={(e) => {
                setSenha(e.target.value);
                setErroSenha("");
              }}
            />
            {erroSenha && (
              <div className="inativar-modal-error-msg mt-2" role="alert">
                {erroSenha}
              </div>
            )}
          </div>
          <div>
            <label htmlFor="inativar-colaborador-motivo" className="mb-1 block text-sm font-semibold">
              Motivo (opcional)
            </label>
            <textarea
              id="inativar-colaborador-motivo"
              className="inativar-modal-textarea"
              placeholder="Ex.: desligamento, licença médica…"
              maxLength={500}
              value={motivo}
              disabled={enviando}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </div>
        </div>
        <div className="inativar-modal-footer">
          <button type="button" disabled={enviando} onClick={fechar}>
            Cancelar
          </button>
          <button type="button" className="btn-d" disabled={enviando} onClick={confirmar}>
            {enviando && <Loader2 className="mr-1 inline h-4 w-4 animate-spin" aria-hidden="true" />}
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
  const cartao = (tipo, titulo, descricao, extra) => (
    <div className={`decisao-opcao-card${decisaoTipo === tipo ? " on" : ""}`}>
      <button
        type="button"
        role="radio"
        aria-checked={decisaoTipo === tipo}
        className="decisao-opcao-box"
        style={{ width: "100%", padding: 0, border: 0, background: "none", textAlign: "left", cursor: "pointer" }}
        onClick={() => escolher(tipo)}
      >
        <span className="decisao-radio">
          {decisaoTipo === tipo && <span className="decisao-radio-inner" />}
        </span>
        <span>
          <span className="decisao-opcao-head">
            <span className="decisao-opcao-title">{titulo}</span>
          </span>
          <span className="decisao-opcao-desc block">{descricao}</span>
        </span>
      </button>
      {extra}
    </div>
  );

  return createPortal(
    <div className="acesso-modal-backdrop" onMouseDown={fecharPeloFundo(fecharDecisao)}>
      <div
        className="decisao-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="decisao-modal-title"
      >
        <div className="decisao-modal-head">
          <div className="decisao-head-left">
            <span className="decisao-head-icon">
              <AlertTriangle size={18} className="text-amber-600" aria-hidden="true" />
            </span>
            <div>
              <h3 id="decisao-modal-title" className="decisao-title">
                Salvar Permissões Personalizadas
              </h3>
              <p className="decisao-subtitle">
                Você mudou as funções de {first} em relação ao perfil {nomePerfil}. Escolha o que
                fazer com elas.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="decisao-close-btn"
            aria-label="Fechar"
            disabled={salvandoDecisao}
            onClick={fecharDecisao}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="decisao-modal-body">
          {nomesDosMembros.length > 0 && (
            <p className="decisao-opcao-desc mb-3">
              Utilizado por {nomesDosMembros.length} colaborador(es): {nomesDosMembros.slice(0, 3).join(", ")}
              {nomesDosMembros.length > 3 && ` e mais ${nomesDosMembros.length - 3}`}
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
              <div role="radio" aria-checked="false" aria-disabled="true" className="decisao-opcao-card disabled">
                <span className="decisao-opcao-box">
                  <span className="decisao-radio" />
                  <span>
                    <span className="decisao-opcao-head">
                      <span className="decisao-opcao-title">{`Atualizar modelo padrão (${nomePerfil})`}</span>
                      <span className="decisao-badge-lock">Somente leitura</span>
                    </span>
                    <span className="decisao-opcao-desc block">
                      Os modelos do sistema são protegidos e não podem ser alterados.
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
                <div className="decisao-form-group">
                  <div className="decisao-field">
                    <label htmlFor="decisao-nome-perfil" className="decisao-label">
                      Nome do novo perfil *
                    </label>
                    <input
                      id="decisao-nome-perfil"
                      type="text"
                      className="decisao-input"
                      placeholder="Ex: Atendimento Avançado, Médico Plantonista..."
                      value={decisaoNome}
                      disabled={salvandoDecisao}
                      onChange={(e) => setDecisaoNome(e.target.value)}
                    />
                    {isNomeDuplicado && (
                      <span className="decisao-erro-duplicado block">
                        Já existe um perfil com este nome nesta clínica.
                      </span>
                    )}
                  </div>
                  <div className="decisao-field">
                    <label htmlFor="decisao-descricao-perfil" className="decisao-label">
                      Descrição (opcional)
                    </label>
                    <input
                      id="decisao-descricao-perfil"
                      type="text"
                      className="decisao-input"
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
            <div className="decisao-error-box mt-3" role="alert">
              {decisaoErro}
            </div>
          )}
        </div>
        <div className="decisao-modal-foot">
          <button type="button" className="decisao-btn-cancel" disabled={salvandoDecisao} onClick={fecharDecisao}>
            Cancelar
          </button>
          <button
            type="button"
            className="decisao-btn-confirm"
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
    <div className="acesso-modal-backdrop" onMouseDown={fecharPeloFundo(onManter)}>
      <div
        className="acesso-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dependentes-modal-title"
        style={{ width: "min(480px, 100%)" }}
      >
        <div className="acesso-modal-body">
          <h3 id="dependentes-modal-title" className="mb-2 mt-0 text-base font-bold">
            Desativar função de base?
          </h3>
          <p className="m-0 text-sm text-slate-600">
            Este perfil possui {pendente.dependentes.length} função(ões) ativas que dependem desta
            visualização:
          </p>
          <ul className="mb-0 mt-2 pl-5 text-sm">
            {pendente.dependentes.map((p) => (
              <li key={p.permissaoId}>{p.nome}</li>
            ))}
          </ul>
        </div>
        <div className="acesso-modal-footer">
          <button type="button" className="btn-s toque:min-h-[44px]" data-foco-inicial="" onClick={onManter}>
            Manter visualização
          </button>
          <button type="button" className="btn-p toque:min-h-[44px]" onClick={onConfirmar}>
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
      else if (atual.showDecisao && !atual.salvandoDecisao) atual.fecharDecisao();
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
              document.querySelector(".equipe-pessoa .ptabs")?.scrollIntoView?.({ behavior: "smooth", block: "start" }),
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
