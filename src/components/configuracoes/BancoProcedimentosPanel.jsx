import React, { useState, useMemo, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Switch } from '../shared/Switch';
import { ConfigTableSkeleton } from '../shared/ConfigPanelSkeletons';

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'facial', label: 'Facial' },
  { id: 'corporal', label: 'Corporal' },
  { id: 'ativos', label: 'Só ativos' },
];

function getCategoriaBadgeClass(tipoCodigo) {
  if (tipoCodigo === 'estetico_facial') return 'bg-violet-100 text-violet-700';
  if (tipoCodigo === 'estetico_corporal') return 'bg-blue-100 text-blue-700';
  return 'bg-slate-100 text-slate-700';
}

function getCategoriaLabel(proc) {
  return proc.tipoNome ?? proc.tipoCodigo ?? 'Procedimento';
}

function StatusToggle({ proc, vinculo, isLinked, isAdmin, loading, onToggle }) {
  const statusLabel = isLinked ? 'Oferece' : 'Não oferece';

  return (
    <div className="flex items-center justify-end gap-2.5 md:justify-start">
      <Switch
        checked={isLinked}
        onChange={() => onToggle(proc, vinculo, isLinked)}
        disabled={!isAdmin}
        loading={loading}
        ariaLabel={`${statusLabel}: ${proc.nome}`}
      />
      <span
        className={`text-[13px] font-semibold ${isLinked ? 'text-[#00a88e]' : 'text-[#64748b]'}`}
      >
        {statusLabel}
      </span>
    </div>
  );
}

import { useBancoProcedimentos } from '../../hooks/useBancoProcedimentos.js';
import { usePapel } from '../../hooks/usePapel.js';

