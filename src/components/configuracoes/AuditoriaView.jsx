// Auditoria refeita, onda 1 (só tela; protótipo aprovado de 03/12).
// O servidor pagina, ordena (mais nova primeiro) e filtra por pessoa, "para conferir" e busca:
// a tela pede 30 por vez. Período, área e tipo filtram o que já chegou (o servidor ganha esses
// filtros na onda 2). Exportar busca TODAS as páginas do filtro de agora.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Layers,
  Lock,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";
import { auditoriaApi, clinicaApi, equipeApi } from "../../services/api";
import { usePapel } from "../../hooks/usePapel";
import { useToast } from "../../contexts/useToast.js";
import {
  diaDoInstante,
  formatarInstante,
  hojeDaClinica,
  somarDias,
} from "../../utils/datasClinica";
import { useFusoClinica } from "../hooks/useFusoClinica";
import { ConfigCardStackSkeleton } from "../shared/ConfigPanelSkeletons";
import { dentroDoPeriodo } from "./AuditoriaUtils";
import { semTrechoDeAlteracao } from "./auditoriaAlteracoes";
import {
  AREAS,
  AREAS_FILTRO,
  TIPOS,
  TIPOS_FILTRO,
  areaDoRegistro,
  marcadoSuspeito,
  nomeDaAcao,
  tipoDaAcao,
} from "./auditoriaClassificacao";
import { AuditoriaIconeTipo } from "./AuditoriaIconeTipo";
import { AuditoriaDetalhePainel } from "./AuditoriaDetalhePainel";
import {
  LIMITE_EXPORTACAO,
  baixarCsv,
  buscarTodas,
  gerarRelatorioPdf,
} from "./auditoriaExportar";

const POR_PAGINA = 30;
const ESPERA_BUSCA_MS = 350;
const SEM_LISTA = [];

const PERIODOS = [
  ["tudo", "Todo o período"],
  ["hoje", "Hoje"],
  ["7", "Últimos 7 dias"],
  ["30", "Últimos 30 dias"],
  ["mes", "Este mês"],
];
const ROTULO_PERIODO = Object.fromEntries(PERIODOS);

const BOTAO =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border px-3.5 text-[13px] font-semibold transition disabled:cursor-default disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";
const BOTAO_SEC = `${BOTAO} border-slate-200 bg-white text-slate-800 enabled:hover:border-app-accent enabled:hover:text-[#007f6b]`;
const BOTAO_PRI = `${BOTAO} border-app-accent bg-app-accent font-bold text-white enabled:hover:bg-[#00977f]`;
const FILTRO_BTN = (ativo) =>
  `inline-flex h-10 items-center gap-1.5 rounded-[10px] border px-3 text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent ${
    ativo
      ? "border-app-accent bg-[#f0fdf9] text-[#007f6b]"
      : "border-slate-200 bg-white text-slate-800 hover:border-app-accent"
  }`;

const minusculaInicial = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);

