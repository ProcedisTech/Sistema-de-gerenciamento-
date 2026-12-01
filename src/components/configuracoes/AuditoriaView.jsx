import { useCallback, useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { auditoriaApi, clinicaApi, equipeApi } from "../../services/api";
import { usePapel } from "../../hooks/usePapel";
import { useToast } from "../../contexts/useToast.js";
import { formatarInstante } from "../../utils/datasClinica";
import { useFusoClinica } from "../hooks/useFusoClinica";
import { agendaEnterClass } from "../agenda/agendaEnterClasses.js";
import { ConfigCardStackSkeleton } from "../shared/ConfigPanelSkeletons";
import { PrototypeIcon } from "./PrototypeIcon";
import { AuditoriaDetailsModal } from "./AuditoriaDetailsModal";
import {
  ACOES_MAP,
  auditReportClinic,
  dentroDoPeriodo,
  formatData,
  formatarEntidade,
} from "./AuditoriaUtils";

const ITENS_POR_PAGINA = 5;
const LIMITE_CARGA = 200;
const PRIMEIRA_PAGINA = 1;
const SEM_CLINICA = null;
const SEM_PESSOAS = [];
// Fora do componente: o lint do React barra Date.now() direto no render.
const instanteAtual = () => Date.now();
const OPCOES_PERIODO = [
  ["", "Todo o período"],
  ["1h", "Última hora"],
  ["hoje", "Hoje"],
  ["semana", "Esta semana"],
  ["mes", "Este mês"],
  ["ano", "Este ano"],
  ["7", "Últimos 7 dias"],
  ["30", "Últimos 30 dias"],
];

// Classes repetidas em vários pontos da tela.
const FORMA_CARTAO =
  "rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
const ROTULO_CAMPO = "text-xs font-semibold leading-[18px] text-slate-500";
const CAMPO_FORM =
  "h-11 rounded-[10px] border border-[#dce5ed] bg-white px-3 text-sm text-app-ink placeholder:text-slate-400";
const BOTAO_BASE =
  "flex h-10 items-center justify-center gap-1.5 rounded-[10px] border !text-[13px] !leading-[19.5px] transition duration-150 disabled:cursor-default disabled:opacity-40";
const BOTAO_PRIMARIO = `${BOTAO_BASE} border-app-accent bg-app-accent px-3.5 !font-bold !text-white enabled:hover:-translate-y-px enabled:hover:border-[#00977f] enabled:hover:bg-[#00977f] enabled:hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent`;
const BOTAO_SECUNDARIO = `${BOTAO_BASE} border-slate-200 bg-white !font-semibold !text-slate-800 enabled:hover:border-app-accent enabled:hover:!text-[#007f6b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent`;
const CAIXA_MENSAGEM =
  "px-5 py-12 text-center text-sm leading-[21px] text-slate-500";

const marcadoSuspeito = (reg) => (reg.suspeito ?? reg.isSuspeito) === true;
const motivoSuspeita = (reg) => reg.motivoSuspeita || reg.motivo;
const nomeDaAcao = (codigo) =>
  ACOES_MAP[codigo]?.label || (codigo ? codigo.replace(/_/g, " ") : "Ação");
function iconePara(nome) {
  if (nome.startsWith("Convite")) return "mail";
  if (nome.includes("perfil") || nome.startsWith("Perfil")) return "shield";
  if (nome.startsWith("Acesso")) return "lock";
  return "pen";
}
// O jsPDF não desenha setas e pontuação tipográfica na fonte padrão.
function textoSeguroPdf(entrada) {
  return String(entrada ?? "")
    .replace(/[➔➜→➡←-⇿➐-➿]/g, " -> ")
    .replace(/[—–]/g, " - ")
    .replace(/[•·]/g, " | ")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\r\n/g, "\n")
    .trim();
}
function descricaoPdf(entrada) {
  if (!entrada) return "-";
  const texto = textoSeguroPdf(entrada);
  const separador = " - Alterado: ";
  const pos = texto.indexOf(separador);
  if (pos < 0) return texto;
  return `${texto.slice(0, pos)}\nAlterado: ${texto.slice(pos + separador.length)}`;
}

