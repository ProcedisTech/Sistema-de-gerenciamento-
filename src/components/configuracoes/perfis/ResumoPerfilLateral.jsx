// Cartão "Resumo do perfil" da coluna direita. Somente leitura, tudo vem por props.
import React from "react";
import { CalendarCheck, CalendarX } from "lucide-react";

const CLASSE_NIVEL = { 0: "l0", 1: "l1", 2: "l2", 3: "l3", c: "lc" };
const iniciais = (nome) =>
  String(nome)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

export function ResumoPerfilLateral({
  marcadas = 0,
  total = 0,
  atende = false,
  niveis = [],
  membros = [],
  menu = [],
  modoNovo = true,
}) {
  const pct = total ? Math.round((marcadas / total) * 100) : 0;
  const resto = membros.length - 2;
  const Agenda = atende ? CalendarCheck : CalendarX;
  return (
    <div className="card sum">
      <h3>Resumo do perfil</h3>
      <div className="big">
        {marcadas} <span>de {total} funções</span>
      </div>
      <div className="gauge">
        <div className="bar">
          <i style={{ width: `${pct}%` }} />
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
        <Agenda className="h-4 w-4 shrink-0" aria-hidden="true" />
        {atende ? "Atende na agenda" : "Não atende na agenda"}
      </p>
      {!modoNovo && membros.length > 0 && (
        <div className="sum-membros-bloco">
          <p className="text-sm text-slate-700">
            {membros.length}{" "}
            {membros.length === 1 ? "pessoa usa" : "pessoas usam"} este perfil.
            As mudanças valem assim que você salvar.
          </p>
          <div className="aff mt-2">
            {membros.slice(0, 6).map((m) => (
              <span key={m.id} className="av" title={m.nome}>
                {iniciais(m.completo || m.nome)}
              </span>
            ))}
            <span className="text-xs text-slate-500">
              {membros
                .slice(0, 2)
                .map((m) => m.nome)
                .join(", ")}
              {resto > 0 ? ` e mais ${resto}` : ""}
            </span>
          </div>
        </div>
      )}
      <ul>
        {niveis.map((n) => (
          <li key={n.key}>
            {n.nome}
            <span className={`l ${CLASSE_NIVEL[n.k]}`}>{n.nivel}</span>
          </li>
        ))}
      </ul>
      <div className="prev menu-prev">
        <h5 className="menu-title">O menu desta pessoa</h5>
        {menu.map((item) => (
          <div key={item.view} className="mi">
            <item.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}