function tituloDoDia(dia, hoje, fuso, criadoEm) {
  const nome = formatarInstante(criadoEm, fuso, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const nomeCheio = nome.charAt(0).toUpperCase() + nome.slice(1);
  if (dia === hoje) return { titulo: "Hoje", sub: nomeCheio };
  if (dia === somarDias(hoje, -1)) return { titulo: "Ontem", sub: nomeCheio };
  return { titulo: nomeCheio, sub: "" };
}

function Menu({ id, rotulo, icone, qtd, aberto, aoAlternar, children }) {
  const Icone = icone;
  return (
    <div className="relative" data-menu={id}>
      <button
        type="button"
        className={FILTRO_BTN(qtd > 0)}
        aria-expanded={aberto}
        aria-haspopup="true"
        onClick={() => aoAlternar(id)}
      >
        <Icone size={15} aria-hidden="true" />
        {rotulo}
        {qtd > 0 && (
          <span className="rounded-full bg-app-accent px-1.5 text-[11px] text-white">
            {qtd}
          </span>
        )}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {aberto && (
        <div
          role="group"
          aria-label={rotulo}
          className="absolute left-0 z-20 mt-1 min-w-[240px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
        >
          {children}
        </div>
      )}
    </div>
  );
}

function Opcao({ marcada, aoMarcar, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-app-ink hover:bg-slate-50">
      <input
        type="checkbox"
        className="h-4 w-4 accent-app-accent"
        checked={marcada}
        onChange={aoMarcar}
      />
      {children}
    </label>
  );
}

function Numero({ rotulo, valor, dica, cor, ativo, aoClicar }) {
  return (
    <button
      type="button"
      data-testid="audit-numero"
      aria-pressed={ativo}
      onClick={aoClicar}
      className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition hover:border-app-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent ${
        ativo ? "border-app-accent bg-[#f0fdf9]" : "border-slate-200 bg-white"
      }`}
    >
      <small className="text-xs font-semibold text-slate-500">{rotulo}</small>
      <b className={`text-2xl font-bold leading-9 ${cor || "text-app-ink"}`}>
        {valor}
      </b>
      <em className="text-[11px] not-italic text-slate-400">{dica}</em>
    </button>
  );
}

function LinhaAcao({ reg, fuso, selecionada, aoAbrir }) {
  const tipo = tipoDaAcao(reg.acao);
  const suspeito = marcadoSuspeito(reg);
  const pessoa = reg.nomeUsuario || "Sistema";
  const nome = nomeDaAcao(reg.acao);
  const resumo = semTrechoDeAlteracao(reg.descricao || "");
  return (
    <button
      type="button"
      data-testid="audit-linha"
      data-suspeito={suspeito ? "true" : "false"}
      aria-current={selecionada ? "true" : undefined}
      aria-label={`Ver detalhes: ${nome} de ${pessoa}`}
      onClick={() => aoAbrir(reg)}
      className={`grid w-full grid-cols-[44px_38px_minmax(0,1fr)_16px] items-start gap-3 border-b border-slate-100 px-3 py-3 text-left last:border-b-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-app-accent ${
        selecionada
          ? "bg-[#e6f7f5]"
          : suspeito
            ? "bg-amber-50/40 hover:bg-amber-50"
            : "bg-white hover:bg-slate-50"
      }`}
    >
      <time
        dateTime={reg.criadoEm}
        className="pt-2 text-xs font-semibold tabular-nums text-slate-600"
      >
        {formatarInstante(reg.criadoEm, fuso, {
          hour: "2-digit",
          minute: "2-digit",
        })}
      </time>
      <AuditoriaIconeTipo tipo={tipo} tamanho={34} className="mt-0.5" />
      <span className="min-w-0">
        <span className="block text-[13px] leading-[19.5px] text-app-ink">
          <b>{pessoa}</b> {minusculaInicial(nome)}
        </span>
        {resumo && resumo !== nome && (
          <span className="block truncate text-xs leading-[18px] text-slate-500">
            {resumo}
          </span>
        )}
        <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] leading-4 text-slate-500">
          {(reg.perfilAcessoNome || reg.papel) && (
            <span>{reg.perfilAcessoNome || reg.papel}</span>
          )}
          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
            {AREAS[areaDoRegistro(reg)]}
          </span>
          {suspeito && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-bold text-amber-800">
              <TriangleAlert size={11} aria-hidden="true" /> Para conferir
            </span>
          )}
        </span>
      </span>
      <ChevronRight size={16} className="mt-2 text-slate-400" aria-hidden="true" />
    </button>
  );
}

function ParaConferir({ estado, aberto, aoAlternar, aoAbrir, fuso }) {
  if (estado.carregando || estado.falhou) return null;
  if (estado.total === 0) {
    return (
      <div
        data-testid="audit-conferir"
        className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800"
      >
        Nada para conferir.
      </div>
    );
  }
  return (
    <section
      data-testid="audit-conferir"
      aria-label="Para conferir"
      className="mb-4 rounded-xl border border-amber-200 bg-amber-50/60"
    >
      <div className="flex flex-wrap items-center gap-3 px-3.5 py-3">
        <TriangleAlert size={18} className="text-amber-700" aria-hidden="true" />
        <span className="flex-1 text-[13px] leading-[19.5px] text-amber-900">
          <b>Para conferir · {estado.total}</b>
          <br />
          <small>
            Não é acusação: são ações fora do comum. Confira com a pessoa.
          </small>
        </span>
        <button
          type="button"
          className={BOTAO_SEC}
          aria-expanded={aberto}
          onClick={aoAlternar}
        >
          {aberto ? "Recolher" : "Mostrar"}
          {aberto ? (
            <ChevronUp size={15} aria-hidden="true" />
          ) : (
            <ChevronDown size={15} aria-hidden="true" />
          )}
        </button>
      </div>
      {aberto && (
        <ul className="border-t border-amber-200 bg-white">
          {estado.itens.map((reg) => (
            <li
              key={reg.id}
              className="flex items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 last:border-b-0"
            >
              <AuditoriaIconeTipo tipo={tipoDaAcao(reg.acao)} tamanho={30} />
              <span className="min-w-0 flex-1 text-[13px]">
                <b>{reg.nomeUsuario || "Sistema"}</b>{" "}
                {minusculaInicial(nomeDaAcao(reg.acao))}
                <small className="block text-xs text-slate-500">
                  {formatarInstante(reg.criadoEm, fuso, {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  {(reg.motivoSuspeita || reg.motivo) &&
                    ` · ${reg.motivoSuspeita || reg.motivo}`}
                </small>
              </span>
              <button
                type="button"
                className={`${BOTAO_SEC} h-9`}
                onClick={() => aoAbrir(reg)}
              >
                Ver detalhes
              </button>
            </li>
          ))}
          {estado.total > estado.itens.length && (
            <li className="px-3.5 py-2 text-xs text-slate-500">
              Mostrando as {estado.itens.length} mais recentes de{" "}
              {estado.total}. Use o filtro “Para conferir” para ver todas.
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function ModalExportar({ qtd, aproximado, exportando, aoEscolher, aoFechar }) {
  const ref = useRef(null);
  const refFechar = useRef(aoFechar);
  useEffect(() => {
    refFechar.current = aoFechar;
  });
  useEffect(() => {
    ref.current?.focus();
    const tecla = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        refFechar.current();
      }
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, []);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-exportar-titulo"
        ref={ref}
        tabIndex={-1}
        className="w-full max-w-[420px] rounded-2xl bg-white p-5 shadow-xl outline-none"
      >
        <div className="mb-3 flex items-start gap-3">
          <div className="flex-1">
            <h3 id="audit-exportar-titulo" className="text-base font-bold text-app-ink">
              Exportar o que o filtro trouxe
            </h3>
            <p className="mt-1 text-[13px] text-slate-500">
              {aproximado ? "Até " : ""}
              {qtd} {qtd === 1 ? "ação" : "ações"}, com os filtros de agora (não só
              as que estão na tela).
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            onClick={aoFechar}
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid gap-2">
          <button
            type="button"
            className={`${BOTAO_SEC} justify-start`}
            disabled={exportando}
            onClick={() => aoEscolher("csv")}
          >
            <FileSpreadsheet size={16} aria-hidden="true" /> Planilha (abre no
            Excel)
          </button>
          <button
            type="button"
            className={`${BOTAO_SEC} justify-start`}
            disabled={exportando}
            onClick={() => aoEscolher("pdf")}
          >
            <FileText size={16} aria-hidden="true" /> PDF para imprimir
          </button>
        </div>
        {exportando && (
          <p role="status" className="mt-3 text-xs text-slate-500">
            Buscando as ações e montando o arquivo…
          </p>
        )}
      </div>
    </div>
  );
}

const estadoVazio = (chave) => ({
  chave,
  itens: SEM_LISTA,
  total: 0,
  pagina: 0,
  temMais: false,
  falhou: false,
});

export function AuditoriaView({ roleUserId = "" } = {}) {
  const avisos = useToast();
  const { canExportPdf } = usePapel();
  const { fuso } = useFusoClinica();
  const embutido = !!roleUserId;

  // Filtros que o servidor faz.
  const [pessoaSel, setPessoaSel] = useState("");
  const [termoBusca, setTermoBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [soConferir, setSoConferir] = useState(false);
  // Filtros que a tela faz sobre o que chegou.
  const [periodo, setPeriodo] = useState("tudo");
  const [areas, setAreas] = useState(SEM_LISTA);
  const [tipos, setTipos] = useState(SEM_LISTA);

  const [dados, setDados] = useState(() => estadoVazio(null));
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [recarga, setRecarga] = useState(0);
  const [conferir, setConferir] = useState({
    chave: null,
    itens: SEM_LISTA,
    total: 0,
    falhou: false,
  });
  const [conferirAberto, setConferirAberto] = useState(false);
  const [equipe, setEquipe] = useState(SEM_LISTA);
  const [menu, setMenu] = useState(null);
  const [aberto, setAberto] = useState(null);
  const [exportarAberto, setExportarAberto] = useState(false);
  const [exportando, setExportando] = useState(false);
  const refPessoa = useRef(null);
  const refFiltros = useRef(null);

  const pessoa = roleUserId || pessoaSel;
  const filtrosServidor = useMemo(
    () => ({
      roleUserId: pessoa || undefined,
      search: buscaAplicada || undefined,
      suspeito: soConferir ? true : undefined,
    }),
    [pessoa, buscaAplicada, soConferir],
  );
  const chave = JSON.stringify([filtrosServidor, recarga]);
  const chaveConferir = JSON.stringify([pessoa, recarga]);
  const carregando = dados.chave !== chave;

  useEffect(() => {
    const t = setTimeout(() => setBuscaAplicada(termoBusca.trim()), ESPERA_BUSCA_MS);
    return () => clearTimeout(t);
  }, [termoBusca]);

  useEffect(() => {
    let vivo = true;
    auditoriaApi
      .list({ ...filtrosServidor, page: 0, size: POR_PAGINA })
      .then((resp) => {
        if (!vivo) return;
        const itens = resp?.content ?? [];
        const total = resp?.totalElements ?? itens.length;
        setDados({
          chave,
          itens,
          total,
          pagina: 0,
          temMais: itens.length < total,
          falhou: false,
        });
      })
      .catch((e) => {
        if (!vivo) return;
        console.error("Erro ao carregar auditoria:", e);
        setDados({ ...estadoVazio(chave), falhou: true });
      });
    return () => {
      vivo = false;
    };
  }, [chave, filtrosServidor]);

  useEffect(() => {
    let vivo = true;
    auditoriaApi
      .list({
        roleUserId: pessoa || undefined,
        suspeito: true,
        page: 0,
        size: POR_PAGINA,
      })
      .then((resp) => {
        if (!vivo) return;
        const itens = resp?.content ?? [];
        setConferir({
          chave: chaveConferir,
          itens,
          total: resp?.totalElements ?? itens.length,
          falhou: false,
        });
      })
      .catch(() => {
        if (vivo)
          setConferir({
            chave: chaveConferir,
            itens: SEM_LISTA,
            total: 0,
            falhou: true,
          });
      });
    return () => {
      vivo = false;
    };
  }, [chaveConferir, pessoa]);

  useEffect(() => {
    if (embutido) return;
    equipeApi
      .list()
      .then((lista) => setEquipe(lista ?? SEM_LISTA))
      .catch((e) => console.error("Erro ao carregar equipe:", e));
  }, [embutido]);

  // Menu de filtro fecha ao clicar fora ou com Esc.
  useEffect(() => {
    if (!menu) return undefined;
    const fora = (e) => {
      if (!refFiltros.current?.contains(e.target)) setMenu(null);
    };
    const tecla = (e) => {
      if (e.key === "Escape") setMenu(null);
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [menu]);

  const carregarMais = useCallback(() => {
    if (carregandoMais || !dados.temMais) return;
    const proxima = dados.pagina + 1;
    const chaveAtual = dados.chave;
    setCarregandoMais(true);
    auditoriaApi
      .list({ ...filtrosServidor, page: proxima, size: POR_PAGINA })
      .then((resp) => {
        const novos = resp?.content ?? [];
        setDados((d) => {
          if (d.chave !== chaveAtual) return d;
          const vistos = new Set(d.itens.map((r) => r.id));
          const itens = [...d.itens, ...novos.filter((r) => !vistos.has(r.id))];
          const total = resp?.totalElements ?? d.total;
          return {
            ...d,
            itens,
            total,
            pagina: proxima,
            temMais: novos.length > 0 && itens.length < total,
          };
        });
      })
      .catch((e) => {
        console.error("Erro ao carregar mais auditoria:", e);
        avisos.error("Não foi possível carregar mais ações. Tente novamente.");
      })
      .finally(() => setCarregandoMais(false));
  }, [avisos, carregandoMais, dados, filtrosServidor]);

  const filtroDaTela = useCallback(
    (reg) =>
      (periodo === "tudo" || dentroDoPeriodo(reg.criadoEm, periodo, fuso)) &&
      (areas.length === 0 || areas.includes(areaDoRegistro(reg))) &&
      (tipos.length === 0 || tipos.includes(tipoDaAcao(reg.acao))),
    [periodo, areas, tipos, fuso],
  );
  const lista = useMemo(
    () => dados.itens.filter(filtroDaTela),
    [dados.itens, filtroDaTela],
  );
  // A lista vem da mais nova para a mais antiga: passou do período, acabou.
  const ultimo = dados.itens[dados.itens.length - 1];
  const passouDoPeriodo =
    periodo !== "tudo" && !!ultimo && !dentroDoPeriodo(ultimo.criadoEm, periodo, fuso);
  const podeMais = dados.temMais && !passouDoPeriodo;
  const filtroLocal = periodo !== "tudo" || areas.length > 0 || tipos.length > 0;
  const qtdAcoes = filtroLocal ? lista.length : dados.total;
  const aproximado = filtroLocal && podeMais;

  const hoje = hojeDaClinica(fuso);
  const dias = useMemo(() => {
    const grupos = [];
    for (const reg of lista) {
      const dia = diaDoInstante(reg.criadoEm, fuso);
      const atual = grupos[grupos.length - 1];
      if (atual && atual.dia === dia) atual.itens.push(reg);
      else grupos.push({ dia, primeiro: reg.criadoEm, itens: [reg] });
    }
    return grupos;
  }, [lista, fuso]);

  const opcoesPessoa = useMemo(() => {
    const vistos = new Set(equipe.map((p) => p.id));
    const extras = [];
    dados.itens.forEach((r) => {
      if (r.roleUserId && !vistos.has(r.roleUserId)) {
        vistos.add(r.roleUserId);
        extras.push({ id: r.roleUserId, nomeCompleto: r.nomeUsuario || "Sem nome" });
      }
    });
    return [...equipe, ...extras];
  }, [equipe, dados.itens]);
  const nomePessoa = (id) =>
    opcoesPessoa.find((p) => p.id === id)?.nomeCompleto || "Pessoa";

  const qtdPessoas = new Set(lista.map((r) => r.roleUserId).filter(Boolean)).size;
  const qtdExcluiu = lista.filter((r) => tipoDaAcao(r.acao) === "exc").length;

  const alternar = (setter, valor) =>
    setter((atuais) =>
      atuais.includes(valor) ? atuais.filter((v) => v !== valor) : [...atuais, valor],
    );
  const limparTudo = () => {
    setTermoBusca("");
    setBuscaAplicada("");
    setPeriodo("tudo");
    setAreas(SEM_LISTA);
    setTipos(SEM_LISTA);
    setSoConferir(false);
    if (!embutido) setPessoaSel("");
  };
  const verPessoa = (id) => {
    if (embutido) return;
    setPessoaSel(id);
    setAberto(null);
  };

  const chips = [];
  if (periodo !== "tudo")
    chips.push(["per", "", ROTULO_PERIODO[periodo], () => setPeriodo("tudo")]);
  if (!embutido && pessoaSel)
    chips.push(["pes", pessoaSel, nomePessoa(pessoaSel), () => setPessoaSel("")]);
  areas.forEach((a) =>
    chips.push(["area", a, AREAS[a], () => alternar(setAreas, a)]),
  );
  tipos.forEach((t) =>
    chips.push(["tipo", t, TIPOS[t].rotulo, () => alternar(setTipos, t)]),
  );
  if (soConferir)
    chips.push(["conf", "", "Para conferir", () => setSoConferir(false)]);
  if (buscaAplicada)
    chips.push([
      "q",
      "",
      `Busca: “${buscaAplicada}”`,
      () => {
        setTermoBusca("");
        setBuscaAplicada("");
      },
    ]);

  // Navegação do detalhe segue a lista filtrada.
  const posAberto = aberto ? lista.findIndex((r) => r.id === aberto.id) : -1;
  const fecharDetalhe = useCallback(() => setAberto(null), []);

  async function exportar(formato) {
    if (exportando) return;
    setExportando(true);
    try {
      await auditoriaApi.registrarExportacao();
    } catch (e) {
      console.error("Erro ao registrar exportação da auditoria:", e);
      avisos.error(
        "Não foi possível registrar a exportação na auditoria. Nada foi exportado.",
      );
      setExportando(false);
      return;
    }
    try {
      const { linhas, cortado } = await buscarTodas(
        auditoriaApi.list,
        filtrosServidor,
        {
          manter: filtroDaTela,
          parar: (reg) =>
            periodo !== "tudo" && !dentroDoPeriodo(reg.criadoEm, periodo, fuso),
        },
      );
      const aviso = cortado
        ? `Exportadas as ${LIMITE_EXPORTACAO} ações mais recentes do filtro.`
        : "";
      if (formato === "csv") {
        baixarCsv(linhas, fuso);
      } else {
        const clinica = await clinicaApi.buscar().catch(() => null);
        gerarRelatorioPdf({
          clinica,
          linhas,
          filtros: chips.map((c) => c[2]).join(" | ") || "Sem filtros",
          aviso,
          fuso,
        });
      }
      if (cortado) avisos.error?.(aviso);
      setExportarAberto(false);
    } catch (e) {
      console.error("Erro ao exportar auditoria:", e);
      avisos.error("Não foi possível exportar. Tente novamente.");
    }
    setExportando(false);
  }

  const exibir = (n) => (carregando || dados.falhou ? "—" : n);

  let corpo;
  if (carregando) {
    corpo = (
      <div className="p-4" role="status" aria-label="Carregando histórico">
        <ConfigCardStackSkeleton count={4} className="h-16" />
      </div>
    );
  } else if (dados.falhou) {
    corpo = (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-800"
      >
        <span className="flex-1">
          Não foi possível carregar o histórico de auditoria. Tente novamente.
        </span>
        <button
          type="button"
          className={BOTAO_SEC}
          onClick={() => setRecarga((n) => n + 1)}
        >
          Tentar novamente
        </button>
      </div>
    );
  } else if (dados.itens.length === 0 && chips.length === 0) {
    corpo = (
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
        <h3 className="text-base font-bold text-app-ink">
          Nenhum registro de auditoria
        </h3>
        <p className="mt-1">As ações realizadas na clínica aparecerão aqui.</p>
      </div>
    );
  } else if (lista.length === 0) {
    corpo = (
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-12 text-center text-sm text-slate-500">
        <h3 className="text-base font-bold text-app-ink">
          Nenhuma ação encontrada
        </h3>
        <p className="mt-1">
          Nada com esses filtros em “{ROTULO_PERIODO[periodo]}”.
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {podeMais && (
            <button
              type="button"
              className={BOTAO_SEC}
              disabled={carregandoMais}
              onClick={carregarMais}
            >
              Procurar nas mais antigas
            </button>
          )}
          <button type="button" className={BOTAO_SEC} onClick={limparTudo}>
            Limpar filtros
          </button>
        </div>
      </div>
    );
  } else {
    corpo = (
      <>
        {dias.map((g) => {
          const { titulo, sub } = tituloDoDia(g.dia, hoje, fuso, g.primeiro);
          return (
            <section key={g.dia} aria-label={titulo} className="mb-3">
              <div
                data-testid="audit-dia"
                className="flex items-baseline gap-2 px-1 pb-1.5"
              >
                <b className="text-[13px] text-app-ink">{titulo}</b>
                {sub && <small className="text-xs text-slate-500">{sub}</small>}
                <small className="ml-auto text-xs text-slate-500">
                  {g.itens.length} {g.itens.length === 1 ? "ação" : "ações"}
                </small>
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                {g.itens.map((reg) => (
                  <LinhaAcao
                    key={reg.id}
                    reg={reg}
                    fuso={fuso}
                    selecionada={aberto?.id === reg.id}
                    aoAbrir={setAberto}
                  />
                ))}
              </div>
            </section>
          );
        })}
        <div className="flex flex-wrap items-center justify-center gap-3 py-2 text-xs text-slate-500">
          {podeMais ? (
            <>
              <span>
                Mostrando {lista.length}{" "}
                {filtroLocal
                  ? `de ${dados.itens.length} carregadas (${dados.total} no total)`
                  : `de ${dados.total}`}
              </span>
              <button
                type="button"
                className={BOTAO_SEC}
                disabled={carregandoMais}
                onClick={carregarMais}
              >
                {carregandoMais ? "Carregando…" : `Carregar mais ${POR_PAGINA}`}
              </button>
            </>
          ) : (
            <span>
              Fim da lista · {lista.length} {lista.length === 1 ? "ação" : "ações"}
            </span>
          )}
        </div>
      </>
    );
  }

  return (
    <section className="text-app-ink" aria-label="Histórico de auditoria">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {!embutido && (
          <p className="mr-auto text-[13px] text-slate-500">
            Quem fez o quê, quando e em qual registro da clínica.
          </p>
        )}
        <span
          data-testid="audit-selo"
          className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 ${embutido ? "mr-auto" : ""}`}
        >
          <Lock size={13} aria-hidden="true" /> Não pode ser editado nem apagado
        </span>
        {canExportPdf && (
          <button
            type="button"
            className={BOTAO_PRI}
            disabled={carregando || dados.falhou || lista.length === 0}
            onClick={() => setExportarAberto(true)}
          >
            <Download size={15} aria-hidden="true" /> Exportar
          </button>
        )}
      </div>

      <ParaConferir
        estado={{
          ...conferir,
          carregando: conferir.chave !== chaveConferir,
        }}
        aberto={conferirAberto}
        aoAlternar={() => setConferirAberto((v) => !v)}
        aoAbrir={setAberto}
        fuso={fuso}
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <Numero
          rotulo="Ações"
          valor={exibir(aproximado ? `${qtdAcoes}+` : qtdAcoes)}
          dica={filtroLocal ? "nas carregadas" : "com os filtros de agora"}
          ativo={false}
          aoClicar={limparTudo}
        />
        <Numero
          rotulo="Pessoas"
          valor={exibir(qtdPessoas)}
          dica={embutido ? "nesta lista" : "toque para escolher"}
          ativo={!!pessoaSel}
          aoClicar={() => {
            if (!embutido) refPessoa.current?.focus();
          }}
        />
        <Numero
          rotulo="Excluiu ou cancelou"
          valor={exibir(qtdExcluiu)}
          cor="text-red-700"
          dica="toque para ver só estas"
          ativo={tipos.length === 1 && tipos[0] === "exc"}
          aoClicar={() =>
            setTipos((t) => (t.length === 1 && t[0] === "exc" ? SEM_LISTA : ["exc"]))
          }
        />
        <Numero
          rotulo="Para conferir"
          valor={conferir.chave !== chaveConferir || conferir.falhou ? "—" : conferir.total}
          cor="text-amber-700"
          dica="toque para ver só estas"
          ativo={soConferir}
          aoClicar={() => setSoConferir((v) => !v)}
        />
      </div>

      <div ref={refFiltros} className="mb-2 flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-3 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Buscar na auditoria"
            placeholder="Buscar pessoa, perfil, módulo ou IP"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            className="h-10 w-full rounded-[10px] border border-slate-200 bg-white pl-9 pr-3 text-sm placeholder:text-slate-400"
          />
        </label>
        <select
          aria-label="Período"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value)}
          className={FILTRO_BTN(periodo !== "tudo")}
        >
          {PERIODOS.map(([v, r]) => (
            <option key={v} value={v}>
              {r}
            </option>
          ))}
        </select>
        {!embutido && (
          <select
            ref={refPessoa}
            aria-label="Pessoa"
            value={pessoaSel}
            onChange={(e) => setPessoaSel(e.target.value)}
            className={FILTRO_BTN(!!pessoaSel)}
          >
            <option value="">Todas as pessoas</option>
            {opcoesPessoa.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nomeCompleto}
              </option>
            ))}
          </select>
        )}
        <Menu
          id="area"
          rotulo="Área"
          icone={Layers}
          qtd={areas.length}
          aberto={menu === "area"}
          aoAlternar={(id) => setMenu((m) => (m === id ? null : id))}
        >
          {AREAS_FILTRO.map((a) => (
            <Opcao
              key={a}
              marcada={areas.includes(a)}
              aoMarcar={() => alternar(setAreas, a)}
            >
              {AREAS[a]}
            </Opcao>
          ))}
        </Menu>
        <Menu
          id="tipo"
          rotulo="Tipo"
          icone={Filter}
          qtd={tipos.length}
          aberto={menu === "tipo"}
          aoAlternar={(id) => setMenu((m) => (m === id ? null : id))}
        >
          {TIPOS_FILTRO.map((t) => (
            <Opcao
              key={t}
              marcada={tipos.includes(t)}
              aoMarcar={() => alternar(setTipos, t)}
            >
              <AuditoriaIconeTipo tipo={t} tamanho={22} />
              {TIPOS[t].rotulo}
            </Opcao>
          ))}
        </Menu>
        <button
          type="button"
          aria-pressed={soConferir}
          className={FILTRO_BTN(soConferir)}
          onClick={() => setSoConferir((v) => !v)}
        >
          <TriangleAlert size={15} aria-hidden="true" /> Para conferir
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5" aria-live="polite">
        {chips.map(([tipo, valor, rotulo, tirar]) => (
          <span
            key={`${tipo}-${valor}`}
            data-testid="audit-chip"
            className="inline-flex items-center gap-1 rounded-full border border-app-accent/40 bg-[#f0fdf9] py-1 pl-3 pr-1 text-xs font-semibold text-[#007f6b]"
          >
            {rotulo}
            <button
              type="button"
              aria-label={`Tirar filtro ${rotulo}`}
              className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-white"
              onClick={tirar}
            >
              <X size={12} />
            </button>
          </span>
        ))}
        {chips.length > 0 && (
          <button
            type="button"
            className="px-2 text-xs font-semibold text-slate-500 underline"
            onClick={limparTudo}
          >
            Limpar tudo
          </button>
        )}
        <span className="ml-auto text-xs font-semibold text-slate-600">
          {carregando
            ? "Carregando…"
            : dados.falhou
              ? "Histórico indisponível"
              : `${aproximado ? `${qtdAcoes}+` : qtdAcoes} ${qtdAcoes === 1 ? "ação" : "ações"}`}
        </span>
      </div>
      {filtroLocal && !carregando && !dados.falhou && podeMais && (
        <p className="mb-3 text-xs text-slate-500">
          Período, área e tipo filtram as ações já carregadas. Use “Carregar
          mais” para ir mais longe.
        </p>
      )}

      <div
        className={`grid gap-4 ${aberto ? "lg:grid-cols-[minmax(0,1fr)_400px]" : ""}`}
      >
        <div className={aberto ? "order-2 lg:order-1" : ""}>{corpo}</div>
        {aberto && (
          <div className="order-1 lg:order-2">
            <AuditoriaDetalhePainel
              registro={aberto}
              fuso={fuso}
              aoFechar={fecharDetalhe}
              temMaisNova={posAberto > 0}
              temMaisAntiga={posAberto >= 0 && posAberto < lista.length - 1}
              aoMaisNova={() => setAberto(lista[posAberto - 1])}
              aoMaisAntiga={() => setAberto(lista[posAberto + 1])}
              aoVerPessoa={embutido ? undefined : verPessoa}
            />
          </div>
        )}
      </div>

      {exportarAberto && canExportPdf && (
        <ModalExportar
          qtd={qtdAcoes}
          aproximado={aproximado}
          exportando={exportando}
          aoEscolher={exportar}
          aoFechar={() => !exportando && setExportarAberto(false)}
        />
      )}
    </section>
  );
}
