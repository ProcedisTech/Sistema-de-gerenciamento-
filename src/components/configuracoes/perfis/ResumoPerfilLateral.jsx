// Cartão "Resumo do perfil" da coluna direita. Somente leitura, tudo vem por props.
import React from "react";
import { CalendarCheck, CalendarX } from "lucide-react";

const PILULA_NIVEL = {
  0: "bg-slate-100 text-slate-500",
  1: "bg-blue-100 text-blue-700",
  2: "bg-emerald-100 text-emerald-800",
  3: "bg-violet-100 text-violet-800",
  c: "bg-amber-100 text-amber-800",
};

const doisPrimeiros = (pessoa) =>
  String(pessoa.completo || pessoa.nome)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((palavra) => palavra[0])
    .join("")
    .toUpperCase();

function BarraProgresso({ percentual }) {
  return (
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
      <div
        className="h-full rounded-full bg-app-accent transition-[width] duration-200"
        style={{ width: `${percentual}%` }}
      />
    </div>
  );
}

function BlocoMembros({ membros }) {
  const alemDosNomes = membros.length - 2;
  const nomes = membros
    .slice(0, 2)
    .map((m) => m.nome)
    .join(", ");
  return (
    <div
      data-testid="resumo-membros"
      className="mt-3 border-t border-slate-200 pt-3"
    >
      <p className="text-sm text-slate-700">
        {membros.length} {membros.length === 1 ? "pessoa usa" : "pessoas usam"}{" "}
        este perfil. As mudanças valem assim que você salvar.
      </p>
      <div className="mt-2 flex items-center gap-1.5">
        {membros.slice(0, 6).map((m) => (
          <span
            key={m.id}
            data-testid="resumo-avatar"
            title={m.nome}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-white bg-app-accent text-[11px] font-bold text-white"
          >
            {doisPrimeiros(m)}
          </span>
        ))}
        <span className="text-xs text-slate-500">
          {nomes}
          {alemDosNomes > 0 ? ` e mais ${alemDosNomes}` : ""}
        </span>
      </div>
    </div>
  );
}

export function ResumoPerfilLateral({
  marcadas = 0,
  total = 0,
  atende = false,
  niveis = [],
  membros = [],
  menu = [],
  modoNovo = true,
}) {
  const percentual = total ? Math.round((marcadas / total) * 100) : 0;
  const IconeAgenda = atende ? CalendarCheck : CalendarX;
  return (
    <div
      data-testid="resumo-perfil"
      className="mb-3.5 rounded-[14px] border border-slate-200 bg-white p-4 text-[14px] leading-[1.45] text-app-ink"
    >
      <h3 className="mb-1 text-[15px] font-bold">Resumo do perfil</h3>
      <div className="text-[28px] font-extrabold tracking-[-0.02em]">
        {marcadas}{" "}
        <span className="text-[13px] font-medium tracking-normal text-slate-500">
          de {total} funções
        </span>
      </div>
      <BarraProgresso percentual={percentual} />
      <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
        <IconeAgenda className="h-4 w-4 shrink-0" aria-hidden="true" />
        {atende ? "Atende na agenda" : "Não atende na agenda"}
      </p>
      {!modoNovo && membros.length > 0 && <BlocoMembros membros={membros} />}
      <ul className="mt-3 grid gap-1.5">
        {niveis.map((n) => (
          <li
            key={n.key}
            className="flex items-center justify-between gap-2 text-[13px]"
          >
            {n.nome}
            <span
              className={`block rounded-full px-2 py-0.5 text-xs font-semibold leading-[1.45] ${PILULA_NIVEL[n.k]}`}
            >
              {n.nivel}
            </span>
          </li>
        ))}
      </ul>
      <div
        data-testid="resumo-menu"
        className="mt-3.5 rounded-[10px] bg-slate-50 p-2.5"
      >
        <h5 className="mb-1.5 text-xs font-bold leading-[1.45] text-slate-500">
          O menu desta pessoa
        </h5>
        {menu.map((item) => (
          <div key={item.view} className="flex items-center gap-2 py-1">
            <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}
