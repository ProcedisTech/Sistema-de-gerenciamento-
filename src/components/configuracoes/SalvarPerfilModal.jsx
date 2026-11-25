// Janela "Salvar Novo Perfil de Acesso": o convite com permissões mexidas pede um nome antes de criar o acesso.
import React, { useEffect, useRef, useState } from "react";
import { criarPerfilComPermissoes } from "./gestaoUsuariosUtils";

const CAIXA_TEXTO =
  "w-full rounded-[10px] border px-3 text-[13.5px] text-app-ink focus:[outline:none] focus:shadow-[0_0_0_3px_rgba(0,168,142,0.12)] toque:text-[16px]";
const BOTAO_RODAPE =
  "flex h-10 items-center justify-center gap-1.5 rounded-[10px] border px-5 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent toque:h-11";

function Campo({ rotulo, id, className = "", children }) {
  return (
    <div className={`flex flex-col ${className}`}>
      <label
        className="mb-[5px] text-[13px] font-semibold text-slate-800"
        htmlFor={id}
      >
        {rotulo}
      </label>
      {children}
    </div>
  );
}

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
    <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-900/70 p-4 text-[14px] leading-[1.45] text-app-ink backdrop-blur-sm">
      <div
        ref={painelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="novo-perfil-titulo"
        className="flex w-full max-w-[560px] flex-col overflow-hidden rounded-[18px] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.3)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h3
            id="novo-perfil-titulo"
            className="flex items-center gap-2 text-[15px] font-bold text-app-ink"
          >
            Salvar Novo Perfil de Acesso
          </h3>
        </div>
        <div className="overflow-auto px-4 py-3">
          <Campo rotulo="Nome do Novo Perfil" id="novo-perfil-nome">
            <input
              id="novo-perfil-nome"
              ref={nomeRef}
              type="text"
              className={`${CAIXA_TEXTO} h-10 toque:h-11 ${erro ? "border-red-500 bg-[#fffafa] focus:border-red-500" : "border-slate-200 bg-white focus:border-app-accent"}`}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              aria-invalid={erro ? "true" : undefined}
              data-invalido={erro ? "true" : undefined}
            />
            {erro ? (
              <p className="mt-1 text-[12px] text-red-500">{erro}</p>
            ) : null}
          </Campo>
          <Campo
            rotulo="Descrição"
            id="novo-perfil-descricao"
            className="mt-3.5"
          >
            <textarea
              id="novo-perfil-descricao"
              className={`${CAIXA_TEXTO} min-h-[72px] border-slate-200 bg-white py-2.5 focus:border-app-accent`}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
          </Campo>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            className={`${BOTAO_RODAPE} border-slate-200 bg-white font-semibold text-slate-800 enabled:hover:bg-slate-100`}
            disabled={salvando}
            onClick={aoFechar}
          >
            Voltar e revisar
          </button>
          <button
            type="button"
            className={`${BOTAO_RODAPE} border-app-accent bg-app-accent font-bold text-white enabled:hover:bg-[#00977F]`}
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
