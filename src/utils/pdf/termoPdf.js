import { fatiar, rotuloDaPagina, tituloDaContinuacao } from "./pdfLeiaute";

function escrever(doc, texto) {
  doc.text(String(texto));
}

export function desenharTermo(doc, pedido) {
  const cabecalho = [
    "CLÍNICA:",
    pedido.linhaClinica,
    "PROFISSIONAL:",
    pedido.linhaProfissional,
    "PACIENTE:",
    pedido.linhaPaciente,
    pedido.tituloMiolo.toUpperCase(),
  ];
  cabecalho.forEach((linha) => escrever(doc, linha));

  const fatias = fatiar(pedido.corpo);
  const continuacao = `Procedi · ${tituloDaContinuacao(pedido.tituloOriginal)} (continuação)`;
  fatias.forEach((fatia, indice) => {
    if (indice > 0) {
      doc.addPage("a4", "portrait");
      escrever(doc, continuacao);
    }
    if (fatia) escrever(doc, fatia);
  });

  [
    pedido.nomePaciente,
    pedido.nomeProfissional,
    pedido.linhaCpfPaciente,
    pedido.linhaRegistroProfissional,
    pedido.carimbo,
    "Procedi · Termo de Consentimento Informado",
  ]
    .filter((linha) => linha)
    .forEach((linha) => escrever(doc, linha));

  const total = fatias.length;
  for (let pagina = 1; pagina <= total; pagina += 1) {
    escrever(doc, rotuloDaPagina(pagina, total));
  }
}
