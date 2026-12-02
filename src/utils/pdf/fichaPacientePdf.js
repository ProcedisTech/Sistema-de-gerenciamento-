import {
  A4_ALTURA,
  A4_LARGURA,
  LARGURA_CONTEUDO,
  MARGEM_RODAPE,
  MARGEM_TOPO,
  MARGEM_X,
  PALETA_PDF,
  desenharMarcaClinica,
  rotuloDaPagina,
  sanitizarTextoPdf,
  splitSeguro,
  tracoSeVazio,
} from "./pdfLeiaute";

const RODAPE_SIGILO =
  "Documento sigiloso. O titular pode pedir cópia, correção ou portabilidade, conforme a lei de proteção de dados.";

const X_DIR = A4_LARGURA - MARGEM_X;
const LIMITE_Y = A4_ALTURA - MARGEM_RODAPE;
const ALTURA_LINHA = 4.3;

function escreverLinha(doc, texto, x, y, opcoes) {
  const limpo = sanitizarTextoPdf(texto);
  if (opcoes) {
    doc.text(limpo, x, y, opcoes);
  } else {
    doc.text(limpo, x, y);
  }
}

function estilo(
  doc,
  {
    familia = "helvetica",
    peso = "normal",
    tamanho = 9.5,
    cor = PALETA_PDF.inkPrimary,
  },
) {
  doc.setFont?.(familia, peso);
  doc.setFontSize?.(tamanho);
  doc.setTextColor?.(cor[0], cor[1], cor[2]);
}

function linhaHorizontal(
  doc,
  y,
  {
    x1 = MARGEM_X,
    x2 = X_DIR,
    cor = PALETA_PDF.ruleLight,
    largura = 0.2,
  } = {},
) {
  doc.setDrawColor?.(cor[0], cor[1], cor[2]);
  doc.setLineWidth?.(largura);
  doc.line?.(x1, y, x2, y);
}

function nomeDeItem(item) {
  if (item == null) return "";
  if (typeof item === "string") return item.trim();
  return String(item.nome || item.descricao || item.texto || "").trim();
}

function listaOuTraco(valor) {
  const itens = Array.isArray(valor)
    ? valor.map(nomeDeItem).filter(Boolean)
    : [];
  if (typeof valor === "string" && valor.trim()) return valor.trim();
  return itens.length ? itens.join(", ") : "—";
}

function campo(rotulo, valor) {
  return { rotulo, valor: tracoSeVazio(valor) };
}

function textoDeCampo(valor) {
  if (valor != null && typeof valor === "object") {
    if (valor.nomeDisplay) {
      return tracoSeVazio(
        valor.dataCriacaoDisplay
          ? `${valor.nomeDisplay} (${valor.dataCriacaoDisplay})`
          : valor.nomeDisplay,
      );
    }
    return tracoSeVazio(valor.observacao || valor.nome);
  }
  return tracoSeVazio(valor);
}

function ehAlertaPreenchido(valor) {
  const texto = String(valor ?? "").trim();
  if (!texto || texto === "—" || texto === "-") return false;
  return !/^(?:nenhum[a]?|não informado|sem alergias?)$/i.test(texto);
}

