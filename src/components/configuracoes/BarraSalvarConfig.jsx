import React from 'react';
import { Check, Loader2 } from 'lucide-react';

/*
 * Barra fixa Salvar/Cancelar das telas de configuração (protótipo aprovado 06/12/2026).
 * Mesma cara e mesma posição da barra do perfil de acesso (GestaoPerfisTab.jsx, BarraSalvar):
 * presa no rodapé, depois da lateral no desktop e acima da navegação no celular.
 * Sempre visível; Salvar só acende quando há alteração.
 */
const BOTAO_BASE =
  'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] px-4 max-[767px]:min-h-[44px] max-[767px]:grow';
const BOTAO_SECUNDARIO = `${BOTAO_BASE} whitespace-nowrap border border-slate-200 bg-white text-[13px] font-semibold text-slate-800 enabled:hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50`;
const BOTAO_PRIMARIO = `${BOTAO_BASE} whitespace-nowrap border border-app-accent bg-app-accent text-[13px] font-bold text-white enabled:hover:border-[#00977F] enabled:hover:bg-[#00977F] enabled:hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)] disabled:cursor-not-allowed disabled:opacity-[0.55]`;

function textoDoEstado({ sujo, salvando, alteracoes, textoLimpo }) {
  if (salvando) return 'Salvando...';
  if (!sujo) return textoLimpo;
  if (typeof alteracoes === 'number' && alteracoes > 0) {
    return `${alteracoes} ${alteracoes === 1 ? 'alteração não salva' : 'alterações não salvas'}`;
  }
  return 'Alterações não salvas';
}

export function BarraSalvarConfig({
  titulo,
  sujo = false,
  salvando = false,
  podeSalvar = true,
  alteracoes,
  textoLimpo = 'Tudo salvo',
  rotuloSalvar = 'Salvar',
  rotuloSalvando = 'Salvando...',
  tituloBloqueio,
  tipoSalvar = 'button',
  onSalvar,
  onCancelar,
  extras = null,
  testId = 'config-barra-salvar',
  // Telas sem comparação confiável (editor rico): Salvar e Cancelar sempre ligados, sem texto de estado.
  semComparacao = false,
  // Cancelar que também sai da tela (ex.: ficha de anamnese): fica ligado mesmo sem alteração.
  cancelarSempreAtivo = false,
}) {
  const salvarDesligado = (!sujo && !semComparacao) || salvando || !podeSalvar;
  const cancelarDesligado = (!sujo && !semComparacao && !cancelarSempreAtivo) || salvando;
  const resto = semComparacao && !salvando ? '' : textoDoEstado({ sujo, salvando, alteracoes, textoLimpo });
  return (
    <>
      <div aria-hidden className="h-[72px] shrink-0 max-[767px]:h-32" />
      <div
        data-testid={testId}
        className="fixed bottom-0 left-0 right-0 z-40 flex items-center gap-2.5 border-t border-slate-200 bg-white px-6 py-3 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] min-[1024px]:left-[220px] min-[1024px]:px-8 max-[767px]:bottom-16 max-[767px]:flex-wrap max-[767px]:gap-2 max-[767px]:px-4 max-[767px]:py-2.5"
      >
        <span className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[14px] max-[767px]:basis-full">
          {titulo ? <b className="whitespace-nowrap font-bold">{titulo} </b> : null}
          {titulo && resto ? (
            <span aria-hidden className="text-slate-400">
              {'· '}
            </span>
          ) : null}
          <span
            data-testid={`${testId}-estado`}
            className={sujo && !salvando ? 'font-semibold text-amber-700' : 'text-slate-500'}
          >
            {resto}
          </span>
        </span>
        {extras}
        {onCancelar ? (
          <button
            type="button"
            onClick={onCancelar}
            disabled={cancelarDesligado}
            className={BOTAO_SECUNDARIO}
          >
            Cancelar
          </button>
        ) : null}
        <button
          type={tipoSalvar}
          onClick={tipoSalvar === 'submit' ? undefined : onSalvar}
          disabled={salvarDesligado}
          title={tituloBloqueio}
          className={BOTAO_PRIMARIO}
        >
          {salvando ? (
            <Loader2 className="h-4 w-4 animate-spin max-[399px]:hidden" aria-hidden />
          ) : (
            <Check className="h-4 w-4 max-[399px]:hidden" aria-hidden />
          )}
          {salvando ? rotuloSalvando : rotuloSalvar}
        </button>
      </div>
    </>
  );
}

export default BarraSalvarConfig;
