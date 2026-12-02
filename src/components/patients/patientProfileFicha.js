import { instanteMs } from "../../utils/datasClinica.js";
import { calculateAgeFromISODate, formatRgForDisplay, maskCPF } from "../utils/formatters";

const msDe = (iso) => {
  const ms = instanteMs(iso);
  return Number.isNaN(ms) ? 0 : ms;
};

const ROTULO_SEXO = {
  f: "Feminino",
  feminino: "Feminino",
  m: "Masculino",
  masculino: "Masculino",
};

function rotuloSexo(bruto) {
  const chave = String(bruto ?? "")
    .trim()
    .toLowerCase();
  if (
    chave === "n" ||
    chave === "prefiro não dizer" ||
    chave === "prefiro nao dizer"
  )
    return "Prefiro não dizer";
  return ROTULO_SEXO[chave] ?? "";
}

function dataParaBr(texto) {
  const limpo = String(texto ?? "").trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpo);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  return /^\d{2}\/\d{2}\/\d{4}$/.test(limpo) ? limpo : "";
}

function juntar(partes, separador) {
  return partes
    .filter((parte) => parte != null && parte !== "")
    .join(separador);
}

/** Linha do endereço para a ficha: "rua, nº - compl — bairro, cidade/UF — CEP x". */
function montarEndereco(p, cidadeUf) {
  let via = juntar([p.enderecoRua, p.enderecoNumero], ", ");
  if (p.enderecoComplemento) via = `${via} - ${p.enderecoComplemento}`;
  const regiao = juntar([p.enderecoBairro, cidadeUf], ", ");
  return juntar([via, regiao, p.cep ? `CEP ${p.cep}` : ""], " — ");
}

function responsavelLegal(p, hojeIso) {
  const idade =
    p.idade != null
      ? Number(p.idade)
      : Number(calculateAgeFromISODate(p.dataNascimento, hojeIso) || NaN);
  if (!(idade < 18)) return undefined;
  return (
    String(p.nomeMae || "").trim() ||
    String(p.nomePai || "").trim() ||
    undefined
  );
}

/** Dados do paciente no formato que o PDF da ficha espera. */
export function contextoPacienteFicha(p, hojeIso) {
  const calculada = calculateAgeFromISODate(p.dataNascimento, hojeIso);
  let idadeDisplay = "";
  if (p.idade != null) idadeDisplay = `${p.idade} anos`;
  else if (calculada !== "" && calculada != null)
    idadeDisplay = `${calculada} anos`;
  const cidadeUf = juntar([p.enderecoCidade, p.enderecoEstado], "/");
  return {
    nome: p.nome,
    origemIndicacaoDisplay: p.indicacao,
    responsavelLegalDisplay: responsavelLegal(p, hojeIso),
    cpfDisplay: p.cpf ? maskCPF(String(p.cpf).replace(/\D/g, "")) : "",
    rgDisplay: p.rg ? formatRgForDisplay(String(p.rg)) : "",
    nascimentoDisplay: dataParaBr(p.dataNascimento),
    idadeDisplay,
    sexoDisplay: rotuloSexo(p.sexo),
    estadoCivilDisplay: p.estadoCivil,
    profissaoDisplay: p.profissaoNome,
    telefoneDisplay: p.telefone,
    emailDisplay: p.email,
    instagramDisplay: p.instagram,
    tiktokDisplay: p.tiktok,
    enderecoDisplay: montarEndereco(p, cidadeUf),
    cidadeUfDisplay: cidadeUf || undefined,
    logradouroDisplay: p.enderecoRua,
    numeroDisplay: p.enderecoNumero,
    bairroDisplay: p.enderecoBairro,
    cidadeDisplay: p.enderecoCidade,
    ufDisplay: p.enderecoEstado,
    cepDisplay: p.cep,
  };
}

const CODIGOS_GESTACAO = ["ant_gestacao", "ant_amamentacao", "ant_menopausa"];
const CODIGOS_CICATRIZ = ["ant_cicatriz_queloide", "ant_queloides"];

const emLista = (valor) => (Array.isArray(valor) ? valor : []);

/** Perfil clínico (já mapeado) + os dois grupos que o PDF mostra à parte. */
export function perfilParaFicha(perfil) {
  const antecedentes = emLista(perfil.antecedentes);
  const dos = (codigos) =>
    antecedentes.filter((a) => codigos.includes(a.codigo));
  return {
    ...perfil,
    gestacaoLactacao: dos(CODIGOS_GESTACAO),
    cicatrizacao: dos(CODIGOS_CICATRIZ),
  };
}

/** Nomes dos antecedentes de etilismo, ou undefined quando o paciente não tem nenhum. */
export function etilismoDosAntecedentes(perfil) {
  const achados = emLista(perfil.antecedentes).filter(
    (a) => a.codigo === "ant_etilismo",
  );
  return achados.length
    ? achados
        .map((a) => a.nome)
        .filter(Boolean)
        .join("; ")
    : undefined;
}

const aparar = (v) => String(v ?? "").trim();

function textoDoRelato(relato) {
  const r = relato.reacoes;
  const reacoes = Array.isArray(r) ? r.map(aparar).join(",") : aparar(r);
  return reacoes || aparar(relato.observacoes);
}