function normalizarComparacao(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Remove redundância `Rótulo — CODIGO` quando o código apenas repete o rótulo e agrupa contagens. */
export function resumirRegistrosFotograficos(itens) {
  const lista = Array.isArray(itens) ? itens : [];
  if (!lista.length) return "—";

  const contagens = new Map();
  for (const item of lista) {
    const bruto = String(item?.anguloDisplay || "").trim();
    if (!bruto) continue;

    let rotulo = bruto;
    const partes = bruto.split(" — ");
    if (partes.length >= 2) {
      const prefixo = partes[0].trim();
      const sufixo = partes.slice(1).join(" — ").trim();
      const normPref = normalizarComparacao(prefixo);
      const normSuf = normalizarComparacao(sufixo);
      const redundante =
        !normSuf ||
        normPref === normSuf ||
        normPref.includes(normSuf) ||
        normSuf.includes(normPref);
      rotulo = redundante ? prefixo : `${prefixo} (${sufixo})`;
    }

    contagens.set(rotulo, (contagens.get(rotulo) || 0) + 1);
  }

  if (!contagens.size) return "—";
  return Array.from(contagens.entries())
    .map(([nome, qtd]) => (qtd > 1 ? `${nome} (${qtd})` : nome))
    .join(" · ");
}

function subtituloDaClinica(clinica = {}) {
  const cidUf = [clinica.cidade, clinica.uf || clinica.estado]
    .map((p) => String(p || "").trim())
    .filter(Boolean)
    .join("/");
  const local = cidUf || String(clinica.endereco || "").trim();
  const telefone = String(clinica.telefone || "").trim();
  return [local, telefone].filter(Boolean).join(" · ");
}

function corSituacaoDocumento(situacao) {
  const s = normalizarComparacao(situacao);
  if (s.includes("recusad")) return { peso: "bold", cor: PALETA_PDF.danger };
  if (s.includes("pendent")) return { peso: "bold", cor: PALETA_PDF.alertAccent };
  if (s.includes("assinad") || s.includes("concluid")) {
    return { peso: "bold", cor: PALETA_PDF.brandText };
  }
  return { peso: "normal", cor: PALETA_PDF.inkBody };
}

export function desenharFicha(doc, pedido) {
  const pac = pedido.paciente || {};
  const perfil = pedido.perfilClinico || {};
  const stats = pedido.estatisticas || {};
  const anamnese = pedido.anamneseEstetica || {};
  const historico = Array.isArray(pedido.historico)
    ? pedido.historico
    : pedido.historico?.procedimentos || [];
  const planoAtivoObj =
    pedido.planoAtivo || pedido.historico?.planoAtivo || stats.planoAtivo || null;
  const documentos = Array.isArray(pedido.documentos) ? pedido.documentos : [];
  const fotos = Array.isArray(pedido.fotos) ? pedido.fotos : [];

  let y = MARGEM_TOPO;
  let totalPaginas = 1;

  const garantirEspaco = (alturaNecessaria, aoQuebrarPagina) => {
    if (y + alturaNecessaria <= LIMITE_Y) return false;
    doc.addPage("a4", "portrait");
    totalPaginas += 1;
    y = MARGEM_TOPO;
    estilo(doc, { peso: "italic", tamanho: 8, cor: PALETA_PDF.inkMuted });
    escreverLinha(
      doc,
      `Ficha do paciente — ${tracoSeVazio(pac.nomeCompleto || pac.nome)} (continuação)`,
      MARGEM_X,
      y,
    );
    y += 2.8;
    linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleLight, largura: 0.25 });
    y += 6;
    if (typeof aoQuebrarPagina === "function") {
      aoQuebrarPagina();
    }
    return true;
  };

  const escreverQuebrado = (
    texto,
    largura = LARGURA_CONTEUDO,
    x = MARGEM_X,
    altura = ALTURA_LINHA,
    estiloTexto = { peso: "normal", tamanho: 9, cor: PALETA_PDF.inkBody },
  ) => {
    estilo(doc, estiloTexto);
    const linhas = splitSeguro(doc, texto, largura);
    linhas.forEach((linha) => {
      garantirEspaco(altura);
      estilo(doc, estiloTexto);
      escreverLinha(doc, linha, x, y);
      y += altura;
    });
  };

  const desenharPares = (entradas, { destacarAlertas = false } = {}) => {
    const colW = 85;
    const xEsq = MARGEM_X;
    const xDir = MARGEM_X + colW + 8;

    for (let indice = 0; indice < entradas.length; indice += 2) {
      const esquerda = entradas[indice];
      const direita = entradas[indice + 1];

      estilo(doc, { peso: "normal", tamanho: 9.2, cor: PALETA_PDF.inkPrimary });
      const alertaEsq = destacarAlertas && ehAlertaPreenchido(esquerda.valor);
      const alertaDir = Boolean(
        direita && destacarAlertas && ehAlertaPreenchido(direita.valor),
      );
      const largEsq = alertaEsq ? colW - 4 : colW;
      const largDir = alertaDir ? colW - 4 : colW;

      const linhasEsq = splitSeguro(doc, esquerda.valor, largEsq);
      const linhasDir = direita ? splitSeguro(doc, direita.valor, largDir) : [];
      const maxLinhas = Math.max(linhasEsq.length, linhasDir.length, 1);
      const alturaDados = 3.8 + maxLinhas * ALTURA_LINHA;

      garantirEspaco(alturaDados + 3.5);

      const topoLinhaY = y - 3.0;
      const alturaBloco = alturaDados + 0.8;

      if (alertaEsq) {
        doc.setFillColor?.(...PALETA_PDF.alertBg);
        doc.rect?.(xEsq - 1, topoLinhaY, colW + 1, alturaBloco, "F");
        doc.setFillColor?.(...PALETA_PDF.alertAccent);
        doc.rect?.(xEsq - 1, topoLinhaY, 1.2, alturaBloco, "F");
      }
      if (alertaDir) {
        doc.setFillColor?.(...PALETA_PDF.alertBg);
        doc.rect?.(xDir - 1, topoLinhaY, colW + 1, alturaBloco, "F");
        doc.setFillColor?.(...PALETA_PDF.alertAccent);
        doc.rect?.(xDir - 1, topoLinhaY, 1.2, alturaBloco, "F");
      }

      const xTextoEsq = alertaEsq ? xEsq + 2.5 : xEsq;
      const xTextoDir = alertaDir ? xDir + 2.5 : xDir;

      estilo(doc, {
        peso: "bold",
        tamanho: 6.8,
        cor: alertaEsq ? PALETA_PDF.alertAccent : PALETA_PDF.inkMuted,
      });
      escreverLinha(doc, esquerda.rotulo, xTextoEsq, y);
      if (direita) {
        estilo(doc, {
          peso: "bold",
          tamanho: 6.8,
          cor: alertaDir ? PALETA_PDF.alertAccent : PALETA_PDF.inkMuted,
        });
        escreverLinha(doc, direita.rotulo, xTextoDir, y);
      }
      y += 3.8;

      for (let i = 0; i < maxLinhas; i += 1) {
        if (linhasEsq[i] != null) {
          const vazio = linhasEsq[i] === "—";
          estilo(doc, {
            peso: alertaEsq ? "bold" : "normal",
            tamanho: 9.2,
            cor: vazio ? PALETA_PDF.inkSubtle : PALETA_PDF.inkPrimary,
          });
          escreverLinha(doc, linhasEsq[i], xTextoEsq, y);
        }
        if (direita && linhasDir[i] != null) {
          const vazio = linhasDir[i] === "—";
          estilo(doc, {
            peso: alertaDir ? "bold" : "normal",
            tamanho: 9.2,
            cor: vazio ? PALETA_PDF.inkSubtle : PALETA_PDF.inkPrimary,
          });
          escreverLinha(doc, linhasDir[i], xTextoDir, y);
        }
        y += ALTURA_LINHA;
      }

      linhaHorizontal(doc, y - 0.6, { cor: PALETA_PDF.ruleLight, largura: 0.2 });
      y += 3.2;
    }
  };

  const desenharCabecalhoSecao = (
    numero,
    titulo,
    subtitulo = "",
    minEspacoConteudo = 14,
  ) => {
    garantirEspaco(11 + minEspacoConteudo);
    y += 1.5;
    estilo(doc, { peso: "bold", tamanho: 8.5, cor: PALETA_PDF.inkMuted });
    escreverLinha(doc, numero, MARGEM_X, y);
    estilo(doc, { peso: "bold", tamanho: 10, cor: PALETA_PDF.inkPrimary });
    escreverLinha(doc, titulo, MARGEM_X + 8, y);
    if (subtitulo) {
      estilo(doc, { peso: "normal", tamanho: 7.8, cor: PALETA_PDF.inkMuted });
      escreverLinha(doc, subtitulo, X_DIR, y, { align: "right" });
    }
    y += 2.6;
    linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleDark, largura: 0.45 });
    y += 5.2;
  };

  const desenharTabelaGenerica = ({ colunas, linhas, textoVazio, renderCelula }) => {
    const desenharCabecalhoTabela = () => {
      doc.setFillColor?.(...PALETA_PDF.surfaceHeader);
      doc.rect?.(MARGEM_X, y - 4, LARGURA_CONTEUDO, 6.2, "F");
      estilo(doc, { peso: "bold", tamanho: 6.8, cor: [71, 85, 105] });
      colunas.forEach((col) => {
        escreverLinha(doc, col.titulo, col.x, y);
      });
      y += 2.2;
      linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleMid, largura: 0.25 });
      y += 4.2;
    };

    garantirEspaco(12);
    desenharCabecalhoTabela();

    if (!linhas.length) {
      estilo(doc, { peso: "normal", tamanho: 8.8, cor: PALETA_PDF.inkMuted });
      escreverLinha(doc, textoVazio, MARGEM_X, y);
      y += 5.5;
      return;
    }

    linhas.forEach((item, idx) => {
      const celulas = renderCelula(item);
      estilo(doc, { peso: "normal", tamanho: 8.3, cor: PALETA_PDF.inkBody });
      const quebradas = colunas.map((col, colIdx) => {
        const cel = celulas[colIdx];
        const texto = typeof cel === "object" && cel !== null ? cel.texto : cel;
        return splitSeguro(doc, tracoSeVazio(texto), col.largura);
      });
      const maxLinhas = Math.max(...quebradas.map((q) => q.length), 1);
      const alturaLinhaDados = maxLinhas * 4.0 + 2.2;

      garantirEspaco(alturaLinhaDados, desenharCabecalhoTabela);

      if (idx % 2 === 1) {
        doc.setFillColor?.(...PALETA_PDF.surfaceZebra);
        doc.rect?.(MARGEM_X, y - 3.3, LARGURA_CONTEUDO, alturaLinhaDados - 0.6, "F");
      }

      for (let i = 0; i < maxLinhas; i += 1) {
        colunas.forEach((col, colIdx) => {
          const linhaTxt = quebradas[colIdx][i];
          if (linhaTxt == null) return;
          const cel = celulas[colIdx];
          const vazio = linhaTxt === "—";
          const estiloCel =
            typeof cel === "object" && cel !== null && cel.estilo
              ? cel.estilo
              : { peso: "normal", cor: PALETA_PDF.inkBody };
          estilo(doc, {
            peso: vazio ? "normal" : estiloCel.peso || "normal",
            tamanho: 8.3,
            cor: vazio ? PALETA_PDF.inkSubtle : estiloCel.cor || PALETA_PDF.inkBody,
          });
          escreverLinha(doc, linhaTxt, col.x, y);
        });
        y += 4.0;
      }

      linhaHorizontal(doc, y - 1.2, { cor: PALETA_PDF.ruleLight, largura: 0.15 });
      y += 1.6;
    });
  };

  // Cabeçalho editorial dividido
  desenharMarcaClinica(doc, MARGEM_X, y - 1.5);
  const subtituloClin = subtituloDaClinica(pedido.clinica);

  estilo(doc, { peso: "bold", tamanho: 11.5, cor: PALETA_PDF.inkPrimary });
  escreverLinha(doc, tracoSeVazio(pedido.clinica?.nome), MARGEM_X + 10, y + 1.5);
  estilo(doc, { peso: "bold", tamanho: 11.5, cor: PALETA_PDF.inkPrimary });
  escreverLinha(doc, "FICHA DO PACIENTE", X_DIR, y + 1.5, { align: "right" });

  y += 5.5;
  if (subtituloClin) {
    estilo(doc, { peso: "normal", tamanho: 7.8, cor: PALETA_PDF.inkMuted });
    escreverLinha(doc, subtituloClin, MARGEM_X + 10, y);
  }
  const subtituloProntuario = [
    `Nº ${tracoSeVazio(pedido.numeroProntuario)} · emitida em ${tracoSeVazio(pedido.emitidaEm)}`,
    pedido.statusLabel ? String(pedido.statusLabel).trim() : "",
  ]
    .filter(Boolean)
    .join(" · ");
  estilo(doc, { peso: "normal", tamanho: 7.8, cor: PALETA_PDF.inkMuted });
  escreverLinha(doc, subtituloProntuario, X_DIR, y, { align: "right" });

  y += 4.2;
  linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleDark, largura: 0.6 });
  y += 6.5;

  // Identificação
  const cidadeUfBruta =
    pac.cidadeUfDisplay ||
    [pac.cidadeDisplay || pac.cidade, pac.ufDisplay || pac.uf]
      .map((parte) => String(parte || "").trim())
      .filter(Boolean)
      .join("/");
  const cepVal = String(pac.cepDisplay || pac.cep || "").trim();
  const cidadeCepFallback = [pac.cidadeDisplay || pac.cidade, cepVal]
    .map((parte) => String(parte || "").trim())
    .filter(Boolean)
    .join(" · ");
  const cidadeCepDisplay = cidadeUfBruta
    ? cepVal && !cidadeUfBruta.includes(cepVal)
      ? `${cidadeUfBruta} · ${cepVal}`
      : cidadeUfBruta
    : cidadeCepFallback;

  const nascimentoCombinado = [
    pac.nascimentoDisplay || pac.nascimento || pac.dataNascimento,
    pac.idadeDisplay,
  ]
    .filter(Boolean)
    .join(" · ");

  const camposIdentificacao = [
    campo("NOME COMPLETO", pac.nomeCompleto || pac.nome),
    campo("NOME SOCIAL", pac.nomeSocial),
    campo("SEXO", pac.sexoDisplay || pac.sexo),
    campo("NASCIMENTO", nascimentoCombinado),
    campo("CPF", pac.cpfDisplay || pac.cpf),
    ...(pac.rgDisplay || pac.rg ? [campo("RG", pac.rgDisplay || pac.rg)] : []),
    campo("TELEFONE", pac.telefoneDisplay || pac.telefone),
    campo("E-MAIL", pac.emailDisplay || pac.email),
    campo("ENDEREÇO", pac.enderecoDisplay || pac.endereco),
    campo("CIDADE / CEP", cidadeCepDisplay),
    campo("PROFISSÃO", pac.profissaoDisplay || pac.profissao),
    campo("EMERGÊNCIA", pac.responsavelLegalDisplay || pac.emergencia),
    campo("PACIENTE DESDE", pac.pacienteDesde),
    campo("INDICAÇÃO", pac.origemIndicacaoDisplay || pac.indicacao),
  ];
  desenharPares(camposIdentificacao);

  // Faixa rápida de resumo clínico (quando houver visibilidade clínica/documental)
  if (pedido.canSeeProntuario || pedido.canSeeDocumentos || pedido.canSeeGaleria) {
    garantirEspaco(16);
    const faixaY = y;
    const faixaH = 12;
    const colResumoW = LARGURA_CONTEUDO / 4;
    doc.setFillColor?.(...PALETA_PDF.surfaceHeader);
    doc.setDrawColor?.(...PALETA_PDF.ruleLight);
    doc.setLineWidth?.(0.25);
    doc.rect?.(MARGEM_X, faixaY, LARGURA_CONTEUDO, faixaH, "FD");

    const itensResumo = [
      {
        rotulo: "ATENDIMENTOS",
        valor: pedido.canSeeProntuario
          ? String(historico.length || stats.totalAtendimentos || 0)
          : "—",
      },
      {
        rotulo: "DOCUMENTOS",
        valor:
          pedido.canSeeDocumentos || documentos.length
            ? String(documentos.length)
            : "—",
      },
      {
        rotulo: "REGISTROS FOTOGRÁFICOS",
        valor:
          pedido.canSeeGaleria || fotos.length ? String(fotos.length) : "—",
      },
      {
        rotulo: "ÚLTIMO ATENDIMENTO",
        valor: tracoSeVazio(stats.ultimaVisitaDisplay || historico[0]?.dataDisplay),
      },
    ];

    itensResumo.forEach((item, idx) => {
      const cx = MARGEM_X + idx * colResumoW;
      if (idx > 0) {
        doc.setDrawColor?.(...PALETA_PDF.ruleLight);
        doc.setLineWidth?.(0.2);
        doc.line?.(cx, faixaY + 2, cx, faixaY + faixaH - 2);
      }
      estilo(doc, { peso: "bold", tamanho: 6.3, cor: PALETA_PDF.inkMuted });
      escreverLinha(doc, item.rotulo, cx + 3, faixaY + 4.3);
      estilo(doc, {
        peso: "bold",
        tamanho: 9.2,
        cor: item.valor === "—" ? PALETA_PDF.inkSubtle : PALETA_PDF.inkPrimary,
      });
      escreverLinha(doc, item.valor, cx + 3, faixaY + 9.4);
    });
    y = faixaY + faixaH + 5;
  }

  if (pedido.canSeeProntuario) {
    desenharCabecalhoSecao(
      "01",
      "ALERTAS CLÍNICOS",
      "verificar antes de qualquer procedimento",
      18,
    );
    const alergiasGerais =
      Array.isArray(perfil.alergias) && perfil.alergias.length
        ? perfil.alergias
        : perfil.alergiasAlimentares;
    desenharPares(
      [
        campo("ALERGIAS ALIMENTARES", listaOuTraco(alergiasGerais)),
        campo(
          "ALERGIAS MEDICAMENTOSAS",
          listaOuTraco(
            perfil.alergiasMedicamentosas || perfil.alergiasPrincipioAtivo,
          ),
        ),
        campo("MEDICAMENTOS EM USO", listaOuTraco(perfil.medicamentosEmUso)),
        campo(
          "ANTECEDENTES",
          listaOuTraco(perfil.antecedentes || perfil.condicoesSaude),
        ),
        campo("GESTAÇÃO / LACTAÇÃO", listaOuTraco(perfil.gestacaoLactacao)),
        ...(Array.isArray(perfil.cicatrizacao) && perfil.cicatrizacao.length
          ? [campo("CICATRIZAÇÃO", listaOuTraco(perfil.cicatrizacao))]
          : []),
      ],
      { destacarAlertas: true },
    );

    const camposEstetica = [
      ["QUEIXA PRINCIPAL", anamnese.queixaPrincipal],
      ["EXPECTATIVA", anamnese.expectativa],
      ["TABAGISMO", anamnese.tabagismo],
      ["ETILISMO", anamnese.etilismo],
      ["FOTOPROTETOR", anamnese.fotoprotetor],
      ["ATIVIDADE FÍSICA", anamnese.atividadeFisica],
      ["PROCEDIMENTOS PRÉVIOS", anamnese.procedimentosPrevios],
    ].filter(([, val]) => val != null && String(val).trim() !== "");

    if (camposEstetica.length) {
      garantirEspaco(18);
      estilo(doc, { peso: "bold", tamanho: 8.5, cor: PALETA_PDF.inkBody });
      escreverLinha(doc, "ANAMNESE ESTÉTICA", MARGEM_X, y);
      y += 2.2;
      linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleMid, largura: 0.25 });
      y += 4.8;
      desenharPares(camposEstetica.map(([rotulo, val]) => campo(rotulo, val)));
    }

    desenharCabecalhoSecao(
      "02",
      "HISTÓRICO DE ATENDIMENTOS",
      historico.length
        ? `${historico.length} ${historico.length === 1 ? "atendimento" : "atendimentos"}`
        : "",
      16,
    );

    desenharTabelaGenerica({
      colunas: [
        { titulo: "DATA", x: MARGEM_X, largura: 22 },
        { titulo: "PROCEDIMENTO", x: MARGEM_X + 23, largura: 50 },
        { titulo: "REGIÃO E TÉCNICA", x: MARGEM_X + 74, largura: 31 },
        { titulo: "PROFISSIONAL", x: MARGEM_X + 106, largura: 43 },
        { titulo: "INTERCORRÊNCIA", x: MARGEM_X + 150, largura: 28 },
      ],
      linhas: historico,
      textoVazio: "Nenhum procedimento registrado",
      renderCelula: (linha) => [
        linha.dataDisplay || linha.data,
        linha.procedimento || linha.nome,
        linha.regiaoDisplay || linha.regiao || linha.tecnica,
        linha.profissional,
        linha.intercorrenciaDisplay || linha.intercorrencia,
      ],
    });
  }

  // Faixa de Plano Ativo em 3 colunas numa única linha
  garantirEspaco(18);
  y += 2;
  linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleMid, largura: 0.25 });
  y += 4.5;

  const sessoesCalculadas =
    planoAtivoObj &&
    typeof planoAtivoObj === "object" &&
    planoAtivoObj.sessoesTotal != null
      ? `${planoAtivoObj.sessoesFeitas ?? 0} de ${planoAtivoObj.sessoesTotal}${
          planoAtivoObj.percentualDisplay
            ? ` (${planoAtivoObj.percentualDisplay})`
            : ""
        }`
      : "";

  const colunasPlano = [
    campo("PLANO ATIVO", textoDeCampo(planoAtivoObj)),
    campo("SESSÕES", textoDeCampo(stats.sessoes || sessoesCalculadas)),
    campo(
      "MANUTENÇÃO",
      textoDeCampo(stats.manutencao || stats.proximoRetornoDisplay),
    ),
  ];
  const colPlanoW = 56;
  const gapPlano = 5;
  const maxLinhasPlano = colunasPlano.reduce((maior, item) => {
    const linhasItem = splitSeguro(doc, item.valor, colPlanoW);
    return Math.max(maior, linhasItem.length);
  }, 1);

  colunasPlano.forEach((item, idx) => {
    const cx = MARGEM_X + idx * (colPlanoW + gapPlano);
    estilo(doc, { peso: "bold", tamanho: 6.8, cor: PALETA_PDF.inkMuted });
    escreverLinha(doc, item.rotulo, cx, y);
    const quebradas = splitSeguro(doc, item.valor, colPlanoW);
    quebradas.forEach((linhaTxt, linhaIdx) => {
      const vazio = linhaTxt === "—";
      estilo(doc, {
        peso: "normal",
        tamanho: 9.2,
        cor: vazio ? PALETA_PDF.inkSubtle : PALETA_PDF.inkPrimary,
      });
      escreverLinha(doc, linhaTxt, cx, y + 3.8 + linhaIdx * ALTURA_LINHA);
    });
  });

  y += 3.8 + maxLinhasPlano * ALTURA_LINHA + 1.5;
  linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleMid, largura: 0.25 });
  y += 6;

  if (pedido.canSeeDocumentos || documentos.length > 0) {
    desenharCabecalhoSecao(
      "03",
      "DOCUMENTOS ASSINADOS",
      documentos.length
        ? `${documentos.length} ${documentos.length === 1 ? "documento" : "documentos"}`
        : "",
      16,
    );
    desenharTabelaGenerica({
      colunas: [
        { titulo: "DATA", x: MARGEM_X, largura: 24 },
        { titulo: "DOCUMENTO", x: MARGEM_X + 26, largura: 108 },
        { titulo: "SITUAÇÃO", x: MARGEM_X + 136, largura: 42 },
      ],
      linhas: documentos,
      textoVazio: "Nenhum documento assinado registrado",
      renderCelula: (d) => {
        const sit = d.situacao || d.tipo;
        return [
          d.dataDisplay || d.data,
          d.titulo,
          { texto: sit, estilo: corSituacaoDocumento(sit) },
        ];
      },
    });
  }

  if (pedido.canSeeGaleria || fotos.length > 0) {
    desenharCabecalhoSecao(
      "04",
      "REGISTROS FOTOGRÁFICOS",
      fotos.length
        ? `${fotos.length} ${fotos.length === 1 ? "sessão" : "sessões"}`
        : "",
      16,
    );
    desenharTabelaGenerica({
      colunas: [
        { titulo: "DATA", x: MARGEM_X, largura: 24 },
        { titulo: "PROCEDIMENTO", x: MARGEM_X + 26, largura: 50 },
        { titulo: "REGISTROS", x: MARGEM_X + 78, largura: 100 },
      ],
      linhas: fotos,
      textoVazio: "Nenhum registro fotográfico encontrado",
      renderCelula: (sessao) => [
        sessao.dataDisplay,
        sessao.rotulo,
        resumirRegistrosFotograficos(sessao.itens),
      ],
    });
  }

  // Bloco final de assinaturas + LGPD sempre juntos
  garantirEspaco(34);
  y += 4;
  const colAssW = 78;
  const xAssEsq = MARGEM_X;
  const xAssDir = X_DIR - colAssW;

  linhaHorizontal(doc, y, {
    x1: xAssEsq,
    x2: xAssEsq + colAssW,
    cor: PALETA_PDF.ruleDark,
    largura: 0.45,
  });
  linhaHorizontal(doc, y, {
    x1: xAssDir,
    x2: xAssDir + colAssW,
    cor: PALETA_PDF.ruleDark,
    largura: 0.45,
  });
  y += 4.2;

  const responsavel = pedido.profissional?.nome;
  const registro = pedido.profissional?.registro || pedido.profissional?.crm;
  estilo(doc, { peso: "normal", tamanho: 8, cor: PALETA_PDF.inkMuted });
  escreverLinha(
    doc,
    `Responsável técnico · ${tracoSeVazio(responsavel)} · ${tracoSeVazio(registro)}`,
    xAssEsq,
    y,
  );
  escreverLinha(
    doc,
    `Paciente · ${tracoSeVazio(pac.nome || pac.nomeCompleto)}`,
    xAssDir,
    y,
  );

  y += 6.5;
  linhaHorizontal(doc, y, { cor: PALETA_PDF.ruleLight, largura: 0.25 });
  y += 4.8;

  const yLgpd = y;
  estilo(doc, { peso: "normal", tamanho: 7.5, cor: PALETA_PDF.inkMuted });
  escreverLinha(
    doc,
    `Nº ${tracoSeVazio(pedido.numeroProntuario)}`,
    X_DIR,
    yLgpd,
    { align: "right" },
  );
  escreverQuebrado(RODAPE_SIGILO, 132, MARGEM_X, 3.6, {
    peso: "normal",
    tamanho: 7.5,
    cor: PALETA_PDF.inkMuted,
  });

  // Rodapé corrido em todas as páginas ("Página X de Y" sempre por último)
  const textoRodapeEsq = `${tracoSeVazio(pedido.clinica?.nome)} — Gerado em ${tracoSeVazio(pedido.geradoEm)}`;
  for (let pagina = 1; pagina <= totalPaginas; pagina += 1) {
    doc.setPage?.(pagina);
    linhaHorizontal(doc, A4_ALTURA - 13, {
      cor: PALETA_PDF.ruleLight,
      largura: 0.2,
    });
    estilo(doc, { peso: "italic", tamanho: 7.8, cor: PALETA_PDF.inkMuted });
    escreverLinha(doc, textoRodapeEsq, MARGEM_X, A4_ALTURA - 8);
    estilo(doc, { peso: "normal", tamanho: 7.8, cor: PALETA_PDF.inkMuted });
    escreverLinha(
      doc,
      rotuloDaPagina(pagina, totalPaginas),
      X_DIR,
      A4_ALTURA - 8,
      { align: "right" },
    );
  }
}

export { RODAPE_SIGILO };
