// Janela "Salvar Novo Perfil de Acesso": o convite com permissões mexidas pede um nome antes de criar o acesso.
import React, { useEffect, useRef, useState } from "react";
import { criarPerfilComPermissoes } from "./gestaoUsuariosUtils";

/**
 * O nome e a descrição sugeridos vêm de fora e só valem na abertura (a janela é montada ao abrir).
 * `aoUsarPerfil(perfil)` cria o acesso com o perfil novo; o erro dele sobe para cá e vira o segundo toast.
 */
export function SalvarPerfilModal({
  nomeInicial,
  descricaoInicial,
  permissoes,
  fetchHeaders,
  salvando,
  aoSalvando,
  aoUsarPerfil,
  aoFechar,
  painelRef,
  toast,
}) {
  const [nome, setNome] = useState(nomeInicial);
  const [descricao, setDescricao] = useState(descricaoInicial);
  const [erro, setErro] = useState("");
  const nomeRef = useRef(null);

  useEffect(() => {
    nomeRef.current?.focus();
  }, []);

  async function confirmar() {
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro("Informe um nome para o novo perfil.");
      nomeRef.current?.focus();
      return;
    }
    setErro("");
    aoSalvando(true);
    try {
      const perfil = await criarPerfilComPermissoes({
        nome: nomeLimpo,
        descricao: descricao.trim(),
        permissoes,
        fetchHeaders,
      });
      await aoUsarPerfil(perfil);
      aoFechar();
    } catch (err) {
      toast.error(err?.message || "Erro ao criar novo perfil.");
    } finally {
      aoSalvando(false);
    }
  }

  return (
    <div className="profile-modal-backdrop">
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="novo-perfil-titulo"
        className="profile-modal-card"
      >
        <div className="profile-modal-head">
          <h3 id="novo-perfil-titulo" className="section-title">
            Salvar Novo Perfil de Acesso
          </h3>
        </div>
        <div className="profile-modal-body">
          <div className="field-group">
            <label className="field-label" htmlFor="novo-perfil-nome">
              Nome do Novo Perfil
            </label>
            <input
              id="novo-perfil-nome"
              ref={nomeRef}
              type="text"
              className={`input-control${erro ? " has-error" : ""}`}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              aria-invalid={erro ? "true" : undefined}
            />
            {erro ? <p className="field-error-msg">{erro}</p> : null}
          </div>
          <div className="field-group" style={{ marginTop: 14 }}>
            <label className="field-label" htmlFor="novo-perfil-descricao">
              Descrição
            </label>
            <textarea
              id="novo-perfil-descricao"
              className="input-control"
              style={{ height: "auto", minHeight: 72, padding: "10px 12px" }}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </div>
        </div>
        <div className="profile-modal-foot">
          <button
            type="button"
            className="invite-footer-button btn-cancel"
            disabled={salvando}
            onClick={aoFechar}
          >
            Voltar e revisar
          </button>
          <button
            type="button"
            className="invite-footer-button btn-submit"
            disabled={salvando}
            onClick={confirmar}
          >
            {salvando ? "Salvando..." : "Salvar perfil e criar acesso"}
          </button>
        </div>
      </div>
    </div>
  );
}