function celulasPdf(reg, fuso) {
  const perfil = reg.perfilAcessoNome || reg.papel || "Perfil não registrado";
  const sinalizacao = marcadoSuspeito(reg)
    ? `Ação suspeita\n${motivoSuspeita(reg) || "Conferir registro"}`
    : "Sem sinalização";
  return [
    `${formatData(reg.criadoEm, fuso)}\n\n${reg.nomeUsuario || "Não registrado"}\n${perfil}`,
    `${nomeDaAcao(reg.acao)}\n${reg.permissaoModulo || formatarEntidade(reg.entidade)}\n\n${descricaoPdf(reg.descricao || reg.permissaoDescricao)}`,
    `${sinalizacao}\n\nIP: ${reg.ipOrigem || "Não registrado"}\n${reg.userAgent || "Dispositivo não registrado"}`,
  ].map(textoSeguroPdf);
}

function gerarRelatorioPdf({
  clinica,
  linhas,
  apenasSuspeitas,
  ordem,
  aviso,
  fuso,
}) {
  const pdf = new jsPDF("landscape");
  const margem = 16;
  const largPagina = pdf.internal.pageSize.getWidth();
  const altPagina = pdf.internal.pageSize.getHeight();
  const dadosClinica = auditReportClinic(clinica);
  pdf.setFontSize(11);
  const nomeQuebrado = pdf.splitTextToSize(
    textoSeguroPdf(dadosClinica.nome),
    largPagina - 2 * margem - 40,
  );
  const avisoQuebrado = aviso
    ? pdf.splitTextToSize(aviso, largPagina - 2 * margem)
    : [];
  const contexto = `${apenasSuspeitas ? "Apenas ações suspeitas" : "Todas as sinalizações"} | ${
    ordem === "asc" ? "Mais antigas primeiro" : "Mais recentes primeiro"
  }`;
  const alturaTopo = 44 + 5 * nomeQuebrado.length + 4 * avisoQuebrado.length;
  const textosAntes = new WeakMap();

  const desenharTopo = () => {
    const yRegua = 39 + 5 * nomeQuebrado.length;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(0, 127, 107);
    pdf.text("HISTÓRICO / AUDITORIA", margem, 16);
    pdf.setFontSize(20);
    pdf.setTextColor(15, 23, 42);
    pdf.text("Registro de atividades", margem, 26);
    pdf.setFontSize(11);
    pdf.text(nomeQuebrado, margem, 34);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      `CNPJ: ${dadosClinica.cnpj}`,
      margem,
      34 + 5 * nomeQuebrado.length,
    );
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(24);
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(linhas.length), largPagina - margem, 24, {
      align: "right",
    });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    pdf.text("registros", largPagina - margem, 30, { align: "right" });
    pdf.setDrawColor(0, 168, 142);
    pdf.setLineWidth(0.5);
    pdf.line(margem, yRegua, largPagina - margem, yRegua);
    pdf.text(contexto, margem, yRegua + 6);
    if (avisoQuebrado.length) pdf.text(avisoQuebrado, margem, yRegua + 11);
  };

  const larguraUtil = largPagina - 2 * margem;
  autoTable(pdf, {
    head: [["DATA E RESPONSÁVEL", "AÇÃO REALIZADA", "ORIGEM E SINALIZAÇÃO"]],
    body: linhas.map((reg) => celulasPdf(reg, fuso)),
    theme: "plain",
    startY: alturaTopo + 8,
    margin: { left: margem, right: margem, top: alturaTopo + 8, bottom: 24 },
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 5,
      overflow: "linebreak",
      valign: "top",
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.2 },
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [100, 116, 139],
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: 4,
    },
    columnStyles: {
      0: { cellWidth: larguraUtil * 0.24 },
      1: { cellWidth: larguraUtil * 0.43 },
      2: { cellWidth: larguraUtil * 0.33, fontSize: 8 },
    },
    // O autoTable não deixa estilizar linha a linha: esvazia a célula e redesenha à mão.
    willDrawCell: (dados) => {
      if (dados.section !== "body") return;
      const celula = dados.cell;
      if (
        dados.column.index === 2 &&
        marcadoSuspeito(linhas[dados.row.index])
      ) {
        pdf.setFillColor(255, 241, 242);
        pdf.rect(celula.x, celula.y, celula.width, celula.height, "F");
      }
      textosAntes.set(celula, celula.text);
      celula.text = [];
    },
    didDrawCell: (dados) => {
      if (dados.section !== "body") return;
      const celula = dados.cell;
      const coluna = dados.column.index;
      const alerta = coluna === 2 && marcadoSuspeito(linhas[dados.row.index]);
      const corpo = celula.styles.fontSize;
      const passo =
        (corpo / pdf.internal.scaleFactor) * pdf.getLineHeightFactor();
      const x = celula.x + celula.padding("left");
      let y = celula.y + celula.padding("top");
      (textosAntes.get(celula) || []).forEach((trecho, idx) => {
        if (trecho) {
          const negrito =
            (coluna === 0 && idx === 2) || (coluna === 1 && idx <= 1);
          const ehModulo = coluna === 1 && idx === 1;
          pdf.setFont("helvetica", negrito ? "bold" : "normal");
          pdf.setFontSize(corpo);
          if (ehModulo) {
            pdf.setFillColor(226, 247, 242);
            const caixa = Math.min(
              pdf.getTextWidth(trecho) + 2,
              celula.width - 8,
            );
            pdf.roundedRect(x - 1, y - 0.5, caixa, passo + 1, 1, 1, "F");
            pdf.setTextColor(0, 127, 107);
          } else if (negrito) {
            pdf.setTextColor(15, 23, 42);
          } else if (alerta) {
            pdf.setTextColor(153, 27, 27);
          } else {
            pdf.setTextColor(30, 41, 59);
          }
          pdf.text(trecho, x, y, { baseline: "top" });
        }
        y += passo;
      });
    },
    willDrawPage: desenharTopo,
  });

  const totalPaginasPdf = pdf.getNumberOfPages();
  for (let num = 1; num <= totalPaginasPdf; num += 1) {
    pdf.setPage(num);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text(
      "Sinalizações de ações suspeitas indicam necessidade de conferência e não confirmam uma irregularidade.",
      margem,
      altPagina - 15,
    );
    const emitidoEm = formatarInstante(new Date().toISOString(), fuso, {
      dateStyle: "short",
      timeStyle: "short",
    });
    pdf.text(`Gerado em: ${emitidoEm}`, margem, altPagina - 9);
    pdf.text(
      `Página ${num} de ${totalPaginasPdf}`,
      largPagina - margem,
      altPagina - 9,
      { align: "right" },
    );
  }
  pdf.save("relatorio_auditoria.pdf");
}

