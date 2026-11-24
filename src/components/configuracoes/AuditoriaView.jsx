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
import "./auditoria.css";

const TAMANHO_PAGINA = 5;
const TAMANHO_CARGA = 200;

const PERIODOS = [
  ["", "Todo o período"],
  ["1h", "Última hora"],
  ["hoje", "Hoje"],
  ["semana", "Esta semana"],
  ["mes", "Este mês"],
  ["ano", "Este ano"],
  ["7", "Últimos 7 dias"],
  ["30", "Últimos 30 dias"],
];

const ehSuspeito = (r) => (r.suspeito ?? r.isSuspeito) === true;
const motivoDe = (r) => r.motivoSuspeita || r.motivo;
const rotuloAcao = (codigo) =>
  ACOES_MAP[codigo]?.label || (codigo ? codigo.replace(/_/g, " ") : "Ação");

function iconeDaAcao(rotulo) {
  if (rotulo.startsWith("Convite")) return "mail";
  if (rotulo.includes("perfil") || rotulo.startsWith("Perfil")) return "shield";
  if (rotulo.startsWith("Acesso")) return "lock";
  return "pen";
}

// O jsPDF não desenha setas e pontuação tipográfica na fonte padrão.
function higienizar(texto) {
  return String(texto ?? "")
    .replace(/[➔➜→➡←-⇿➐-➿]/g, " -> ")
    .replace(/[—–]/g, " - ")
    .replace(/[•·]/g, " | ")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\r\n/g, "\n")
    .trim();
}

function descricaoParaPdf(texto) {
  if (!texto) return "-";
  const limpo = higienizar(texto);
  const marca = " - Alterado: ";
  const i = limpo.indexOf(marca);
  return i < 0
    ? limpo
    : `${limpo.slice(0, i)}\nAlterado: ${limpo.slice(i + marca.length)}`;
}

function linhaDoPdf(r, fuso) {
  const perfil = r.perfilAcessoNome || r.papel || "Perfil não registrado";
  const sinal = ehSuspeito(r)
    ? `Ação suspeita\n${motivoDe(r) || "Conferir registro"}`
    : "Sem sinalização";
  return [
    `${formatData(r.criadoEm, fuso)}\n\n${r.nomeUsuario || "Não registrado"}\n${perfil}`,
    `${rotuloAcao(r.acao)}\n${r.permissaoModulo || formatarEntidade(r.entidade)}\n\n${descricaoParaPdf(r.descricao || r.permissaoDescricao)}`,
    `${sinal}\n\nIP: ${r.ipOrigem || "Não registrado"}\n${r.userAgent || "Dispositivo não registrado"}`,
  ].map(higienizar);
}

