import { seloLinhaTermo } from "../../utils/termoJornadaLista.js";

const TITULO_PADRAO = "Termo de consentimento";

const ESTILO = {
  lista: "mb-6 space-y-3",
  cabecalho: "text-[14px] font-bold text-[#0f172a]",
  cartao:
    "rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 shadow-sm transition-all",
  linha: "flex items-center justify-between gap-4",
  texto: "min-w-0",
  nomeLinha: "flex flex-wrap items-center gap-1.5",
  nome: "text-[14px] font-bold text-[#0f172a] truncate",
  selo: "rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800",
  apoio: "text-[12px] text-[#64748b]",
  lado: "shrink-0",
  cartaoAberto:
    "rounded-xl border border-[#00a88e] bg-white px-4 py-3 shadow-sm transition-all ring-2 ring-[#00a88e]/20",
  avisoAberto:
    "rounded bg-[#00a88e]/10 px-2 py-1 text-[11px] font-bold text-[#00a88e]",
  acao: "rounded-lg bg-[#f1f5f9] px-3 py-1.5 text-[12px] font-bold text-[#0f172a] hover:bg-[#e2e8f0]",
};

function CartaoTermo({ titulo, obrigatorio, aberto, aoAbrir }) {
  const selo = obrigatorio ? (
    <span className={ESTILO.selo}>Obrigatório</span>
  ) : null;
  const acao = aberto ? (
    <span className={ESTILO.avisoAberto}>Aberto abaixo</span>
  ) : (
    <button type="button" onClick={aoAbrir} className={ESTILO.acao}>
      Ler e Assinar
    </button>
  );

  return (
    <div className={aberto ? ESTILO.cartaoAberto : ESTILO.cartao}>
      <div className={ESTILO.linha}>
        <div className={ESTILO.texto}>
          <div className={ESTILO.nomeLinha}>
            <p className={ESTILO.nome}>{titulo}</p>
            {selo}
          </div>
          <p className={ESTILO.apoio}>Aguardando leitura e assinatura</p>
        </div>
        <div className={ESTILO.lado}>{acao}</div>
      </div>
    </div>
  );
}

/** Lista dos termos da fila; o que está aberto abaixo ganha destaque e aviso. */
export function ListaTermosAguardando(props) {
  const { ids, termoAbertoId, idsFilaExigida, tituloDe, onAbrir } = props;
  const fila = ids ?? [];
  if (!fila.length) return null;
  const aberto = String(termoAbertoId ?? "");

  return (
    <div className={ESTILO.lista}>
      <h4 className={ESTILO.cabecalho}>Termos aguardando assinatura</h4>
      {fila.map((id) => (
        <CartaoTermo
          key={id}
          titulo={tituloDe(id) || TITULO_PADRAO}
          obrigatorio={seloLinhaTermo(id, idsFilaExigida) === "OBRIGATORIO"}
          aberto={String(id) === aberto}
          aoAbrir={() => onAbrir(id)}
        />
      ))}
    </div>
  );
}
