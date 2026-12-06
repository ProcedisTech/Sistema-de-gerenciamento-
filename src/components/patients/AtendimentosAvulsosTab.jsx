import React, { useMemo } from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import { usePlanosPaciente } from '../planos/usePlanosPaciente.js';
import { resolverFotosEPlanos } from '../../utils/planoGaleriaResolver.js';
import { PastaAtendimentosAvulsos } from '../planos/PastaAtendimentosAvulsos.jsx';
import { useFusoClinica } from '../hooks/useFusoClinica.js';

export function AtendimentosAvulsosTab({
  pacienteId,
  roleUserId,
  procedimentosFeitos = [],
  galeriaFotosInicial = [],
}) {
  const { planos, loading, error, refresh } = usePlanosPaciente({ pacienteId, roleUserId });
  const { fuso } = useFusoClinica();

  const { atendimentosAvulsos, fotosAvulsas } = useMemo(() => {
    return resolverFotosEPlanos(planos, galeriaFotosInicial, procedimentosFeitos, fuso);
  }, [planos, galeriaFotosInicial, procedimentosFeitos, fuso]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#00a88e]" />
        <span className="text-xs font-medium text-slate-500">
          Carregando atendimentos sem plano do paciente...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-center space-y-2">
        <p className="text-xs font-bold text-rose-700">Erro ao carregar atendimentos sem plano</p>
        <p className="text-xs text-slate-600">{error}</p>
        <button
          type="button"
          onClick={() => refresh?.()}
          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-semibold hover:bg-rose-50 transition-colors shadow-2xs"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const totalRegistros = (atendimentosAvulsos?.length || 0) + (fotosAvulsas?.length || 0);
  // Mesma regra do filtro em PastaAtendimentosAvulsos: só aparece com dois tipos ou mais.
  const filtroVisivel =
    new Set(
      (atendimentosAvulsos || []).map((at) => (at.isRetorno ? 'retorno' : at.isAvaliacao ? 'avaliacao' : 'procedimento')),
    ).size >= 2;
  if (totalRegistros === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-2xs space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f5] text-[#00a88e] border border-[#00a88e]/20 shadow-2xs">
          <Sparkles className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-slate-800">Nenhum atendimento sem plano registrado</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            Procedimentos, consultas pontuais e fotos registrados fora de um plano de tratamento estruturado aparecerão nesta aba.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">Atendimentos Sem Plano</h3>
            {/* A contagem aparece uma vez: no filtro "Todos" quando há dois tipos ou mais; senão, aqui */}
            {!filtroVisivel && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#e6f7f5] text-[#00a88e] border border-[#00a88e]/30 text-xs font-bold shadow-2xs">
                {atendimentosAvulsos.length > 0
                  ? `${atendimentosAvulsos.length} ${atendimentosAvulsos.length === 1 ? 'atendimento' : 'atendimentos'}`
                  : `${fotosAvulsas.length} ${fotosAvulsas.length === 1 ? 'registro' : 'registros'}`}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Procedimentos realizados e registros clínicos sem vinculação a planos de tratamento
          </p>
        </div>
      </div>

      <PastaAtendimentosAvulsos
        pacienteId={pacienteId}
        atendimentosAvulsos={atendimentosAvulsos}
        fotosAvulsas={fotosAvulsas}
        initialOpen={true}
      />
    </div>
  );
}