export function AuditoriaView({ roleUserId = "" } = {}) {
  const { canExportPdf } = usePapel();
  const toast = useToast();
  const { fuso } = useFusoClinica();

  const [registros, setRegistros] = useState([]);
  const [total, setTotal] = useState(0);
  const [equipe, setEquipe] = useState([]);
  const [clinica, setClinica] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [erroClinica, setErroClinica] = useState(false);
  const [erroEquipe, setErroEquipe] = useState(false);

  const [busca, setBusca] = useState("");
  const [filtroPeriodo, setFiltroPeriodo] = useState("");
  const [filtroResp, setFiltroResp] = useState(roleUserId || "");
  const [filtroAcao, setFiltroAcao] = useState("");
  const [soSuspeitas, setSoSuspeitas] = useState(false);
  const [ordem, setOrdem] = useState("desc");
  const [pagina, setPagina] = useState(1);

  const [selecionado, setSelecionado] = useState(null);
  const [relatorioAberto, setRelatorioAberto] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [entrada, setEntrada] = useState(true);
  const [propAnterior, setPropAnterior] = useState(roleUserId);

  // A prop manda no filtro de responsável quando muda (ajuste no render, sem efeito).
  if (propAnterior !== roleUserId) {
    setPropAnterior(roleUserId);
    setFiltroResp(roleUserId || "");
    setPagina(1);
  }

  const carregarAuditoria = useCallback(async () => {
    try {
      const res = await auditoriaApi.list({ page: 0, size: TAMANHO_CARGA });
      const content = res?.content ?? [];
      setRegistros(content);
      setTotal(res?.totalElements ?? content.length);
    } catch (e) {
      console.error("Erro ao carregar auditoria:", e);
      setErro(true);
      setRegistros([]);
    } finally {
      setCarregando(false);
    }
  }, []);

  const carregarClinica = useCallback(async () => {
    try {
      setClinica(await clinicaApi.buscar());
    } catch (e) {
      console.error("Erro ao carregar clínica:", e);
      setErroClinica(true);
    }
  }, []);

  const carregarEquipe = useCallback(async () => {
    try {
      setEquipe((await equipeApi.list()) ?? []);
    } catch (e) {
      console.error("Erro ao carregar equipe:", e);
      setErroEquipe(true);
    }
  }, []);

  useEffect(() => {
    carregarEquipe();
    carregarAuditoria();
    carregarClinica();
    const t = setTimeout(() => setEntrada(false), 1800);
    return () => clearTimeout(t);
  }, [carregarEquipe, carregarAuditoria, carregarClinica]);

  const tentarAuditoria = () => {
    setErro(false);
    setCarregando(true);
    carregarAuditoria();
  };
  const tentarClinica = () => {
    setErroClinica(false);
    carregarClinica();
  };
  const tentarEquipe = () => {
    setErroEquipe(false);
    carregarEquipe();
  };

  // Todo filtro volta à página 1.
  const filtro = (setter) => (valor) => {
    setter(valor);
    setPagina(1);
  };

  const limparFiltros = () => {
    setBusca("");
    setFiltroPeriodo("");
    setFiltroResp(roleUserId || "");
    setFiltroAcao("");
    setSoSuspeitas(false);
    setOrdem("desc");
    setPagina(1);
  };

  const filtrados = useMemo(() => {
    const agoraMs = Date.now();
    let lista = filtroPeriodo
      ? registros.filter((r) =>
          dentroDoPeriodo(r.criadoEm, filtroPeriodo, fuso, agoraMs),
        )
      : registros;
    if (filtroResp) lista = lista.filter((r) => r.roleUserId === filtroResp);
    if (filtroAcao) lista = lista.filter((r) => r.acao === filtroAcao);
    const termo = busca.trim().toLowerCase();
    if (termo) {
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
          motivoDe(r),
        ].some((campo) => campo && String(campo).toLowerCase().includes(termo)),
      );
    }
    if (soSuspeitas) lista = lista.filter(ehSuspeito);
    const ms = (r) => new Date(r.criadoEm).getTime();
    return [...lista].sort((a, b) =>
      ordem === "asc" ? ms(a) - ms(b) : ms(b) - ms(a),
    );
  }, [
    registros,
    filtroPeriodo,
    filtroResp,
    filtroAcao,
    busca,
    soSuspeitas,
    ordem,
    fuso,
  ]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(filtrados.length / TAMANHO_PAGINA),
  );
  const paginaAtual = Math.min(pagina, totalPaginas);
  const itensDaPagina = filtrados.slice(
    (paginaAtual - 1) * TAMANHO_PAGINA,
    paginaAtual * TAMANHO_PAGINA,
  );

  const opcoesResp = useMemo(() => {
    const ids = new Set(equipe.map((p) => p.id));
    const extras = [];
    registros.forEach((r) => {
      if (r.roleUserId && !ids.has(r.roleUserId)) {
        ids.add(r.roleUserId);
        extras.push({
          id: r.roleUserId,
          nomeCompleto: r.nomeUsuario || "Nome não registrado",
        });
      }
    });
    return [...equipe, ...extras];
  }, [equipe, registros]);

  const opcoesAcao = useMemo(() => {
    const codigos = new Set([
      ...Object.keys(ACOES_MAP),
      ...registros.map((r) => r.acao).filter(Boolean),
    ]);
    return [...codigos]
      .map((codigo) => ({ codigo, rotulo: rotuloAcao(codigo) }))
      .sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
  }, [registros]);

  const suspeitas = filtrados.filter(ehSuspeito).length;
  const pessoas = new Set(filtrados.map((r) => r.roleUserId).filter(Boolean))
    .size;
  const truncado = total > registros.length;
  const limite = truncado
    ? `Mostrando as ${registros.length} ações mais recentes de ${total} no total.`
    : "";
  const valorResumo = (n) => (carregando || erro ? "—" : n);
  const podeExportar =
    !carregando && !erro && !!clinica && !erroClinica && filtrados.length > 0;

  function gerarPdf() {
    const doc = new jsPDF("landscape");
    const M = 16;
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const info = auditReportClinic(clinica);
    doc.setFontSize(11);
    const linhasClinica = doc.splitTextToSize(
      higienizar(info.nome),
      W - 2 * M - 40,
    );
    const linhasLimite = truncado ? doc.splitTextToSize(limite, W - 2 * M) : [];
    const contexto = `${soSuspeitas ? "Apenas ações suspeitas" : "Todas as sinalizações"} | ${
      ordem === "asc" ? "Mais antigas primeiro" : "Mais recentes primeiro"
    }`;
    const alturaCab = 44 + 5 * linhasClinica.length + 4 * linhasLimite.length;
    const textosOriginais = new WeakMap();

    const cabecalho = () => {
      const yLinha = 39 + 5 * linhasClinica.length;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(0, 127, 107);
      doc.text("HISTÓRICO / AUDITORIA", M, 16);
      doc.setFontSize(20);
      doc.setTextColor(15, 23, 42);
      doc.text("Registro de atividades", M, 26);
      doc.setFontSize(11);
      doc.text(linhasClinica, M, 34);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(`CNPJ: ${info.cnpj}`, M, 34 + 5 * linhasClinica.length);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(24);
      doc.setTextColor(15, 23, 42);
      doc.text(String(filtrados.length), W - M, 24, { align: "right" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("registros", W - M, 30, { align: "right" });
      doc.setDrawColor(0, 168, 142);
      doc.setLineWidth(0.5);
      doc.line(M, yLinha, W - M, yLinha);
      doc.text(contexto, M, yLinha + 6);
      if (linhasLimite.length) doc.text(linhasLimite, M, yLinha + 11);
    };

    const largura = W - 2 * M;
    autoTable(doc, {
      head: [["DATA E RESPONSÁVEL", "AÇÃO REALIZADA", "ORIGEM E SINALIZAÇÃO"]],
      body: filtrados.map((r) => linhaDoPdf(r, fuso)),
      theme: "plain",
      startY: alturaCab + 8,
      margin: { left: M, right: M, top: alturaCab + 8, bottom: 24 },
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
        0: { cellWidth: largura * 0.24 },
        1: { cellWidth: largura * 0.43 },
        2: { cellWidth: largura * 0.33, fontSize: 8 },
      },
      // O autoTable não deixa estilizar linha a linha: esvazia a célula e redesenha à mão.
      willDrawCell: (d) => {
        if (d.section !== "body") return;
        const c = d.cell;
        if (d.column.index === 2 && ehSuspeito(filtrados[d.row.index])) {
          doc.setFillColor(255, 241, 242);
          doc.rect(c.x, c.y, c.width, c.height, "F");
        }
        textosOriginais.set(c, c.text);
        c.text = [];
      },
      didDrawCell: (d) => {
        if (d.section !== "body") return;
        const c = d.cell;
        const col = d.column.index;
        const suspeita = col === 2 && ehSuspeito(filtrados[d.row.index]);
        const tamanho = c.styles.fontSize;
        const alturaLinha =
          (tamanho / doc.internal.scaleFactor) * doc.getLineHeightFactor();
        const x = c.x + c.padding("left");
        let y = c.y + c.padding("top");
        (textosOriginais.get(c) || []).forEach((linha, i) => {
          if (linha) {
            const forte = (col === 0 && i === 2) || (col === 1 && i <= 1);
            const modulo = col === 1 && i === 1;
            doc.setFont("helvetica", forte ? "bold" : "normal");
            doc.setFontSize(tamanho);
            if (modulo) {
              doc.setFillColor(226, 247, 242);
              const larg = Math.min(doc.getTextWidth(linha) + 2, c.width - 8);
              doc.roundedRect(x - 1, y - 0.5, larg, alturaLinha + 1, 1, 1, "F");
              doc.setTextColor(0, 127, 107);
            } else if (forte) {
              doc.setTextColor(15, 23, 42);
            } else if (suspeita) {
              doc.setTextColor(153, 27, 27);
            } else {
              doc.setTextColor(30, 41, 59);
            }
            doc.text(linha, x, y, { baseline: "top" });
          }
          y += alturaLinha;
        });
      },
      willDrawPage: cabecalho,
    });

    const paginas = doc.getNumberOfPages();
    for (let n = 1; n <= paginas; n += 1) {
      doc.setPage(n);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(
        "Sinalizações de ações suspeitas indicam necessidade de conferência e não confirmam uma irregularidade.",
        M,
        H - 15,
      );
      const geradoEm = formatarInstante(new Date().toISOString(), fuso, {
        dateStyle: "short",
        timeStyle: "short",
      });
      doc.text(`Gerado em: ${geradoEm}`, M, H - 9);
      doc.text(`Página ${n} de ${paginas}`, W - M, H - 9, { align: "right" });
    }
    doc.save("relatorio_auditoria.pdf");
  }

  async function exportar() {
    if (!canExportPdf || exportando || !podeExportar) return;
    setExportando(true);
    let registrada = false;
    try {
      await auditoriaApi.registrarExportacao();
      registrada = true;
    } catch (e) {
      console.error("Erro ao registrar exportação da auditoria:", e);
      toast.error(
        "Não foi possível registrar a auditoria da exportação. PDF não gerado.",
      );
    }
    if (!registrada) {
      setExportando(false);
      return;
    }
    try {
      gerarPdf();
    } catch (e) {
      console.error("Erro ao gerar PDF da auditoria:", e);
      toast.error("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setExportando(false);
    }
  }

  const relatorio = {
    clinica,
    rows: filtrados,
    suspeitas: soSuspeitas,
    ordem,
    exportar,
    exportando,
    limite,
  };

  const resumo = [
    {
      rotulo: "Registros encontrados",
      valor: filtrados.length,
      icone: "hist",
      alerta: false,
    },
    {
      rotulo: "Ações suspeitas",
      valor: suspeitas,
      icone: "info",
      alerta: suspeitas > 0,
    },
    {
      rotulo: "Pessoas com atividade",
      valor: pessoas,
      icone: "users",
      alerta: false,
    },
  ];

  return (
    <section
      className="prototype-equipe prototype-auditoria"
      aria-label="Histórico de auditoria"
    >
      {!carregando && !erro && truncado && (
        <div
          className={`audit-warning ${agendaEnterClass(entrada, "agenda-delay-100")}`}
          role="status"
        >
          <PrototypeIcon name="info" size="s" />
          <span>{`${limite} Os filtros são aplicados apenas às ações carregadas.`}</span>
        </div>
      )}

      <div
        className={`audit-summary ${agendaEnterClass(entrada, "agenda-delay-100")}`}
      >
        {resumo.map((c) => (
          <div
            key={c.rotulo}
            className={`box audit-summary-card${c.alerta ? " alert" : ""}`}
          >
            <div>
              <div className="audit-summary-label">{c.rotulo}</div>
              <div className="audit-summary-value">{valorResumo(c.valor)}</div>
            </div>
            <span className="audit-summary-icon">
              <PrototypeIcon name={c.icone} size="l" />
            </span>
          </div>
        ))}
      </div>

      <div className="box audit-content">
        <div
          className={`audit-filter-heading ${agendaEnterClass(entrada, "agenda-delay-150")}`}
        >
          <PrototypeIcon name="search" size="s" />
          <h3>Filtrar histórico</h3>
        </div>

        <div
          className={`audit-filters ${agendaEnterClass(entrada, "agenda-delay-150")}`}
        >
          <div className="audit-field audit-field-search">
            <label htmlFor="audit-busca">Buscar registro</label>
            <input
              id="audit-busca"
              className="inp"
              type="text"
              value={busca}
              placeholder="Pessoa, ação, perfil, módulo ou IP"
              onChange={(e) => filtro(setBusca)(e.target.value)}
            />
          </div>
          <div className="audit-field">
            <label htmlFor="audit-periodo">Período</label>
            <select
              id="audit-periodo"
              className="inp"
              value={filtroPeriodo}
              onChange={(e) => filtro(setFiltroPeriodo)(e.target.value)}
            >
              {PERIODOS.map(([valor, rotulo]) => (
                <option key={valor} value={valor}>
                  {rotulo}
                </option>
              ))}
            </select>
          </div>
          <div className="audit-field">
            <label htmlFor="audit-responsavel">Responsável</label>
            <select
              id="audit-responsavel"
              className="inp"
              value={filtroResp}
              onChange={(e) => filtro(setFiltroResp)(e.target.value)}
            >
              <option value="">Todas as pessoas</option>
              {opcoesResp.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nomeCompleto}
                </option>
              ))}
            </select>
          </div>
          <div className="audit-field">
            <label htmlFor="audit-acao">Ação</label>
            <select
              id="audit-acao"
              className="inp"
              value={filtroAcao}
              onChange={(e) => filtro(setFiltroAcao)(e.target.value)}
            >
              <option value="">Todas as ações</option>
              {opcoesAcao.map((a) => (
                <option key={a.codigo} value={a.codigo}>
                  {a.rotulo}
                </option>
              ))}
            </select>
          </div>
        </div>

        {erroClinica && (
          <div className="audit-failure" role="alert">
            <span>
              Não foi possível carregar os dados da clínica para o relatório.
            </span>
            <button type="button" className="btn-s" onClick={tentarClinica}>
              Tentar novamente
            </button>
          </div>
        )}
        {erroEquipe && (
          <div className="audit-failure" role="alert">
            <span>Não foi possível carregar a lista da equipe.</span>
            <button type="button" className="btn-s" onClick={tentarEquipe}>
              Tentar novamente
            </button>
          </div>
        )}

        <div
          className={`audit-security ${agendaEnterClass(entrada, "agenda-delay-150")}`}
        >
          <label className={`audit-suspect-toggle${soSuspeitas ? " on" : ""}`}>
            <input
              type="checkbox"
              checked={soSuspeitas}
              onChange={(e) => filtro(setSoSuspeitas)(e.target.checked)}
            />
            <PrototypeIcon name="info" size="s" />
            Mostrar apenas ações suspeitas
          </label>
          <select
            className="inp audit-order"
            aria-label="Ordenação"
            value={ordem}
            onChange={(e) => filtro(setOrdem)(e.target.value)}
          >
            <option value="desc">Mais recentes primeiro</option>
            <option value="asc">Mais antigas primeiro</option>
          </select>
        </div>

        <div
          className={`audit-count-row ${agendaEnterClass(entrada, "agenda-delay-200")}`}
        >
          <div className="audit-count" aria-live="polite">
            {carregando
              ? "Carregando registros…"
              : erro
                ? "Histórico indisponível"
                : `${filtrados.length} registros encontrados`}
          </div>
          <div className="audit-actions">
            {canExportPdf && (
              <button
                type="button"
                className="btn-p"
                disabled={!podeExportar || exportando}
                onClick={() => setRelatorioAberto(true)}
              >
                <PrototypeIcon name="file" size="s" />
                {exportando ? "Gerando PDF…" : "Exportar / PDF"}
              </button>
            )}
            <button type="button" className="btn-s" onClick={limparFiltros}>
              Limpar filtros
            </button>
          </div>
        </div>

        <div
          className={`audit-list ${agendaEnterClass(entrada, "agenda-delay-250")}`}
        >
          {!carregando && !erro && itensDaPagina.length > 0 && (
            <div className="audit-list-heading" aria-hidden="true">
              <span>Data e hora</span>
              <span>Responsável</span>
              <span>Ação realizada</span>
              <span />
            </div>
          )}
          {carregando ? (
            <div
              className="audit-state"
              role="status"
              aria-label="Carregando histórico"
            >
              <ConfigCardStackSkeleton count={4} className="h-20" />
            </div>
          ) : erro ? (
            <div className="audit-state" role="alert">
              Não foi possível carregar o histórico de auditoria. Tente
              novamente.
              <br />
              <button type="button" className="btn-s" onClick={tentarAuditoria}>
                Tentar novamente
              </button>
            </div>
          ) : itensDaPagina.length === 0 ? (
            <div className="empty">
              <PrototypeIcon name="hist" size="l" />
              <h3>
                {registros.length === 0
                  ? "Nenhum registro de auditoria"
                  : "Nenhum registro encontrado"}
              </h3>
              <p>
                {registros.length === 0
                  ? "As ações realizadas na clínica aparecerão aqui."
                  : "Tente outro período ou ajuste os filtros."}
              </p>
            </div>
          ) : (
            itensDaPagina.map((r) => {
              const rotulo = rotuloAcao(r.acao);
              const suspeito = ehSuspeito(r);
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`audit-row${suspeito ? " suspect" : ""}`}
                  aria-label={`Ver detalhes: ${rotulo} de ${r.nomeUsuario || "usuário não informado"}`}
                  onClick={() => setSelecionado(r)}
                >
                  <time className="audit-time" dateTime={r.criadoEm}>
                    <span className="audit-time-date">
                      {formatarInstante(r.criadoEm, fuso, {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })}
                    </span>
                    <span className="audit-time-hour">
                      {formatarInstante(r.criadoEm, fuso, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </time>
                  <span className="audit-meta">
                    <span className="dot">
                      <PrototypeIcon name={iconeDaAcao(rotulo)} size="s" />
                    </span>
                    <span>
                      <b>{r.nomeUsuario || "Nome não registrado"}</b>
                      <small>
                        {r.perfilAcessoNome ||
                          r.papel ||
                          "Perfil não registrado"}
                      </small>
                    </span>
                  </span>
                  <span className="audit-event">
                    <b>{rotulo}</b>
                    <small>
                      {`${r.descricao || r.permissaoDescricao || formatarEntidade(r.entidade)} · ${formatarEntidade(r.entidade || r.permissaoModulo)}`}
                    </small>
                    {suspeito && (
                      <span className="audit-flag">
                        <PrototypeIcon name="info" size="s" />
                        Ação suspeita
                      </span>
                    )}
                  </span>
                  <span className="audit-arrow">
                    <PrototypeIcon name="cr" size="s" />
                  </span>
                </button>
              );
            })
          )}
        </div>

        {!carregando && !erro && filtrados.length > 0 && (
          <div
            className={`audit-pager ${agendaEnterClass(entrada, "agenda-delay-250")}`}
          >
            <span className="audit-pager-text">{`Página ${paginaAtual} de ${totalPaginas}`}</span>
            <button
              type="button"
              className="btn-s"
              disabled={paginaAtual <= 1}
              onClick={() => setPagina(paginaAtual - 1)}
            >
              <PrototypeIcon name="cl" size="s" />
              Anterior
            </button>
            <button
              type="button"
              className="btn-s"
              disabled={paginaAtual >= totalPaginas}
              onClick={() => setPagina(paginaAtual + 1)}
            >
              Próxima
              <PrototypeIcon name="cr" size="s" />
            </button>
          </div>
        )}

        <p className="hint audit-note">
          As sinalizações de ações suspeitas devem ser conferidas e não
          confirmam uma irregularidade.
        </p>
      </div>

      {relatorioAberto && canExportPdf && (
        <AuditoriaDetailsModal
          relatorio={relatorio}
          onClose={() => setRelatorioAberto(false)}
        />
      )}
      <AuditoriaDetailsModal
        registro={selecionado}
        onClose={() => setSelecionado(null)}
      />
    </section>
  );
}
