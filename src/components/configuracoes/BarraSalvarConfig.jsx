import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import {
  BarraSalvarFixa,
  BARRA_BOTAO_PRIMARIO,
  BARRA_BOTAO_SECUNDARIO,
} from './BarraSalvarFixa.jsx';

/*
 * Barra Salvar/Cancelar das telas de configuração (06/12/2026): é a barra do perfil de acesso
 * (BarraSalvarFixa, a mesma de GestaoPerfisTab) sem o texto da esquerda. Presa na janela,
 * visível no topo, no meio e no fim da rolagem. Salvar só acende quando há alteração.
 * Vai por portal para o body: assim nenhum cartão ou animação da tela prende o "fixed".
 */
export function BarraSalvarConfig({
  sujo = false,
  salvando = false,
  podeSalvar = true,
  rotuloSalvar = 'Salvar',
  rotuloSalvando = 'Salvando...',
  tituloBloqueio,
  onSalvar,
  onCancelar,
  testId = 'config-barra-salvar',
  // Telas sem comparação confiável (editor rico): Salvar e Cancelar sempre ligados.
  semComparacao = false,
  // Cancelar que também sai da tela (ex.: ficha de anamnese): ligado mesmo sem alteração.
  cancelarSempreAtivo = false,
}) {
  const salvarDesligado = (!sujo && !semComparacao) || salvando || !podeSalvar;
  const cancelarDesligado = (!sujo && !semComparacao && !cancelarSempreAtivo) || salvando;
  return (
    <>
      <div aria-hidden className="h-[72px] shrink-0 max-[767px]:h-28" />
      <BarraSalvarFixa testId={testId} portal>
        <span aria-hidden className="flex-1 max-[767px]:hidden" />
        {onCancelar ? (
          <button
            type="button"
            onClick={onCancelar}
            disabled={cancelarDesligado}
            className={`${BARRA_BOTAO_SECUNDARIO} enabled:hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50`}
          >
            Cancelar
          </button>
        ) : null}
        <button
          type="button"
          onClick={onSalvar}
          disabled={salvarDesligado}
          title={tituloBloqueio}
          className={BARRA_BOTAO_PRIMARIO}
        >
          {salvando ? (
            <Loader2 className="h-4 w-4 animate-spin max-[399px]:hidden" aria-hidden />
          ) : (
            <Check className="h-4 w-4 max-[399px]:hidden" aria-hidden />
          )}
          {salvando ? rotuloSalvando : rotuloSalvar}
        </button>
      </BarraSalvarFixa>
    </>
  );
}

export default BarraSalvarConfig;
