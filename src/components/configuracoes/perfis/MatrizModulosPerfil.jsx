// Lista de módulos do editor de perfil: nível por módulo e funções uma a uma. Só props, sem regra.
import React from "react";
import { Check, KeyRound } from "lucide-react";
import { ICONES_MODULO } from "./catalogoModulos";

// Sem ancestral que dê estilo: cada peça carrega o seu (a raiz do cartão fixa cor e entrelinha).
const ANEL_FOCO =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

function LinhaFuncao({ item, travado, alternar }) {
  const idNome = `fn-${item.permissaoId}`;
  const idDesc = `fd-${item.permissaoId}`;
  return (
    <div className="min-w-0">
      <label
        data-testid="funcao-item"
        className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold text-app-ink ${
          item.marcada
            ? "border-app-accent/50 bg-app-accent/[0.06]"
            : "border-slate-200 bg-white"
        }`}
      >
        <span className="relative grid shrink-0">
          <input
            type="checkbox"
            className={`peer h-[18px] w-[18px] cursor-pointer appearance-none rounded-[5px] border-2 border-slate-300 bg-white checked:border-app-accent checked:bg-app-accent ${ANEL_FOCO}`}
            checked={item.marcada}
            disabled={travado}
            aria-labelledby={idNome}
            aria-describedby={item.descricao ? idDesc : undefined}
            onChange={() => alternar(item.permissaoId)}
          />
          <Check
            className="pointer-events-none absolute inset-0 m-auto h-3.5 w-3.5 text-white opacity-0 peer-checked:opacity-100"
            strokeWidth={4}
            aria-hidden="true"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span id={idNome}>{item.nome}</span>
            {item.pedeSenha && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">
                <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                pede senha
              </span>
            )}
          </span>
          {item.descricao && (
            <span
              id={idDesc}
              className="text-xs font-normal leading-[1.45] text-slate-500"
            >
              {item.descricao}
            </span>
          )}
        </span>
      </label>
      {item.ligaJunto?.length > 0 && (
        <small className="block px-2.5 pt-0.5 text-[11px] text-slate-500">
          liga junto: {item.ligaJunto.join(", ")}
        </small>
      )}
    </div>
  );
}

function BlocoGrupo({ moduloKey, posicao, grupo, travado, alternar }) {
  if (!grupo.funcoes.length) return null;
  const idTitulo = `grp-${moduloKey}-${posicao}`;
  return (
    <section role="group" aria-labelledby={idTitulo} className="col-span-full">
      <div className="mb-1.5 mt-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
        <span id={idTitulo}>{grupo.titulo}</span>
        <span className="shrink-0 font-semibold normal-case text-slate-400">
          {grupo.marcadas}/{grupo.total}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-x-2.5 gap-y-1.5 md:grid-cols-2">
        {grupo.funcoes.map((f) => (
          <LinhaFuncao
            key={f.permissaoId}
            item={f}
            travado={travado}
            alternar={alternar}
          />
        ))}
      </div>
    </section>
  );
}

function SeletorNivel({ modulo, travado, escolher }) {
  return (
    <div
      role="radiogroup"
      aria-label={`Nível em ${modulo.nome}`}
      className="flex overflow-hidden rounded-[10px] border border-slate-200 bg-white max-sm:grid max-sm:w-full max-sm:grid-cols-2"
    >
      {modulo.niveis.map(([chave, rotulo]) => {
        const ativo = modulo.nivelAtual === chave;
        const semSomenteVer = chave === "1" && modulo.semRaiz;
        return (
          <button
            key={chave}
            type="button"
            role="radio"
            aria-checked={ativo}
            disabled={travado || semSomenteVer}
            title={
              semSomenteVer
                ? `O módulo ${modulo.nome} não possui nível somente visualização`
                : undefined
            }
            className={`h-10 cursor-pointer border-l border-slate-200 px-3.5 text-[13px] font-semibold first:border-l-0 disabled:opacity-[.55] toque:min-h-[44px] ${ANEL_FOCO} ${
              ativo ? "bg-app-accent text-white" : "bg-white text-slate-800"
            }`}
            onClick={() => escolher(modulo.key, chave)}
          >
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}

function CartaoModulo({ modulo, travado, escolher, alternarAberto, alternar }) {
  const Icone = ICONES_MODULO[modulo.icone];
  return (
    <div
      data-testid="modulo"
      className="mb-2.5 rounded-xl border border-slate-200 bg-white p-3 text-app-ink leading-[1.45]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            data-testid="modulo-icone"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-app-accent/10 text-[#007F6B]"
          >
            {Icone && <Icone className="h-4 w-4" aria-hidden="true" />}
          </span>
          <div className="min-w-0">
            <b
              data-testid="modulo-nome"
              className="block text-sm font-bold leading-[1.45]"
            >
              {modulo.nome}
            </b>
            <span
              data-testid="modulo-descricao"
              className="block truncate text-xs leading-[1.45] text-slate-500"
            >
              {modulo.descricao}
            </span>
          </div>
        </div>
        <SeletorNivel modulo={modulo} travado={travado} escolher={escolher} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span
          data-testid="modulo-contagem"
          className={`text-[12.5px] ${
            modulo.nivelAtual === null
              ? "font-semibold text-amber-700"
              : "text-slate-500"
          }`}
        >
          {modulo.contagem}
        </span>
        <button
          type="button"
          data-testid="modulo-expandir"
          className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-semibold text-[#007F6B] hover:bg-app-accent/10 ${ANEL_FOCO}`}
          aria-expanded={modulo.aberto}
          onClick={() => alternarAberto(modulo.key)}
        >
          {modulo.aberto ? "Esconder funções" : "Escolher funções uma a uma"}
        </button>
      </div>
      {modulo.aberto && (
        <div className="mt-2 grid gap-y-1">
          {modulo.grupos.map((g, i) => (
            <BlocoGrupo
              key={g.titulo}
              moduloKey={modulo.key}
              posicao={i + 1}
              grupo={g}
              travado={travado}
              alternar={alternar}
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
    <CartaoModulo
      key={m.key}
      modulo={m}
      travado={desabilitado}
      escolher={aoEscolherNivel}
      alternarAberto={aoAlternarModulo}
      alternar={aoAlternarFuncao}
    />
  ));
}
