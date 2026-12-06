// Exportação da auditoria (onda 1): busca no servidor TODAS as páginas que o filtro de agora
// devolve (não só as carregadas na tela) e gera planilha (CSV) ou PDF no navegador.
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatarInstante } from "../../utils/datasClinica";
import { auditReportClinic, formatData, formatarEntidade } from "./AuditoriaUtils";
import {
  AREAS,
  TIPOS,
  areaDoRegistro,
  marcadoSuspeito,
  nomeDaAcao,
  tipoDaAcao,
} from "./auditoriaClassificacao";

const motivoSuspeita = (reg) => reg.motivoSuspeita || reg.motivo;
const TAMANHO_LOTE = 100;
// Trava de segurança: o servidor não exporta ainda (onda 2); acima disso o navegador sofre.
export const LIMITE_EXPORTACAO = 5000;

/**
 * Pede as páginas em sequência até acabar (ou até o limite). `manter` aplica os filtros
 * que só a tela sabe fazer; `parar` corta quando a página já passou do período (lista vem do mais novo).
 */
export async function buscarTodas(
  listar,
  filtrosServidor,
  { manter = () => true, parar = () => false } = {},
) {
  const linhas = [];
  let total = 0;
  for (let pagina = 0; ; pagina += 1) {
    const resp = await listar({
      ...filtrosServidor,
      page: pagina,
      size: TAMANHO_LOTE,
    });
    const conteudo = resp?.content ?? [];
    total = resp?.totalElements ?? total;
    let acabou = conteudo.length < TAMANHO_LOTE;
    for (const reg of conteudo) {
      if (parar(reg)) {
        acabou = true;
        break;
      }
      if (manter(reg)) linhas.push(reg);
    }
    const ultima = resp?.totalPages != null && pagina + 1 >= resp.totalPages;
    if (acabou || ultima || conteudo.length === 0) break;
    if ((pagina + 1) * TAMANHO_LOTE >= LIMITE_EXPORTACAO) {
      return { linhas, total, cortado: true };
    }
  }
  return { linhas, total, cortado: false };
}

const celulaCsv = (v) => {
  const t = String(v ?? "");
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** Planilha em CSV (separador ";" e BOM, para o Excel em português abrir certo). */
export function montarCsv(linhas, fuso) {
  const cab = [
    "Data e hora",
    "Pessoa",
    "Perfil",
    "Ação",
    "Tipo",
    "Área",
    "Descrição",
    "Para conferir",
    "IP",
    "Dispositivo",
    "Código da ação",
    "ID do registro",
  ];
  const corpo = linhas.map((reg) => [
    formatData(reg.criadoEm, fuso),
    reg.nomeUsuario || "Não registrado",
    reg.perfilAcessoNome || reg.papel || "",
    nomeDaAcao(reg.acao),
    TIPOS[tipoDaAcao(reg.acao)].rotulo,
    AREAS[areaDoRegistro(reg)],
    reg.descricao || reg.permissaoDescricao || "",
    marcadoSuspeito(reg) ? motivoSuspeita(reg) || "Sim" : "",
    reg.ipOrigem || "",
    reg.userAgent || "",
    reg.acao || "",
    reg.entidadeId || "",
  ]);
  return (
    "\uFEFF" +
    [cab, ...corpo].map((l) => l.map(celulaCsv).join(";")).join("\r\n")
  );
}

export function baixarCsv(linhas, fuso) {
  const blob = new Blob([montarCsv(linhas, fuso)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "auditoria.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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
    ? `Para conferir\n${motivoSuspeita(reg) || "Conferir registro"}`
    : "Sem sinalização";
  return [
    `${formatData(reg.criadoEm, fuso)}\n\n${reg.nomeUsuario || "Não registrado"}\n${perfil}`,
    `${nomeDaAcao(reg.acao)}\n${AREAS[areaDoRegistro(reg)] || formatarEntidade(reg.entidade)}\n\n${descricaoPdf(reg.descricao || reg.permissaoDescricao)}`,
    `${sinalizacao}\n\nIP: ${reg.ipOrigem || "Não registrado"}\n${reg.userAgent || "Dispositivo não registrado"}`,
  ].map(textoSeguroPdf);
}

export function gerarRelatorioPdf({
  clinica,
  linhas,
  filtros,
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
  const contexto = textoSeguroPdf(filtros || "Sem filtros");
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
      "Itens para conferir são ações fora do comum: pedem conferência e não confirmam uma irregularidade.",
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
  pdf.save("auditoria.pdf");
}

