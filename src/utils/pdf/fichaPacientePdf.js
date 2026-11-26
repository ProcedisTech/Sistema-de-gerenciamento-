import { tracoSeVazio } from "./pdfLeiaute";

const RODAPE_SIGILO =
  "Documento sigiloso. O titular pode pedir cópia, correção ou portabilidade, conforme a lei de proteção de dados.";

function escrever(doc, texto) {
  doc.text(String(texto));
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

function pares(doc, entradas) {
  for (let indice = 0; indice < entradas.length; indice += 2) {
    const esquerda = entradas[indice];
    const direita = entradas[indice + 1];
    escrever(doc, esquerda.rotulo);
    if (direita) escrever(doc, direita.rotulo);
    escrever(doc, esquerda.valor);
    if (direita) escrever(doc, direita.valor);
  }
}

function campo(rotulo, valor) {
  return { rotulo, valor: tracoSeVazio(valor) };
}

function textoDeCampo(valor) {
  if (valor != null && typeof valor === "object") {
    return tracoSeVazio(valor.observacao || valor.nome);
  }
  return tracoSeVazio(valor);
}

export function desenharFicha(doc, pedido) {
  const pac = pedido.paciente || {};
  const perfil = pedido.perfilClinico || {};
  const stats = pedido.estatisticas || {};
  const historico = Array.isArray(pedido.historico)
    ? pedido.historico
    : pedido.historico?.procedimentos || [];

  escrever(doc, tracoSeVazio(pedido.clinica?.nome));
  escrever(doc, "FICHA DO PACIENTE");
  escrever(
    doc,
    `Nº ${tracoSeVazio(pedido.numeroProntuario)} · emitida em ${tracoSeVazio(pedido.emitidaEm)}`,
  );

  const cidadeCep = [pac.cidade, pac.cep]
    .map((parte) => String(parte || "").trim())
    .filter((parte) => parte !== "")
    .join(" / ");
  pares(doc, [
    campo("NOME COMPLETO", pac.nomeCompleto || pac.nome),
    campo("NOME SOCIAL", pac.nomeSocial),
    campo("SEXO", pac.sexo),
    campo("NASCIMENTO", pac.nascimento || pac.dataNascimento),
    campo("CPF", pac.cpf),
    campo("TELEFONE", pac.telefone),
    campo("E-MAIL", pac.email),
    campo("ENDEREÇO", pac.endereco),
    campo("CIDADE / CEP", cidadeCep),
    campo("PROFISSÃO", pac.profissao),
    campo("EMERGÊNCIA", pac.emergencia),
    campo("PACIENTE DESDE", pac.pacienteDesde),
    campo("INDICAÇÃO", pac.indicacao),
  ]);

  if (pedido.canSeeProntuario) {
    escrever(doc, "01");
    escrever(doc, "ALERTAS CLÍNICOS");
    escrever(doc, "verificar antes de qualquer procedimento");
    pares(doc, [
      campo("ALERGIAS ALIMENTARES", listaOuTraco(perfil.alergiasAlimentares)),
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
    ]);
    escrever(doc, "02");
    escrever(doc, "HISTÓRICO DE ATENDIMENTOS");
    [
      "DATA",
      "PROCEDIMENTO",
      "REGIÃO E TÉCNICA",
      "PROFISSIONAL",
      "INTERCORRÊNCIA",
    ].forEach((coluna) => {
      escrever(doc, coluna);
    });
    if (!historico.length) {
      escrever(doc, "Nenhum procedimento registrado");
    } else {
      historico.forEach((linha) => {
        escrever(doc, tracoSeVazio(linha.data));
        escrever(doc, tracoSeVazio(linha.procedimento || linha.nome));
        escrever(doc, tracoSeVazio(linha.regiao || linha.tecnica));
        escrever(doc, tracoSeVazio(linha.profissional));
        escrever(doc, tracoSeVazio(linha.intercorrencia));
      });
    }
  }

  escrever(doc, "PLANO ATIVO");
  escrever(doc, textoDeCampo(stats.planoAtivo));
  escrever(doc, "SESSÕES");
  escrever(doc, textoDeCampo(stats.sessoes));
  escrever(doc, "MANUTENÇÃO");
  escrever(doc, textoDeCampo(stats.manutencao));
  escrever(doc, `Paciente · ${tracoSeVazio(pac.nome || pac.nomeCompleto)}`);
  escrever(doc, `Nº ${tracoSeVazio(pedido.numeroProntuario)}`);

  const responsavel = pedido.profissional?.nome;
  const registro = pedido.profissional?.registro || pedido.profissional?.crm;
  if (responsavel || registro) {
    escrever(
      doc,
      `Responsável técnico · ${tracoSeVazio(responsavel)} · ${tracoSeVazio(registro)}`,
    );
  }

  escrever(doc, RODAPE_SIGILO);
  escrever(
    doc,
    `${tracoSeVazio(pedido.clinica?.nome)} — Gerado em ${tracoSeVazio(pedido.geradoEm)}`,
  );
  escrever(doc, "Página 1 de 1");
}

export { RODAPE_SIGILO };