/** Linhas do histórico: mais recente primeiro, com as intercorrências dos relatos do atendimento. */
export function historicoParaFicha({
  procedimentos,
  relatos,
  fuso,
  formatarData,
  ordenarPor,
}) {
  const textosPorProc = new Map();
  for (const relato of emLista(relatos)) {
    const chave = relato.procedimentoFeitoId;
    const texto = textoDoRelato(relato);
    if (chave == null || !texto) continue;
    const id = String(chave);
    textosPorProc.set(id, [...(textosPorProc.get(id) || []), texto]);
  }
  return [...emLista(procedimentos)]
    .sort((a, b) => ordenarPor(b.criadoEm) - ordenarPor(a.criadoEm))
    .map((proc) => {
      const textos = textosPorProc.get(String(proc.id));
      return {
        dataDisplay: proc.criadoEm ? formatarData(proc.criadoEm, fuso) : "",
        nome: proc.procedimentoNome || proc.nome || "Procedimento",
        profissional: proc.profissionalNome,
        regiaoDisplay: "",
        ...(textos ? { intercorrenciaDisplay: textos.join("; ") } : {}),
      };
    });
}

export function documentosParaFicha(docs, fuso, formatarData) {
  return emLista(docs).map((d) => ({
    dataDisplay: d.dataAssinatura ? formatarData(d.dataAssinatura, fuso) : "",
    titulo: d.titulo,
    tipo: "Termo",
    situacao:
      d.statusCodigo === "RECUSADO" || d.recusadoEm ? "Recusado" : "Assinado",
  }));
}

export function planoAtivoParaFicha(planos, contarSessoes, dataCriacao) {
  const ativo = emLista(planos).find((p) => p.statusCodigo === "ativo");
  if (!ativo) return {};
  const { feitas, total } = contarSessoes(ativo.itens);
  return {
    nomeDisplay: "Plano de tratamento",
    dataCriacaoDisplay: dataCriacao(ativo.criadoEm),
    sessoesFeitas: feitas,
    sessoesTotal: total,
    percentualDisplay: `${total ? Math.round((feitas / total) * 100) : 0}%`,
  };
}

export function fotosParaFicha(sessoes, rotulos, formatarDia) {
  return sessoes.map((s) => ({
    rotulo: s.nomeProcedimento,
    dataDisplay: formatarDia(s.dataISO),
    itens: s.fotos.map((f) => {
      const base = rotulos[f.categoria] || f.categoria;
      const tipo = f.tipoFotoCodigo
        ? ` — ${String(f.tipoFotoCodigo).replace(/_/g, " ")}`
        : "";
      return { anguloDisplay: `${base}${tipo}` };
    }),
  }));
}

const CAMPO_DA_PERGUNTA = new Map([
  ["Qual sua queixa estética principal?", "queixaPrincipal"],
  ["Qual resultado você espera alcançar?", "expectativa"],
  ["Qual sua relação com tabaco?", "tabagismo"],
  ["Frequência de exposição solar sem proteção?", "fotoprotetor"],
  ["Pratica atividade física regularmente?", "atividadeFisica"],
  ["Já realizou procedimentos estéticos antes? Quais?", "procedimentosPrevios"],
]);

function textoDaResposta(resposta) {
  const opcao = aparar(resposta.opcaoSelecionada);
  if (opcao) return opcao;
  const livre = aparar(resposta.respostaTexto);
  if (livre) return livre;
  if (resposta.respostaBoolean == null) return undefined;
  return resposta.respostaBoolean ? "Sim" : "Não";
}

/** Campos de estética que a ficha tira das respostas da anamnese (a última resposta de cada pergunta vale). */
export function esteticaDasRespostas(respostas) {
  const campos = {};
  if (!Array.isArray(respostas)) return campos;
  for (const resposta of respostas) {
    const campo = CAMPO_DA_PERGUNTA.get(resposta?.perguntaDescricao);
    if (campo) campos[campo] = textoDaResposta(resposta);
  }
  return campos;
}

/** Estética da anamnese mais recente; qualquer falha de leitura deixa o que já foi lido. */
export async function lerAnamneseEstetica({ listar, detalhar, formatarData }) {
  let lista;
  try {
    lista = await listar();
  } catch {
    return {};
  }
  if (!Array.isArray(lista)) return {};
  const recente = [...lista].sort(
    (a, b) => msDe(b.dataHora) - msDe(a.dataHora),
  )[0];
  if (!recente) return {};
  try {
    const detalhe = await detalhar(recente.id);
    const campos = esteticaDasRespostas(detalhe?.respostas);
    if (detalhe?.dataHora)
      campos.dataAtualizacaoDisplay = formatarData(detalhe.dataHora);
    return campos;
  } catch {
    return {};
  }
}

/** Pedido do PDF de um termo já assinado, a partir da assinatura vinculada ao procedimento. */
export function pedidoTermoPdf({
  assinatura,
  titulo,
  imgProfissional,
  imgPaciente,
  pacienteNome,
  profissionalNome,
  dataHora,
}) {
  const recusado = assinatura.statusCodigo === "RECUSADO";
  return {
    titulo,
    conteudo: assinatura.conteudoSnapshot ?? assinatura.termo?.conteudo ?? "",
    assinaturaPaciente: recusado ? undefined : imgPaciente,
    assinaturaProfissional: imgProfissional,
    metadados: {
      pacienteNome,
      profissionalNome,
      dataHora,
      ipAddress: assinatura.ipAddress,
    },
    fileName: `termo_${String(pacienteNome ?? "").replace(/\s+/g, "_")}_${Date.now()}.pdf`,
  };
}
