function texto(valor) {
  if (valor == null) return "";
  return String(valor);
}
function rotuloDeOpcao(resp) {
  if (resp.opcaoSelecionada) return texto(resp.opcaoSelecionada);
  const etiquetas = resp.opcoesSelecionadasLabels;
  if (Array.isArray(etiquetas) && etiquetas.length > 0)
    return etiquetas.join(", ");
  return "";
}
export function getPerguntaIdFromResp(resp) {
  if (resp == null || typeof resp !== "object") {
    if (resp == null) throw new TypeError("resposta ausente");
    return null;
  }
  if (resp.perguntaId != null && resp.perguntaId !== "") return resp.perguntaId;
  const aninhado = resp.pergunta;
  if (
    aninhado &&
    typeof aninhado === "object" &&
    aninhado.id != null &&
    aninhado.id !== ""
  ) {
    return aninhado.id;
  }
  return null;
}
function isRespostaCategoria(resp, nomeCategoria) {
  if (resp == null || typeof resp !== "object") return false;
  const alvo = texto(nomeCategoria).trim().toLowerCase();
  if (!alvo) return false;
  const nomes = [
    resp.pergunta?.categoriaNome,
    resp.categoria?.nome,
    typeof resp.pergunta?.categoria === "object"
      ? resp.pergunta.categoria?.nome
      : null,
  ];
  return nomes.some(
    (nome) => typeof nome === "string" && nome.trim().toLowerCase() === alvo,
  );
}
function escolheuOpcoes(resp) {
  const escolhas = resp.opcoesSelecionadas;
  return Array.isArray(escolhas) && escolhas.length > 0;
}
function marcouOpcao(resp) {
  return Boolean(resp.perguntaOpcaoId);
}
function isRespostaPositiva(resp) {
  if (resp == null) throw new TypeError("resposta ausente");
  if (typeof resp !== "object") return false;
  const marcada = resp.respostaBoolean;
  if (marcada === false) return false;
  if (marcada === true) return true;
  if (typeof resp.respostaTexto === "string" && resp.respostaTexto !== "")
    return true;
  if (escolheuOpcoes(resp)) return true;
  if (marcouOpcao(resp)) return true;
  const semSinal = false;
  return semSinal;
}
export function isRespostaPreocupante(resp) {
  if (resp == null) throw new TypeError("resposta ausente");
  if (typeof resp !== "object") return false;
  if (typeof resp.respostaTexto === "string" && resp.respostaTexto !== "")
    return true;
  if (typeof resp.respostaNumero === "number") return true;
  const marcada = resp.respostaBoolean;
  if (marcada === true) return true;
  if (escolheuOpcoes(resp)) return true;
  if (marcouOpcao(resp)) return true;
  const semSinal = false;
  return semSinal;
}
export function isRespostaPrioridadeAlerta(resp) {
  if (resp == null || typeof resp !== "object") return false;
  const candidatos = [
    resp.prioridade,
    resp.priority,
    resp.pergunta?.prioridade,
  ];
  return candidatos.some((valor) => {
    const normalizado = texto(valor).trim().toLowerCase();
    return normalizado === "alerta" || normalizado === "alert";
  });
}
export function renderRespostaValue(resp) {
  if (resp == null) throw new TypeError("resposta ausente");
  if (typeof resp !== "object") return "-";
  const opcao = rotuloDeOpcao(resp);
  if (opcao) return opcao;
  if (resp.respostaBoolean === true) return "Sim";
  if (resp.respostaBoolean === false) return "Não";
  if (
    resp.respostaNumero !== undefined &&
    resp.respostaNumero !== null &&
    resp.respostaNumero !== ""
  ) {
    return texto(resp.respostaNumero);
  }
  if (resp.respostaTexto) return texto(resp.respostaTexto);
  return "-";
}
export function textoPerguntaResposta(resp) {
  const descricao = resp?.pergunta?.descricao;
  if (typeof descricao === "string" && descricao !== "") return descricao;
  return "Pergunta";
}
export { isRespostaCategoria, isRespostaPositiva };
