import { useEffect, useRef } from "react";
import {
  ChevronDown,
  ChevronUp,
  Lock,
  Monitor,
  Smartphone,
  TriangleAlert,
  X,
} from "lucide-react";
import { formatarInstante } from "../../utils/datasClinica";
import { formatarEntidade } from "./AuditoriaUtils";
import {
  levantarAlteracoes,
  semTrechoDeAlteracao,
  textoDoValor,
} from "./auditoriaAlteracoes";
import {
  AREAS,
  TIPOS,
  aparelhoDe,
  areaDoRegistro,
  marcadoSuspeito,
  nomeDaAcao,
  tipoDaAcao,
} from "./auditoriaClassificacao";
import { AuditoriaIconeTipo } from "./AuditoriaIconeTipo";

const SECAO = "border-t border-slate-100 pt-4";
const TITULO_SECAO =
  "mb-2 text-[11px] font-bold uppercase tracking-[0.06em] text-slate-500";
const CAIXA = "flex items-center gap-3 rounded-xl border border-slate-200 p-3";
const BOTAO =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 transition enabled:hover:border-app-accent enabled:hover:text-[#007f6b] disabled:cursor-default disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

function OQueMudou({ registro }) {
  const textoOriginal = registro.descricao || registro.permissaoDescricao || "";
  const { campos } = levantarAlteracoes(registro, textoOriginal);
  const resumo = semTrechoDeAlteracao(textoOriginal);
  if (campos.length > 0) {
    return (
      <section className={SECAO} aria-label="O que mudou">
        <h4 className={TITULO_SECAO}>O que mudou</h4>
        {resumo && <p className="mb-2 text-sm text-slate-700">{resumo}</p>}
        <table className="w-full table-fixed text-left text-[13px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-[0.04em] text-slate-500">
              <th className="w-[34%] pb-1.5 font-semibold">Campo</th>
              <th className="pb-1.5 font-semibold">Antes</th>
              <th className="pb-1.5 font-semibold">Depois</th>
            </tr>
          </thead>
          <tbody>
            {campos.map((c) => (
              <tr key={c.campo} className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-semibold text-app-ink">
                  {c.campo}
                </td>
                <td className="whitespace-pre-wrap break-words py-1.5 pr-2 text-red-800 line-through decoration-red-300">
                  {textoDoValor(c.antes)}
                </td>
                <td className="whitespace-pre-wrap break-words py-1.5 text-emerald-800">
                  {textoDoValor(c.depois)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }
  return (
    <section className={SECAO} aria-label="Detalhe">
      <h4 className={TITULO_SECAO}>Detalhe</h4>
      <p className="rounded-xl bg-slate-50 p-3 text-sm leading-[21px] text-slate-700">
        {resumo || "O sistema não guardou mais detalhes desta ação."}
      </p>
    </section>
  );
}

/**
 * Detalhe de uma ação, ao lado da lista (empurra a lista; não flutua por cima).
 * Abre pelo que mudou; o técnico fica recolhido no fim.
 */
export function AuditoriaDetalhePainel({
  registro,
  fuso,
  aoFechar,
  aoMaisNova,
  aoMaisAntiga,
  temMaisNova,
  temMaisAntiga,
  aoVerPessoa,
}) {
  const refTitulo = useRef(null);
  const id = registro?.id;
  useEffect(() => {
    if (id) refTitulo.current?.focus();
  }, [id]);
  useEffect(() => {
    const tecla = (e) => {
      if (e.key === "Escape") aoFechar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar]);
  if (!registro) return null;

  const tipo = tipoDaAcao(registro.acao);
  const area = AREAS[areaDoRegistro(registro)];
  const pessoa = registro.nomeUsuario || "Sistema";
  const perfil = registro.perfilAcessoNome || registro.papel;
  const aparelho = aparelhoDe(registro.userAgent);
  const IconeAparelho = aparelho.celular ? Smartphone : Monitor;
  const quando = formatarInstante(registro.criadoEm, fuso, {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const suspeito = marcadoSuspeito(registro);
  const motivo = registro.motivoSuspeita || registro.motivo;

  return (
    <aside
      data-testid="audit-detalhe"
      aria-label="Detalhe da ação"
      className="flex max-h-[calc(100vh-120px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:sticky lg:top-4"
    >
      <div className="flex items-start gap-3 border-b border-slate-100 p-4">
        <AuditoriaIconeTipo tipo={tipo} tamanho={38} />
        <div className="min-w-0 flex-1">
          <h3
            ref={refTitulo}
            tabIndex={-1}
            className="text-[15px] font-bold leading-[22px] text-app-ink outline-none"
          >
            {pessoa} · {nomeDaAcao(registro.acao)}
          </h3>
          <p className="mt-0.5 text-xs leading-[18px] text-slate-500">
            {quando} · {area}
          </p>
        </div>
        <button
          type="button"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Fechar detalhe"
          onClick={aoFechar}
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
        {suspeito && (
          <div
            role="note"
            className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] leading-[19.5px] text-amber-900"
          >
            <b className="flex items-center gap-1.5">
              <TriangleAlert size={15} aria-hidden="true" /> Para conferir
            </b>
            {motivo || "Ação sinalizada pelo sistema para conferência."}
            <br />
            <span className="text-xs">
              Não é acusação: confirme com a pessoa.
            </span>
          </div>
        )}

        <OQueMudou registro={registro} />

        <section className={SECAO} aria-label="Quem fez">
          <h4 className={TITULO_SECAO}>Quem fez</h4>
          <div className={CAIXA}>
            <div className="min-w-0 flex-1">
              <b className="block text-sm text-app-ink">{pessoa}</b>
              <span className="text-xs text-slate-500">
                {perfil ? `${perfil} no dia da ação` : "Perfil não registrado"}
              </span>
            </div>
            {aoVerPessoa && registro.roleUserId && (
              <button
                type="button"
                className={BOTAO}
                onClick={() => aoVerPessoa(registro.roleUserId)}
              >
                Ver tudo o que fez
              </button>
            )}
          </div>
        </section>

        {registro.entidade && (
          <section className={SECAO} aria-label="Em qual registro">
            <h4 className={TITULO_SECAO}>Em qual registro</h4>
            <div className={CAIXA}>
              <div className="min-w-0 flex-1">
                <b className="block text-sm text-app-ink">
                  {formatarEntidade(registro.entidade)}
                </b>
                <span className="text-xs text-slate-500">{area}</span>
              </div>
            </div>
          </section>
        )}

        <section className={SECAO} aria-label="De onde">
          <h4 className={TITULO_SECAO}>De onde</h4>
          <div className={CAIXA}>
            <IconeAparelho
              size={18}
              className="shrink-0 text-slate-500"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <b className="block text-sm text-app-ink">{aparelho.texto}</b>
              <span className="text-xs text-slate-500">
                IP {registro.ipOrigem || "não registrado"}
              </span>
            </div>
          </div>
        </section>

        <details className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-700">
            Dados técnicos (para o suporte)
          </summary>
          <dl className="mt-2 grid grid-cols-[110px_1fr] gap-x-2 gap-y-1 break-all">
            <dt className="font-semibold">Código da ação</dt>
            <dd>{registro.acao || "—"}</dd>
            <dt className="font-semibold">Permissão usada</dt>
            <dd>{registro.permissaoCodigo || "—"}</dd>
            <dt className="font-semibold">Área · tipo</dt>
            <dd>
              {area} · {TIPOS[tipo].rotulo}
            </dd>
            <dt className="font-semibold">ID do evento</dt>
            <dd>{registro.id}</dd>
            {registro.entidadeId && (
              <>
                <dt className="font-semibold">ID do registro</dt>
                <dd>{registro.entidadeId}</dd>
              </>
            )}
            <dt className="font-semibold">Navegador</dt>
            <dd>{registro.userAgent || "—"}</dd>
            <dt className="font-semibold">Gravado em</dt>
            <dd>{registro.criadoEm}</dd>
          </dl>
        </details>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-3">
        <span className="mr-auto inline-flex items-center gap-1 text-xs text-slate-500">
          <Lock size={13} aria-hidden="true" /> Registro imutável
        </span>
        <button
          type="button"
          className={BOTAO}
          disabled={!temMaisNova}
          onClick={aoMaisNova}
        >
          <ChevronUp size={15} aria-hidden="true" /> Mais nova
        </button>
        <button
          type="button"
          className={BOTAO}
          disabled={!temMaisAntiga}
          onClick={aoMaisAntiga}
        >
          Mais antiga <ChevronDown size={15} aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