function CategoriaBadge({ proc }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${getCategoriaBadgeClass(proc.tipoCodigo)}`}
    >
      {getCategoriaLabel(proc)}
    </span>
  );
}

const AVISO_SEM_PERMISSAO =
  'Você não tem permissão para editar o banco de procedimentos. Entre em contato com um administrador.';
const PLACEHOLDER_BUSCA = 'Buscar procedimentos por nome ou descrição...';
const CLASSE_TH = 'px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-[#64748b]';
const CLASSE_FILTRO_ON = 'bg-[#00a88e] text-white shadow-sm';
const CLASSE_FILTRO_OFF =
  'border border-[#e2e8f0] bg-white text-[#64748b] hover:border-[#00a88e]/30 hover:text-[#0f172a]';

function aplicarFiltros(catalogo, termo, filtro, idsAtivos) {
  const alvo = termo.trim().toLowerCase();
  return catalogo.filter((p) => {
    if (alvo) {
      const noNome = p.nome.toLowerCase().includes(alvo);
      const naDescricao = Boolean(p.descricao) && p.descricao.toLowerCase().includes(alvo);
      if (!noNome && !naDescricao) return false;
    }
    if (filtro === 'facial') return p.tipoCodigo === 'estetico_facial';
    if (filtro === 'corporal') return p.tipoCodigo === 'estetico_corporal';
    if (filtro === 'ativos') return idsAtivos.has(p.id);
    return true;
  });
}

function NomeEDescricao({ proc }) {
  return (
    <>
      <p className="text-[14px] font-bold text-[#0f172a]">{proc.nome}</p>
      <p className="mt-0.5 text-[13px] font-medium text-[#64748b] line-clamp-2">
        {proc.descricao || 'Sem descrição.'}
      </p>
    </>
  );
}

const BUSCA_VAZIA = '';

export function BancoProcedimentosPanel() {
  const banco = useBancoProcedimentos();
  const { catalogo, vinculos, loading, error } = banco;
  const { vincular, desvincular } = banco;
  const isAdmin = Boolean(usePapel().isAdmin);
  const [busca, setBusca] = useState(BUSCA_VAZIA);
  const [filtro, setFiltro] = useState('todos');
  const [emVoo, setEmVoo] = useState({});

  const vinculosPorCatalogoId = useMemo(() => {
    const porId = new Map();
    vinculos.forEach((v) => {
      if (v.catalogoProcedimentoId) porId.set(v.catalogoProcedimentoId, v);
    });
    return porId;
  }, [vinculos]);

  const itensFiltrados = useMemo(
    () => aplicarFiltros(catalogo, busca, filtro, vinculosPorCatalogoId),
    [catalogo, busca, filtro, vinculosPorCatalogoId]
  );

  const handleToggle = useCallback(
    async (proc, vinculo, isLinked) => {
      if (!isAdmin) return;
      const marcar = (valor) => setEmVoo((atual) => ({ ...atual, [proc.id]: valor }));
      marcar(true);
      if (isLinked && vinculo) await desvincular(vinculo.id);
      else await vincular(proc.id);
      marcar(false);
    },
    [isAdmin, vincular, desvincular]
  );

  if (error && !loading) {
    const alerta = (
      <div
        role="alert"
        className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-5 py-4 text-center text-[14px] font-semibold text-[#991b1b]"
      >
        {error}
      </div>
    );
    return alerta;
  }

  const chave = (proc) => {
    const vinculo = vinculosPorCatalogoId.get(proc.id);
    const interruptor = (
      <StatusToggle
        proc={proc}
        vinculo={vinculo}
        isLinked={Boolean(vinculo)}
        isAdmin={isAdmin}
        loading={Boolean(emVoo[proc.id])}
        onToggle={handleToggle}
      />
    );
    return interruptor;
  };

  let conteudo;
  if (loading) {
    conteudo = <ConfigTableSkeleton rows={6} mobileCards />;
  } else if (itensFiltrados.length === 0) {
    conteudo = (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#cbd5e1] p-8 text-center text-[#94a3b8]">
        <Search className="h-10 w-10 opacity-30" />
        <p className="text-[14px] font-medium">Nenhum procedimento encontrado.</p>
      </div>
    );
  } else {
    conteudo = (
      <>
        <div className="hidden overflow-hidden rounded-xl border border-[#e2e8f0] md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc]">
                <th className={CLASSE_TH}>Procedimento</th>
                <th className={CLASSE_TH}>Categoria</th>
                <th className={CLASSE_TH}>Status na Clínica</th>
              </tr>
            </thead>
            <tbody>
              {itensFiltrados.map((proc) => (
                <tr
                  key={String(proc.id)}
                  className="border-b border-[#e2e8f0] last:border-b-0 transition-colors hover:bg-[#f8fafc]/80"
                >
                  <td className="px-5 py-4">
                    <NomeEDescricao proc={proc} />
                  </td>
                  <td className="px-5 py-4 align-middle">
                    <CategoriaBadge proc={proc} />
                  </td>
                  <td className="px-5 py-4 align-middle">{chave(proc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 md:hidden">
          {itensFiltrados.map((proc) => (
            <div
              key={proc.id}
              className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <NomeEDescricao proc={proc} />
                </div>
                <CategoriaBadge proc={proc} />
              <div className="mt-3 border-t border-[#e2e8f0] pt-3">{chave(proc)}</div>
            </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {!isAdmin && (
        <div
          role="status"
          className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[13px] font-medium text-[#475569]"
        >
          {AVISO_SEM_PERMISSAO}
        </div>
      )}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#00a88e]/60"
          strokeWidth={2.5}
          aria-hidden
        />
        <input
          type="search"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
          placeholder={PLACEHOLDER_BUSCA}
          className="w-full rounded-xl border border-[#e2e8f0] bg-white py-2.5 pl-10 pr-4 text-[14px] text-[#0f172a] outline-none"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTROS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFiltro(id)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition-colors ${
                filtro === id ? CLASSE_FILTRO_ON : CLASSE_FILTRO_OFF
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[13px] font-semibold text-[#64748b]">
          {loading ? (
            <span className="inline-block h-4 w-24 animate-pulse rounded bg-[#e2e8f0]" />
          ) : (
            <>
              <span className="text-[#00a88e]">{vinculos.length}</span> de {catalogo.length} ativos
            </>
          )}
        </p>
      </div>
      {conteudo}
    </div>
  );
}