function FaixaAviso({ texto, classeEntrada }) {
  return (
    <div
      className={`mb-4 flex items-center gap-2 rounded-xl border border-[#ccfbef] bg-[#f0fdf9] px-3.5 py-3 text-[13px] leading-[19.5px] text-teal-800 ${classeEntrada}`}
      role="status"
    >
      <PrototypeIcon name="info" size="s" />
      <span>{texto}</span>
    </div>
  );
}

function FaixaFalha({ texto, aoTentar }) {
  return (
    <div
      className="mb-4 flex items-center justify-between gap-3 rounded-[10px] border border-red-200 bg-red-50 p-3 text-[13px] leading-[19.5px] text-red-800"
      role="alert"
    >
      <span>{texto}</span>
      <button
        type="button"
        className={`${BOTAO_SECUNDARIO} shrink-0 px-3.5`}
        onClick={aoTentar}
      >
        Tentar novamente
      </button>
    </div>
  );
}

function CartaoResumo({ rotulo, valor, icone, alerta, embutido }) {
  return (
    <div
      data-testid="audit-resumo-card"
      data-alerta={alerta ? "true" : "false"}
      className={`flex items-center justify-between gap-3 p-4 ${embutido ? "" : "md:p-5"} ${FORMA_CARTAO} ${
        alerta
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-slate-200 bg-white text-app-ink"
      }`}
    >
      <div>
        <div
          className={`text-xs font-semibold leading-[18px] ${alerta ? "text-red-800" : "text-slate-500"}`}
        >
          {rotulo}
        </div>
        <div className="text-2xl font-bold leading-9 tracking-[-0.02em] md:text-[28px] md:leading-[42px]">
          {valor}
        </div>
      </div>
      <span
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${
          alerta
            ? "bg-red-100 text-red-800"
            : "bg-app-nav-active text-[#007f6b]"
        }`}
      >
        <PrototypeIcon name={icone} size="l" />
      </span>
    </div>
  );
}

function CampoComRotulo({ id, rotulo, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={ROTULO_CAMPO}>
        {rotulo}
      </label>
      {children}
    </div>
  );
}

function LinhaRegistro({ reg, fuso, aoAbrir }) {
  const nome = nomeDaAcao(reg.acao);
  const alerta = marcadoSuspeito(reg);
  return (
    <button
      type="button"
      data-testid="audit-linha"
      data-suspeito={alerta ? "true" : "false"}
      className={`grid w-full cursor-pointer grid-cols-[1fr_16px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent gap-x-3 gap-y-2.5 border-b border-slate-200 p-4 text-left last:border-b-0 md:min-h-[90px] md:grid-cols-[112px_2fr_3fr_24px] md:items-center md:gap-4 md:p-[18px] ${
        alerta
          ? "bg-[#fffafa] shadow-[inset_3px_0_0_0_#ef4444] hover:bg-[#fff5f5]"
          : "bg-white hover:bg-[#f0fdf9]"
      }`}
      aria-label={`Ver detalhes: ${nome} de ${reg.nomeUsuario || "usuário não informado"}`}
      onClick={() => aoAbrir(reg)}
    >
      <time className="text-sm leading-[21px] md:block" dateTime={reg.criadoEm}>
        <span className="mr-[9px] text-xs font-semibold leading-[18px] text-slate-800 md:mr-0 md:block">
          {formatarInstante(reg.criadoEm, fuso, {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          })}
        </span>
        <span className="text-xs leading-[18px] text-slate-500 md:block">
          {formatarInstante(reg.criadoEm, fuso, {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </span>
      </time>
      <span className="flex items-center gap-2.5">
        <span
          data-testid="audit-ponto"
          className={`flex h-[34px] w-[34px] items-center justify-center rounded-[10px] ${
            alerta
              ? "bg-red-100 text-red-800"
              : "bg-app-nav-active text-[#007f6b]"
          }`}
        >
          <PrototypeIcon name={iconePara(nome)} size="s" />
        </span>
        <span>
          <b className="block text-[13px] font-bold leading-[19.5px] text-app-ink">
            {reg.nomeUsuario || "Nome não registrado"}
          </b>
          <small className="mt-1 block text-xs font-normal leading-[18px] text-slate-500">
            {reg.perfilAcessoNome || reg.papel || "Perfil não registrado"}
          </small>
        </span>
      </span>
      <span>
        <b className="block text-[13px] font-bold leading-[19.5px] text-app-ink">
          {nome}
        </b>
        <small className="block text-xs font-normal leading-[18px] text-slate-500">
          {`${reg.descricao || reg.permissaoDescricao || formatarEntidade(reg.entidade)} · ${formatarEntidade(reg.entidade || reg.permissaoModulo)}`}
        </small>
        {alerta && (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-[3px] text-[11px] font-bold leading-[16.5px] text-red-800">
            <PrototypeIcon name="info" size="s" />
            Ação suspeita
          </span>
        )}
      </span>
      <span className="col-start-2 row-span-3 row-start-1 flex self-center text-slate-400 md:col-auto md:row-auto md:row-span-1 md:self-auto">
        <PrototypeIcon name="cr" size="s" />
      </span>
    </button>
  );
}

function ListaVazia({ semNenhum }) {
  return (
    <div className={CAIXA_MENSAGEM}>
      <PrototypeIcon name="hist" size="l" className="block" />
      <h3 className="text-base font-bold leading-6 text-app-ink">
        {semNenhum
          ? "Nenhum registro de auditoria"
          : "Nenhum registro encontrado"}
      </h3>
      <p className="mt-1">
        {semNenhum
          ? "As ações realizadas na clínica aparecerão aqui."
          : "Tente outro período ou ajuste os filtros."}
      </p>
    </div>
  );
}

function Paginador({ atual, total, classeEntrada, irPara }) {
  const botaoPag = `${BOTAO_SECUNDARIO} px-2.5 md:px-3.5`;
  return (
    <div
      className={`flex items-center justify-center gap-2 pt-[18px] md:justify-end ${classeEntrada}`}
    >
      <span className="flex-1 text-center text-[13px] leading-[19.5px] text-slate-500 md:mr-auto md:flex-none md:text-left">{`Página ${atual} de ${total}`}</span>
      <button
        type="button"
        className={botaoPag}
        disabled={atual <= 1}
        onClick={() => irPara(atual - 1)}
      >
        <PrototypeIcon name="cl" size="s" />
        Anterior
      </button>
      <button
        type="button"
        className={botaoPag}
        disabled={atual >= total}
        onClick={() => irPara(atual + 1)}
      >
        Próxima
        <PrototypeIcon name="cr" size="s" />
      </button>
    </div>
  );
}

export function AuditoriaView({ roleUserId = "" } = {}) {
  const avisos = useToast();
  const { canExportPdf } = usePapel();
  const { fuso } = useFusoClinica();
  const [itens, setItens] = useState([]);
  const [totalServidor, setTotalServidor] = useState(0);
  const [clinica, setClinica] = useState(SEM_CLINICA);
  const [equipe, setEquipe] = useState(SEM_PESSOAS);
  const [carregando, setCarregando] = useState(true);
  const [falhouHistorico, setFalhouHistorico] = useState(false);
  const [falhouClinica, setFalhouClinica] = useState(false);
  const [falhouEquipe, setFalhouEquipe] = useState(false);

  const [termoBusca, setTermoBusca] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [responsavel, setResponsavel] = useState(roleUserId || "");
  const [acaoSel, setAcaoSel] = useState("");
  const [apenasSuspeitas, setApenasSuspeitas] = useState(false);
  const [sentido, setSentido] = useState("desc");
  const [pagina, setPagina] = useState(1);
  const [aberto, setAberto] = useState(null);
  const [mostrarRelatorio, setMostrarRelatorio] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [animando, setAnimando] = useState(true);
  const [propVista, setPropVista] = useState(roleUserId);
  // Dentro da ficha da pessoa (recebe o responsável): cartões mais compactos.
  const embutido = !!roleUserId;
  // A prop manda no filtro de responsável quando muda (ajuste no render, sem efeito).
  if (propVista !== roleUserId) {
    setPropVista(roleUserId);
    setResponsavel(roleUserId || "");
    setPagina(PRIMEIRA_PAGINA);
  }
  const buscarHistorico = useCallback(
    () =>
      auditoriaApi
        .list({ page: 0, size: LIMITE_CARGA })
        .then((resp) => {
          const conteudo = resp?.content ?? [];
          setItens(conteudo);
          setTotalServidor(resp?.totalElements ?? conteudo.length);
        })
        .catch((e) => {
          console.error("Erro ao carregar auditoria:", e);
          setFalhouHistorico(true);
          setItens([]);
        })
        .finally(() => setCarregando(false)),
    [],
  );
  const buscarClinica = useCallback(
    () =>
      clinicaApi
        .buscar()
        .then(setClinica)
        .catch((e) => {
          console.error("Erro ao carregar clínica:", e);
          setFalhouClinica(true);
        }),
    [],
  );
  const buscarEquipe = useCallback(
    () =>
      equipeApi
        .list()
        .then((lista) => setEquipe(lista ?? []))
        .catch((e) => {
          console.error("Erro ao carregar equipe:", e);
          setFalhouEquipe(true);
        }),
    [],
  );

  useEffect(() => {
    buscarEquipe();
    buscarHistorico();
    buscarClinica();
    const timer = setTimeout(() => setAnimando(false), 1800);
    return () => clearTimeout(timer);
  }, [buscarEquipe, buscarHistorico, buscarClinica]);

  const repetirHistorico = () => {
    setFalhouHistorico(false);
    setCarregando(true);
    buscarHistorico();
  };
  const repetirClinica = () => {
    setFalhouClinica(false);
    buscarClinica();
  };
  const repetirEquipe = () => {
    setFalhouEquipe(false);
    buscarEquipe();
  };

  // Todo filtro volta à página 1.
  const comReinicio = (aplicar) => (valor) => {
    aplicar(valor);
    setPagina(1);
  };

  const zerarFiltros = () => {
    setTermoBusca("");
    setPeriodo("");
    setResponsavel(roleUserId || "");
    setAcaoSel("");
    setApenasSuspeitas(false);
    setSentido("desc");
    setPagina(1);
  };
  const visiveis = useMemo(() => {
    const agora = instanteAtual();
    let lista = periodo
      ? itens.filter((r) => dentroDoPeriodo(r.criadoEm, periodo, fuso, agora))
      : itens;
    if (responsavel) lista = lista.filter((r) => r.roleUserId === responsavel);
    if (acaoSel) lista = lista.filter((r) => r.acao === acaoSel);
    const busca = termoBusca.trim().toLowerCase();
    if (busca) {
      lista = lista.filter((r) =>
        [
          r.nomeUsuario,
          r.papel,
          r.perfilAcessoNome,
          r.permissaoNome,
          r.permissaoCodigo,
          r.permissaoModulo,
          r.acao,
          ACOES_MAP[r.acao]?.label,
          r.entidade,
          r.descricao,
          r.ipOrigem,
          r.userAgent,
          motivoSuspeita(r),
        ].some((c) => c && String(c).toLowerCase().includes(busca)),
      );
    }
    if (apenasSuspeitas) lista = lista.filter(marcadoSuspeito);
    const instante = (r) => new Date(r.criadoEm).getTime();
    const sinal = sentido === "asc" ? 1 : -1;
    return [...lista].sort((a, b) => sinal * (instante(a) - instante(b)));
  }, [
    itens,
    periodo,
    responsavel,
    acaoSel,
    termoBusca,
    apenasSuspeitas,
    sentido,
    fuso,
  ]);

  const qtdPaginas = Math.max(1, Math.ceil(visiveis.length / ITENS_POR_PAGINA));
  const paginaVigente = Math.min(pagina, qtdPaginas);
  const daPagina = visiveis.slice(
    (paginaVigente - 1) * ITENS_POR_PAGINA,
    paginaVigente * ITENS_POR_PAGINA,
  );
  const opcoesResponsavel = useMemo(() => {
    const conhecidos = new Set(equipe.map((p) => p.id));
    const adicionais = [];
    itens.forEach((r) => {
      if (r.roleUserId && !conhecidos.has(r.roleUserId)) {
        conhecidos.add(r.roleUserId);
        adicionais.push({
          id: r.roleUserId,
          nomeCompleto: r.nomeUsuario || "Nome não registrado",
        });
      }
    });
    return [...equipe, ...adicionais];
  }, [equipe, itens]);
  const opcoesAcao = useMemo(() => {
    const codigos = new Set([
      ...Object.keys(ACOES_MAP),
      ...itens.map((r) => r.acao).filter(Boolean),
    ]);
    return [...codigos]
      .map((codigo) => ({ codigo, rotulo: nomeDaAcao(codigo) }))
      .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  }, [itens]);
  const qtdSuspeitas = visiveis.filter(marcadoSuspeito).length;
  const qtdPessoas = new Set(visiveis.map((r) => r.roleUserId).filter(Boolean))
    .size;
  const parcial = totalServidor > itens.length;
  const textoParcial = parcial
    ? `Mostrando as ${itens.length} ações mais recentes de ${totalServidor} no total.`
    : "";
  const indisponivel = carregando || falhouHistorico;
  const exibir = (n) => (indisponivel ? "—" : n);
  const exportacaoLiberada =
    !indisponivel && !!clinica && !falhouClinica && visiveis.length > 0;

  async function exportarPdf() {
    if (!canExportPdf || gerando || !exportacaoLiberada) return;
    setGerando(true);
    try {
      await auditoriaApi.registrarExportacao();
    } catch (e) {
      console.error("Erro ao registrar exportação da auditoria:", e);
      avisos.error(
        "Não foi possível registrar a auditoria da exportação. PDF não gerado.",
      );
      setGerando(false);
      return;
    }
    try {
      gerarRelatorioPdf({
        clinica,
        linhas: visiveis,
        apenasSuspeitas,
        ordem: sentido,
        aviso: textoParcial,
        fuso,
      });
    } catch (e) {
      console.error("Erro ao gerar PDF da auditoria:", e);
      avisos.error("Não foi possível gerar o PDF. Tente novamente.");
    }
    setGerando(false);
  }

  const dadosRelatorio = {
    clinica,
    rows: visiveis,
    suspeitas: apenasSuspeitas,
    ordem: sentido,
    exportar: exportarPdf,
    exportando: gerando,
    limite: textoParcial,
  };

  const cartoesResumo = [
    { rotulo: "Registros encontrados", valor: visiveis.length, icone: "hist" },
    {
      rotulo: "Ações suspeitas",
      valor: qtdSuspeitas,
      icone: "info",
      alerta: qtdSuspeitas > 0,
    },
    { rotulo: "Pessoas com atividade", valor: qtdPessoas, icone: "users" },
  ];

  const entrada100 = agendaEnterClass(animando, "agenda-delay-100");
  const entrada150 = agendaEnterClass(animando, "agenda-delay-150");
  const entrada250 = agendaEnterClass(animando, "agenda-delay-250");

  let corpoLista;
  if (carregando) {
    corpoLista = (
      <div
        className="px-4 py-10 text-sm leading-[21px] text-slate-500"
        role="status"
        aria-label="Carregando histórico"
      >
        <ConfigCardStackSkeleton count={4} className="h-20" />
      </div>
    );
  } else if (falhouHistorico) {
    corpoLista = (
      <div
        className="px-4 py-10 text-center text-sm leading-[21px] text-slate-500"
        role="alert"
      >
        Não foi possível carregar o histórico de auditoria. Tente novamente.
        <br />
        <button
          type="button"
          className={`${BOTAO_SECUNDARIO} mt-3 inline-flex px-3.5`}
          onClick={repetirHistorico}
        >
          Tentar novamente
        </button>
      </div>
    );
  } else if (daPagina.length === 0) {
    corpoLista = <ListaVazia semNenhum={itens.length === 0} />;
  } else {
    corpoLista = daPagina.map((reg) => (
      <LinhaRegistro key={reg.id} reg={reg} fuso={fuso} aoAbrir={setAberto} />
    ));
  }

  return (
    <section className="text-app-ink" aria-label="Histórico de auditoria">
      {!carregando && !falhouHistorico && parcial && (
        <FaixaAviso
          texto={`${textoParcial} Os filtros são aplicados apenas às ações carregadas.`}
          classeEntrada={entrada100}
        />
      )}

      <div
        className={`grid grid-cols-1 ${embutido ? "mb-[34px] gap-6" : "mb-5 gap-2.5"} md:grid-cols-3 md:gap-3.5 ${entrada100}`}
      >
        {cartoesResumo.map((c) => (
          <CartaoResumo
            key={c.rotulo}
            rotulo={c.rotulo}
            valor={exibir(c.valor)}
            icone={c.icone}
            alerta={!!c.alerta}
            embutido={embutido}
          />
        ))}
      </div>

      <div
        className={`border-slate-200 bg-white p-4 ${embutido ? "" : "md:p-5"} ${FORMA_CARTAO}`}
      >
        <div
          className={`flex items-center gap-2 ${embutido ? "pb-2" : ""} text-sm font-bold leading-[21px] ${entrada150}`}
        >
          <span className="flex text-[#007f6b]">
            <PrototypeIcon name="search" size="s" />
          </span>
          <h3
            className={`font-bold text-app-ink ${embutido ? "flex text-[15px] leading-[22.5px]" : "text-sm leading-[21px]"}`}
          >
            Filtrar histórico
          </h3>
        </div>

        <div
          className={`mb-[18px] mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr] ${entrada150}`}
        >
          <CampoComRotulo id="audit-busca" rotulo="Buscar registro">
            <input
              id="audit-busca"
              className={`${CAMPO_FORM} w-full`}
              type="text"
              value={termoBusca}
              placeholder="Pessoa, ação, perfil, módulo ou IP"
              onChange={(e) => comReinicio(setTermoBusca)(e.target.value)}
            />
          </CampoComRotulo>
          <CampoComRotulo id="audit-periodo" rotulo="Período">
            <select
              id="audit-periodo"
              className={`${CAMPO_FORM} w-full`}
              value={periodo}
              onChange={(e) => comReinicio(setPeriodo)(e.target.value)}
            >
              {OPCOES_PERIODO.map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </CampoComRotulo>
          <CampoComRotulo id="audit-responsavel" rotulo="Responsável">
            <select
              id="audit-responsavel"
              className={`${CAMPO_FORM} w-full`}
              value={responsavel}
              onChange={(e) => comReinicio(setResponsavel)(e.target.value)}
            >
              <option value="">Todas as pessoas</option>
              {opcoesResponsavel.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nomeCompleto}
                </option>
              ))}
            </select>
          </CampoComRotulo>
          <CampoComRotulo id="audit-acao" rotulo="Ação">
            <select
              id="audit-acao"
              className={`${CAMPO_FORM} w-full`}
              value={acaoSel}
              onChange={(e) => comReinicio(setAcaoSel)(e.target.value)}
            >
              <option value="">Todas as ações</option>
              {opcoesAcao.map((a) => (
                <option key={a.codigo} value={a.codigo}>
                  {a.rotulo}
                </option>
              ))}
            </select>
          </CampoComRotulo>
        </div>

        {falhouClinica && (
          <FaixaFalha
            texto="Não foi possível carregar os dados da clínica para o relatório."
            aoTentar={repetirClinica}
          />
        )}
        {falhouEquipe && (
          <FaixaFalha
            texto="Não foi possível carregar a lista da equipe."
            aoTentar={repetirEquipe}
          />
        )}

        <div
          className={`mb-[18px] flex flex-wrap items-center gap-4 border-b border-slate-200 pb-[18px] ${entrada150}`}
        >
          <label
            className={`flex w-full cursor-pointer items-center gap-2 rounded-[10px] border px-3 py-2.5 text-xs font-semibold leading-[18px] md:w-auto ${
              apenasSuspeitas
                ? "border-orange-200 bg-orange-50 text-orange-800"
                : "border-slate-200 bg-slate-50 text-app-ink"
            }`}
          >
            <input
              type="checkbox"
              className="h-[18px] w-[18px] accent-app-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
              checked={apenasSuspeitas}
              onChange={(e) =>
                comReinicio(setApenasSuspeitas)(e.target.checked)
              }
            />
            <PrototypeIcon name="info" size="s" />
            Mostrar apenas ações suspeitas
          </label>
          <select
            className={`${CAMPO_FORM} w-full md:ml-auto md:w-auto`}
            aria-label="Ordenação"
            value={sentido}
            onChange={(e) => comReinicio(setSentido)(e.target.value)}
          >
            <option value="desc">Mais recentes primeiro</option>
            <option value="asc">Mais antigas primeiro</option>
          </select>
        </div>

        <div
          className={`mb-3.5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${agendaEnterClass(animando, "agenda-delay-200")}`}
        >
          <div
            className="text-[13px] font-semibold leading-[19.5px] text-slate-800"
            aria-live="polite"
          >
            {carregando
              ? "Carregando registros…"
              : falhouHistorico
                ? "Histórico indisponível"
                : `${visiveis.length} registros encontrados`}
          </div>
          <div className="flex gap-2">
            {canExportPdf && (
              <button
                type="button"
                className={`${BOTAO_PRIMARIO} flex-1 md:flex-none`}
                disabled={!exportacaoLiberada || gerando}
                onClick={() => setMostrarRelatorio(true)}
              >
                <PrototypeIcon name="file" size="s" />
                {gerando ? "Gerando PDF…" : "Exportar / PDF"}
              </button>
            )}
            <button
              type="button"
              className={`${BOTAO_SECUNDARIO} flex-1 px-3.5 md:flex-none`}
              onClick={zerarFiltros}
            >
              Limpar filtros
            </button>
          </div>
        </div>

        <div
          className={`overflow-hidden rounded-xl border border-slate-200 bg-white ${entrada250}`}
        >
          {!indisponivel && daPagina.length > 0 && (
            <div
              className="hidden grid-cols-[112px_2fr_3fr_24px] gap-4 border-b border-slate-200 bg-slate-50 px-[18px] py-3 text-[11px] font-bold uppercase leading-[16.5px] tracking-[0.06em] text-slate-500 md:grid"
              aria-hidden="true"
            >
              <span>Data e hora</span>
              <span>Responsável</span>
              <span>Ação realizada</span>
              <span />
            </div>
          )}
          {corpoLista}
        </div>

        {!indisponivel && visiveis.length > 0 && (
          <Paginador
            atual={paginaVigente}
            total={qtdPaginas}
            classeEntrada={entrada250}
            irPara={setPagina}
          />
        )}

        <p className="mt-4 text-xs leading-[19.2px] text-slate-500">
          As sinalizações de ações suspeitas devem ser conferidas e não
          confirmam uma irregularidade.
        </p>
      </div>

      {mostrarRelatorio && canExportPdf && (
        <AuditoriaDetailsModal
          relatorio={dadosRelatorio}
          onClose={() => setMostrarRelatorio(false)}
        />
      )}
      <AuditoriaDetailsModal
        registro={aberto}
        onClose={() => setAberto(null)}
      />
    </section>
  );
}
