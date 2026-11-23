// Lista de módulos do editor de perfil: nível por módulo e funções uma a uma. Só props, sem regra.
import React from "react";
import { KeyRound } from "lucide-react";
import { ICONES_MODULO } from "./catalogoModulos";

function Funcao({ funcao, desabilitado, onAlternar }) {
  const nomeId = `fn-${funcao.permissaoId}`;
  const descId = `fd-${funcao.permissaoId}`;
  return (
    <div className="min-w-0">
      <label
        className={`perm-item toque:min-h-[44px]${funcao.marcada ? " on" : ""}`}
      >
        <input
          type="checkbox"
          checked={funcao.marcada}
          disabled={desabilitado}
          aria-labelledby={nomeId}
          aria-describedby={funcao.descricao ? descId : undefined}
          onChange={() => onAlternar(funcao.permissaoId)}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span id={nomeId}>{funcao.nome}</span>
            {funcao.pedeSenha && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                pede senha
              </span>
            )}
          </span>
          {funcao.descricao && (
            <span id={descId} className="text-xs font-normal text-slate-500">
              {funcao.descricao}
            </span>
          )}
        </span>
      </label>
      {funcao.ligaJunto?.length > 0 && (
        <small className="block px-2.5 pt-0.5 text-[11px] text-slate-500">
          liga junto: {funcao.ligaJunto.join(", ")}
        </small>
      )}
    </div>
  );
}

function Grupo({ chave, indice, grupo, desabilitado, onAlternar }) {
  if (!grupo.funcoes.length) return null;
  const tituloId = `grp-${chave}-${indice}`;
  return (
    <section role="group" aria-labelledby={tituloId} className="col-span-full">
      <div className="mb-1.5 mt-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        <span id={tituloId}>{grupo.titulo}</span>
        <span className="shrink-0 font-semibold normal-case text-slate-400">
          {grupo.marcadas}/{grupo.total}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-x-2.5 gap-y-1.5 md:grid-cols-2">
        {grupo.funcoes.map((f) => (
          <Funcao
            key={f.permissaoId}
            funcao={f}
            desabilitado={desabilitado}
            onAlternar={onAlternar}
          />
        ))}
      </div>
    </section>
  );
}

function Modulo({
  modulo,
  desabilitado,
  aoEscolherNivel,
  aoAlternarModulo,
  aoAlternarFuncao,
}) {
  const Icone = ICONES_MODULO[modulo.icone];
  return (
    <div className="mod">
      <div className="mod-h">
        <div className="nm">
          <span className="ic shrink-0">
            {Icone && <Icone className="h-4 w-4" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <b>{modulo.nome}</b>
            <span className="trunc truncate">{modulo.descricao}</span>
          </div>
        </div>
        <div
          className="lv"
          role="radiogroup"
          aria-label={`Nível em ${modulo.nome}`}
        >
          {modulo.niveis.map(([chave, rotulo]) => (
            <button
              key={chave}
              type="button"
              role="radio"
              aria-checked={modulo.nivelAtual === chave}
              disabled={desabilitado || (chave === "1" && modulo.semRaiz)}
              title={
                chave === "1" && modulo.semRaiz
                  ? `O módulo ${modulo.nome} não possui nível somente visualização`
                  : undefined
              }
              className={`toque:min-h-[44px] ${modulo.nivelAtual === chave ? "on" : ""}`}
              onClick={() => aoEscolherNivel(modulo.key, chave)}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>
      <div className="mod-x">
        <span
          className={`cnt${modulo.contagem === "Personalizado" ? " cus" : ""}`}
        >
          {modulo.contagem}
        </span>
        <button
          type="button"
          className="btn-g expand-functions toque:min-h-[44px]"
          aria-expanded={modulo.aberto}
          onClick={() => aoAlternarModulo(modulo.key)}
        >
          {modulo.aberto ? "Esconder funções" : "Escolher funções uma a uma"}
        </button>
      </div>
      {modulo.aberto && (
        <div className="perm">
          {modulo.grupos.map((g, i) => (
            <Grupo
              key={g.titulo}
              chave={modulo.key}
              indice={i + 1}
              grupo={g}
              desabilitado={desabilitado}
              onAlternar={aoAlternarFuncao}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function MatrizModulosPerfil({
  modulos = [],
  desabilitado = false,
  aoEscolherNivel,
  aoAlternarModulo,
  aoAlternarFuncao,
}) {
  return modulos.map((m) => (
    <Modulo
      key={m.key}
      modulo={m}
      desabilitado={desabilitado}
      aoEscolherNivel={aoEscolherNivel}
      aoAlternarModulo={aoAlternarModulo}
      aoAlternarFuncao={aoAlternarFuncao}
    />
  ));
}
