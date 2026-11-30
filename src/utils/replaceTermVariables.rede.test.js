import { describe, it, expect } from "vitest";
import fs from "node:fs";
import process from "node:process";
import {
  formatDateBR,
  normalizeTermHtml,
  replaceTermVariables,
} from "./replaceTermVariables.js";

/**
 * Rede de segurança (caixa-preta) do replaceTermVariables: entradas fixas e a saída
 * exata que o original dá. Gerar de novo: REDE_GERAR=1 (grava o JSON em REDE_SAIDA).
 */
const EXPECTED = /*__SAIDAS__*/ {
  "replace|var-nome-paciente": "Maria da Silva",
  "replace|var-cpf": "123.456.789-00",
  "replace|var-rg": "12.345.678-9",
  "replace|var-nascimento": "17/05/1990",
  "replace|var-telefone": "(11) 98888-7777",
  "replace|var-nome-clinica": "Clínica Sorriso",
  "replace|var-cnpj": "12.345.678/0001-90",
  "replace|var-profissional": "Dra. Ana",
  "replace|var-proc-nome": "Limpeza dental",
  "replace|var-proc": "Limpeza dental",
  "replace|var-proc-descricao-sem-acento": "Limpeza dental",
  "replace|var-proc-descricao-acento": "Limpeza dental",
  "replace|var-trat-descricao-sem-acento": "Limpeza dental",
  "replace|var-trat-descricao-acento": "Limpeza dental",
  "replace|var-tratamento": "Limpeza dental",
  "replace|var-desconhecida": "<strong>[VARIAVEL QUE NAO EXISTE]</strong>",
  "replace|var-desconhecida-vazia": "[]",
  "replace|pac-nomeCompleto": "Fulano Completo",
  "replace|pac-nome-vence": "Nome",
  "replace|pac-nome-vazio-usa-completo": "Completo",
  "replace|pac-nome-nulo": "<strong>[NOME DO PACIENTE]</strong>",
  "replace|pac-cpf-numero": "12345678900",
  "replace|pac-cpf-espacos": "111",
  "replace|pac-ausente":
    "<strong>[NOME DO PACIENTE]|[CPF DO PACIENTE]</strong>",
  "replace|ctx-nulo": "<strong>[NOME DO PACIENTE]</strong>",
  "replace|ctx-undefined": "<strong>[NOME DO PACIENTE]</strong>",
  "replace|ctx-vazio":
    "<strong>[NOME DO PACIENTE] [TELEFONE DO PACIENTE]</strong>",
  "replace|ctx-pac-nulo": "<strong>[NOME DO PACIENTE]</strong>",
  "replace|clinica-so-nome": "Só nome/[CNPJ DA CLÍNICA]",
  "replace|prof-ausente": "<strong>[NOME DO PROFISSIONAL]</strong>",
  "replace|data-iso": "31/12/2001",
  "replace|data-iso-hora": "<strong>31/12/2001T10:20:30Z</strong>",
  "replace|data-br": "31/12/2001",
  "replace|data-lixo": "ontem",
  "replace|data-vazia": "<strong>[DATA DE NASCIMENTO DO PACIENTE]</strong>",
  "replace|data-nula": "<strong>[DATA DE NASCIMENTO DO PACIENTE]</strong>",
  "replace|proc-texto": "Canal",
  "replace|proc-objeto-nome": "Obj Nome",
  "replace|proc-objeto-nomeProcedimento": "Obj NP",
  "replace|proc-objeto-procedimentoNome": "Obj PN",
  "replace|proc-objeto-ordem": "A",
  "replace|proc-objeto-vazio-cai-pra-nomeProcedimento": "Do contexto",
  "replace|proc-nomeProcedimento": "Só contexto",
  "replace|proc-lista-strings": "Um, Dois, Três",
  "replace|proc-lista-objetos": "<strong>A, B, C</strong>",
  "replace|proc-lista-vazia": "_____________________________________________",
  "replace|proc-lista-nao-array":
    "_____________________________________________",
  "replace|proc-prioridade": "Direto",
  "replace|proc-texto-vazio-cai-pra-lista": "Lista",
  "replace|proc-numero": "_____________________________________________",
  "replace|proc-vazio-linha-traco":
    "_____________________________________________",
  "replace|proc-vazio-nome-do-proc":
    "_____________________________________________",
  "replace|proc-vazio-tratamento":
    "Tratamento: _____________________________________________.",
  "replace|proc-vazio-todas-chaves":
    "_____________________________________________|_____________________________________________|_____________________________________________|_____________________________________________|_____________________________________________|_____________________________________________|_____________________________________________",
  "replace|outra-var-vazia-some": "<strong>A[CPF DO PACIENTE]B</strong>",
  "replace|outra-var-vazia-clinica": "<strong>X [NOME DA CLÍNICA] Y</strong>",
  "replace|chave-minuscula": "Maria da Silva",
  "replace|chave-mista": "Maria da Silva",
  "replace|chave-espacos-extras": "Maria da Silva",
  "replace|chave-sem-espacos": "Maria da Silva",
  "replace|chave-quebra-linha": "Maria da Silva",
  "replace|chave-tag-dentro": "Maria da Silva",
  "replace|chave-tag-span-meio": "Maria da Silva",
  "replace|chave-nbsp-entidade": "Maria da Silva",
  "replace|chave-nbsp-char": "Maria da Silva",
  "replace|chave-invisivel": "Maria da Silva",
  "replace|chave-entidade-colchete": "Maria da Silva",
  "replace|chave-entidade-maiuscula": "Maria da Silva",
  "replace|chave-entidade-mista": "Maria da Silva e 123.456.789-00",
  "replace|chave-entidade-fecha-minuscula": "123.456.789-00",
  "replace|chave-procedimento-sem-espaco":
    "_____________________________________________",
  "replace|colchete-aberto-sem-fechar": "texto [NOME DO PACIENTE sem fim",
  "replace|colchete-aberto-com-tag-sem-fechar-tag": "[NOME <b",
  "replace|colchete-fecha-sozinho": "texto ] solto Maria da Silva",
  "replace|colchete-duplo": "<strong>[[NOME DO PACIENTE]]</strong>",
  "replace|colchete-aninhado-desconhecido": "[abc [NOME DO PACIENTE]]",
  "replace|colchete-final": "[",
  "replace|colchete-entidade-final": "&#91;",
  "replace|colchete-entidade-sem-fim": "<strong>&#91;NOME DO PACIENTE</strong>",
  "replace|colchete-desconhecido-preserva-html": "<p>[NOTA <i>interna</i>]</p>",
  "replace|colchete-desconhecido-entidade-preserva":
    "<strong>&#91;NOTA&#93;</strong>",
  "replace|repetida-mesma": "Maria da Silva, Maria da Silva e Maria da Silva",
  "replace|repetida-mistura":
    "Maria da Silva - 123.456.789-00 - Maria da Silva - Limpeza dental - Limpeza dental",
  "replace|repetida-vazia":
    "_____________________________________________ e _____________________________________________",
  "replace|valor-com-colchete-nao-reprocessa":
    "<strong>[CPF DO PACIENTE]</strong>",
  "replace|valor-com-html": "<b>Em negrito</b> & cia",
  "replace|valor-com-dolar": "<strong>R$& $1 $$</strong>",
  "replace|rg-presente-frase":
    "Fulano, portador do RG 12.345.678-9 e CPF 123.456.789-00",
  "replace|rg-ausente-frase": "Fulano, portador do CPF 123.456.789-00",
  "replace|rg-ausente-frase-maiuscula": "portador do CPF",
  "replace|rg-ausente-entidade": "portador do CPF 123.456.789-00",
  "replace|rg-ausente-sem-espaco": "portador do CPF",
  "replace|rg-ausente-quebra": "portador do CPF",
  "replace|rg-ausente-duas-vezes": "portador do A, portador do B",
  "replace|rg-ausente-sem-frase": "<strong>RG: [RG DO PACIENTE].</strong>",
  "replace|rg-nulo-frase": "portador do CPF",
  "replace|rg-so-espacos-frase": "portador do CPF",
  "replace|rg-ctx-nulo-frase": "portador do CPF",
  "replace|norm-hifen-quebra": "importante",
  "replace|norm-lista-hifen": "<li>primeiro</li>\n<li>segundo</li>",
  "replace|norm-caixa-alta": "<strong>TERMO DE CONSENTIMENTO LIVRE</strong>",
  "replace|norm-caixa-alta-variavel": "<strong>TERMO DO JOSE</strong>",
  "replace|html-vazio": "",
  "replace|html-nulo": "",
  "replace|html-undefined": "",
  "replace|html-numero": "123",
  "replace|html-sem-variavel": "<p>Texto simples.</p>",
  "replace|html-so-espacos": "   ",
  "normaliza|nulo": "",
  "normaliza|undefined": "",
  "normaliza|vazio": "",
  "normaliza|numero": "5",
  "normaliza|simples": "<p>Olá mundo</p>",
  "normaliza|br-minusculo": "linha umlinha dois",
  "normaliza|br-fechado": "umdois três",
  "normaliza|br-maiusculo": "umdois",
  "normaliza|paragrafos-colados": "<p>primeiro segundo</p>",
  "normaliza|paragrafos-com-espaco": "<p>primeiro segundo</p>",
  "normaliza|quebra-simples": "a b",
  "normaliza|hifen-fim": "importante",
  "normaliza|hifen-fim-espaco": "importante",
  "normaliza|hifen-em-tag": "<p>importante</p>",
  "normaliza|ponto-inicio": "fim. continua",
  "normaliza|virgula-inicio": "fim, continua",
  "normaliza|pontovirgula-inicio": "fim; continua",
  "normaliza|doispontos-inicio": "fim: continua",
  "normaliza|exclamacao-inicio": "fim! continua",
  "normaliza|interrogacao-inicio": "fim? continua",
  "normaliza|parenteses-inicio": "fim) continua",
  "normaliza|minuscula-inicio": "primeira parte segunda parte",
  "normaliza|minuscula-acentuada": "primeira árvore",
  "normaliza|maiuscula-inicio": "primeira parte.\nSegunda parte",
  "normaliza|numero-inicio": "primeira\n2 coisa",
  "normaliza|inicio-vazio": "primeira\n segunda",
  "normaliza|pedaco-hipertrofiad": "gengiva hipertrofiado e sangrando",
  "normaliza|pedaco-sangrame": "com sangramento",
  "normaliza|pedaco-responsa": "o responsavel",
  "normaliza|pedaco-suas-i": "das suas informações",
  "normaliza|pedaco-da-p": "dados da paciente",
  "normaliza|pedaco-e-d": "nome e do paciente",
  "normaliza|pedaco-respons": "o responsável",
  "normaliza|pedaco-hiper": "a hipersensibilidade",
  "normaliza|pedaco-aplic": "a aplicação",
  "normaliza|pedaco-san": "o sangue",
  "normaliza|pedaco-dep": "o depois",
  "normaliza|pedaco-po": "ou posso",
  "normaliza|pedaco-um": "este umExemplo",
  "normaliza|pedaco-d-sozinho": "ele dEste",
  "normaliza|pedaco-d-no-fim-de-palavra": "sod\nEste",
  "normaliza|pedaco-em-tag": "<b>aplic</b>ação",
  "normaliza|pedaco-maiuscula-mesmo-assim": "<strong>APLICAÇÃO</strong>",
  "normaliza|pedaco-espaco-final": "a aplicação",
  "normaliza|sem-pedaco": "frase normal\nOutra frase",
  "normaliza|tres-linhas": "ab c",
  "normaliza|encadeia": "umdois três\nQuatro",
  "normaliza|lista-hifen": "<li>um- dois</li>",
  "normaliza|lista-asterisco": "<li>um* dois</li>",
  "normaliza|lista-bolinha": "<li>um• dois</li>",
  "normaliza|lista-numero-ponto": "<li>um2. dois</li>",
  "normaliza|lista-numero-parenteses": "<li>um2) dois</li>",
  "normaliza|marcador-sozinho-hifen": "<li></li>",
  "normaliza|marcador-sozinho-asterisco": "<li></li>",
  "normaliza|marcador-sozinho-bolinha": "<li></li>",
  "normaliza|marcador-sozinho-em-tag": "<li></li>",
  "normaliza|marcador-sem-espaco": "-um",
  "normaliza|marcador-com-tag": "<li>item forte</li>",
  "normaliza|marcador-nao-lista": "texto - com hifen",
  "normaliza|marcador-conteudo-multilinha": "<li>umcontinua</li>",
  "normaliza|caixa-alta-curta": "ABC",
  "normaliza|caixa-alta-seis": "ABCDEF",
  "normaliza|caixa-alta-sete": "<strong>ABCDEFG</strong>",
  "normaliza|caixa-alta-frase": "<strong>TERMO DE CONSENTIMENTO</strong>",
  "normaliza|caixa-alta-com-numeros": "<strong>ABC 123 DEF GHI</strong>",
  "normaliza|caixa-alta-acentuada": "<strong>AUTORIZAÇÃO DE USO</strong>",
  "normaliza|caixa-alta-em-tag":
    "<strong><p>TERMO DE CONSENTIMENTO</p></strong>",
  "normaliza|caixa-alta-so-numeros": "1234567890",
  "normaliza|caixa-alta-mista": "Termo DE CONSENTIMENTO",
  "normaliza|caixa-alta-com-minuscula-em-tag":
    "<p>TERMO <i>de</i> CONSENTIMENTO</p>",
  "normaliza|caixa-alta-multilinha": "<strong>TERMO DE\nCONSENTIMENTO</strong>",
  "normaliza|caixa-alta-espacos-extras":
    "<strong>   TERMO   DE   CONSENTIMENTO   </strong>",
  "normaliza|so-espacos": "   ",
  "normaliza|espacos-nas-pontas": "  texto  ",
  "normaliza|letra-minuscula-nao-letra": "a\n123",
  "normaliza|maiuscula-latina-acento": "a\nÉ",
  "normaliza|minuscula-grega": "a λ",
  "normaliza|minuscula-emoji-surrogate": "a\n😀 x",
  "data|2024-01-31|string": "31/01/2024",
  "data|2024-01-31T08:00:00|string": "31/01/2024T08:00:00",
  "data|2024-01-31 08:00|string": "31/01/2024 08:00",
  "data| 2024-01-31 |string": "31/01/2024",
  "data|31/01/2024|string": "31/01/2024",
  "data|31/01/2024 10:00|string": "31/01/2024 10:00",
  "data|1/1/2024|string": "1/1/2024",
  "data|2024/01/31|string": "2024/01/31",
  "data|20240131|string": "20240131",
  "data|abc|string": "abc",
  "data||string": "",
  "data|   |string": "",
  "data|null|object": "",
  "data|undefined|undefined": "",
  "data|0|number": "0",
  "data|20240131|number": "20240131",
  "data|true|boolean": "true",
};

const CTX = {
  pac: {
    nome: "Maria da Silva",
    cpf: "123.456.789-00",
    rg: "12.345.678-9",
    dataNascimento: "1990-05-17",
    telefone: "(11) 98888-7777",
  },
  clinica: { nome: "Clínica Sorriso", cnpj: "12.345.678/0001-90" },
  prof: { nome: "Dra. Ana" },
  procedimento: "Limpeza dental",
};
const SEM_RG = { ...CTX, pac: { ...CTX.pac, rg: "" } };

const CASOS_REPLACE = {
  // cada variável
  "var-nome-paciente": ["[NOME DO PACIENTE]", CTX],
  "var-cpf": ["[CPF DO PACIENTE]", CTX],
  "var-rg": ["[RG DO PACIENTE]", CTX],
  "var-nascimento": ["[DATA DE NASCIMENTO DO PACIENTE]", CTX],
  "var-telefone": ["[TELEFONE DO PACIENTE]", CTX],
  "var-nome-clinica": ["[NOME DA CLÍNICA]", CTX],
  "var-cnpj": ["[CNPJ DA CLÍNICA]", CTX],
  "var-profissional": ["[NOME DO PROFISSIONAL]", CTX],
  "var-proc-nome": ["[NOME DO PROCEDIMENTO]", CTX],
  "var-proc": ["[PROCEDIMENTO]", CTX],
  "var-proc-descricao-sem-acento": ["[DESCRICAO DO PROCEDIMENTO]", CTX],
  "var-proc-descricao-acento": ["[DESCRIÇÃO DO PROCEDIMENTO]", CTX],
  "var-trat-descricao-sem-acento": ["[DESCRICAO DO TRATAMENTO]", CTX],
  "var-trat-descricao-acento": ["[DESCRIÇÃO DO TRATAMENTO]", CTX],
  "var-tratamento": ["[TRATAMENTO]", CTX],
  "var-desconhecida": ["[VARIAVEL QUE NAO EXISTE]", CTX],
  "var-desconhecida-vazia": ["[]", CTX],
  // paciente: nomes alternativos
  "pac-nomeCompleto": [
    "[NOME DO PACIENTE]",
    { pac: { nomeCompleto: "Fulano Completo" } },
  ],
  "pac-nome-vence": [
    "[NOME DO PACIENTE]",
    { pac: { nome: "Nome", nomeCompleto: "Completo" } },
  ],
  "pac-nome-vazio-usa-completo": [
    "[NOME DO PACIENTE]",
    { pac: { nome: "   ", nomeCompleto: "Completo" } },
  ],
  "pac-nome-nulo": [
    "[NOME DO PACIENTE]",
    { pac: { nome: null, nomeCompleto: null } },
  ],
  "pac-cpf-numero": ["[CPF DO PACIENTE]", { pac: { cpf: 12345678900 } }],
  "pac-cpf-espacos": ["[CPF DO PACIENTE]", { pac: { cpf: "  111  " } }],
  "pac-ausente": [
    "[NOME DO PACIENTE]|[CPF DO PACIENTE]",
    { clinica: { nome: "C" } },
  ],
  "ctx-nulo": ["[NOME DO PACIENTE]", null],
  "ctx-undefined": ["[NOME DO PACIENTE]", undefined],
  "ctx-vazio": ["[NOME DO PACIENTE] [TELEFONE DO PACIENTE]", {}],
  "ctx-pac-nulo": [
    "[NOME DO PACIENTE]",
    { pac: null, clinica: null, prof: null },
  ],
  "clinica-so-nome": [
    "[NOME DA CLÍNICA]/[CNPJ DA CLÍNICA]",
    { clinica: { nome: "Só nome" } },
  ],
  "prof-ausente": ["[NOME DO PROFISSIONAL]", { pac: {} }],
  // datas
  "data-iso": [
    "[DATA DE NASCIMENTO DO PACIENTE]",
    { pac: { dataNascimento: "2001-12-31" } },
  ],
  "data-iso-hora": [
    "[DATA DE NASCIMENTO DO PACIENTE]",
    { pac: { dataNascimento: "2001-12-31T10:20:30Z" } },
  ],
  "data-br": [
    "[DATA DE NASCIMENTO DO PACIENTE]",
    { pac: { dataNascimento: "31/12/2001" } },
  ],
  "data-lixo": [
    "[DATA DE NASCIMENTO DO PACIENTE]",
    { pac: { dataNascimento: "ontem" } },
  ],
  "data-vazia": [
    "[DATA DE NASCIMENTO DO PACIENTE]",
    { pac: { dataNascimento: "" } },
  ],
  "data-nula": [
    "[DATA DE NASCIMENTO DO PACIENTE]",
    { pac: { dataNascimento: null } },
  ],
  // procedimento: todas as fontes
  "proc-texto": ["[PROCEDIMENTO]", { procedimento: "  Canal  " }],
  "proc-objeto-nome": [
    "[PROCEDIMENTO]",
    { procedimento: { nome: "Obj Nome" } },
  ],
  "proc-objeto-nomeProcedimento": [
    "[PROCEDIMENTO]",
    { procedimento: { nomeProcedimento: "Obj NP" } },
  ],
  "proc-objeto-procedimentoNome": [
    "[PROCEDIMENTO]",
    { procedimento: { procedimentoNome: "Obj PN" } },
  ],
  "proc-objeto-ordem": [
    "[PROCEDIMENTO]",
    {
      procedimento: { nome: "A", nomeProcedimento: "B", procedimentoNome: "C" },
    },
  ],
  "proc-objeto-vazio-cai-pra-nomeProcedimento": [
    "[PROCEDIMENTO]",
    { procedimento: {}, nomeProcedimento: "Do contexto" },
  ],
  "proc-nomeProcedimento": [
    "[PROCEDIMENTO]",
    { nomeProcedimento: "Só contexto" },
  ],
  "proc-lista-strings": [
    "[PROCEDIMENTO]",
    { procedimentos: ["Um", "Dois", " Três "] },
  ],
  "proc-lista-objetos": [
    "[PROCEDIMENTO]",
    {
      procedimentos: [
        { nome: "A" },
        { nomeProcedimento: "B" },
        { procedimentoNome: "C" },
        {},
        null,
        7,
      ],
    },
  ],
  "proc-lista-vazia": ["[PROCEDIMENTO]", { procedimentos: [] }],
  "proc-lista-nao-array": ["[PROCEDIMENTO]", { procedimentos: "texto" }],
  "proc-prioridade": [
    "[PROCEDIMENTO]",
    {
      procedimento: "Direto",
      nomeProcedimento: "Outro",
      procedimentos: ["Lista"],
    },
  ],
  "proc-texto-vazio-cai-pra-lista": [
    "[PROCEDIMENTO]",
    { procedimento: "  ", procedimentos: ["Lista"] },
  ],
  "proc-numero": ["[PROCEDIMENTO]", { procedimento: 42 }],
  "proc-vazio-linha-traco": ["[PROCEDIMENTO]", {}],
  "proc-vazio-nome-do-proc": ["[NOME DO PROCEDIMENTO]", { procedimento: "" }],
  "proc-vazio-tratamento": [
    "Tratamento: [TRATAMENTO].",
    { procedimento: null },
  ],
  "proc-vazio-todas-chaves": [
    "[NOME DO PROCEDIMENTO]|[PROCEDIMENTO]|[DESCRICAO DO PROCEDIMENTO]|[DESCRIÇÃO DO PROCEDIMENTO]|[DESCRICAO DO TRATAMENTO]|[DESCRIÇÃO DO TRATAMENTO]|[TRATAMENTO]",
    {},
  ],
  "outra-var-vazia-some": ["A[CPF DO PACIENTE]B", { pac: {} }],
  "outra-var-vazia-clinica": ["X [NOME DA CLÍNICA] Y", {}],
  // formato da chave
  "chave-minuscula": ["[nome do paciente]", CTX],
  "chave-mista": ["[Nome Do Paciente]", CTX],
  "chave-espacos-extras": ["[ NOME   DO   PACIENTE ]", CTX],
  "chave-sem-espacos": ["[NOMEDOPACIENTE]", CTX],
  "chave-quebra-linha": ["[NOME DO\nPACIENTE]", CTX],
  "chave-tag-dentro": ["[NOME <b>DO</b> PACIENTE]", CTX],
  "chave-tag-span-meio": ['[NOME DO <span style="x">PACI</span>ENTE]', CTX],
  "chave-nbsp-entidade": ["[NOME&nbsp;DO&nbsp;PACIENTE]", CTX],
  "chave-nbsp-char": ["[NOME DO PACIENTE]", CTX],
  "chave-invisivel": ["[NOME​ DO‌ PACI‍ENTE﻿⁠]", CTX],
  "chave-entidade-colchete": ["&#91;NOME DO PACIENTE&#93;", CTX],
  "chave-entidade-maiuscula": ["&#91;NOME DO PACIENTE&#93;", CTX],
  "chave-entidade-mista": [
    "[NOME DO PACIENTE&#93; e &#91;CPF DO PACIENTE]",
    CTX,
  ],
  "chave-entidade-fecha-minuscula": ["[CPF DO PACIENTE&#93;", CTX],
  "chave-procedimento-sem-espaco": ["[DESCRICAODOPROCEDIMENTO]", {}],
  // colchetes malformados / vizinhança
  "colchete-aberto-sem-fechar": ["texto [NOME DO PACIENTE sem fim", CTX],
  "colchete-aberto-com-tag-sem-fechar-tag": ["[NOME <b", CTX],
  "colchete-fecha-sozinho": ["texto ] solto [NOME DO PACIENTE]", CTX],
  "colchete-duplo": ["[[NOME DO PACIENTE]]", CTX],
  "colchete-aninhado-desconhecido": ["[abc [NOME DO PACIENTE]]", CTX],
  "colchete-final": ["[", CTX],
  "colchete-entidade-final": ["&#91;", CTX],
  "colchete-entidade-sem-fim": ["&#91;NOME DO PACIENTE", CTX],
  "colchete-desconhecido-preserva-html": ["<p>[NOTA <i>interna</i>]</p>", CTX],
  "colchete-desconhecido-entidade-preserva": ["&#91;NOTA&#93;", CTX],
  // repetição
  "repetida-mesma": [
    "[NOME DO PACIENTE], [NOME DO PACIENTE] e [NOME DO PACIENTE]",
    CTX,
  ],
  "repetida-mistura": [
    "[NOME DO PACIENTE] - [CPF DO PACIENTE] - [NOME DO PACIENTE] - [PROCEDIMENTO] - [PROCEDIMENTO]",
    CTX,
  ],
  "repetida-vazia": ["[PROCEDIMENTO] e [PROCEDIMENTO]", {}],
  "valor-com-colchete-nao-reprocessa": [
    "[NOME DO PACIENTE]",
    { pac: { nome: "[CPF DO PACIENTE]", cpf: "999" } },
  ],
  "valor-com-html": [
    "[NOME DO PACIENTE]",
    { pac: { nome: "<b>Em negrito</b> & cia" } },
  ],
  "valor-com-dolar": ["[NOME DO PACIENTE]", { pac: { nome: "R$& $1 $$" } }],
  // RG ausente
  "rg-presente-frase": [
    "Fulano, portador do RG [RG DO PACIENTE] e CPF [CPF DO PACIENTE]",
    CTX,
  ],
  "rg-ausente-frase": [
    "Fulano, portador do RG [RG DO PACIENTE] e CPF [CPF DO PACIENTE]",
    SEM_RG,
  ],
  "rg-ausente-frase-maiuscula": [
    "portador DO rg [RG DO PACIENTE] E CPF",
    SEM_RG,
  ],
  "rg-ausente-entidade": [
    "portador do RG &#91;RG DO PACIENTE&#93; e CPF [CPF DO PACIENTE]",
    SEM_RG,
  ],
  "rg-ausente-sem-espaco": ["portador do RG[RG DO PACIENTE]e CPF", SEM_RG],
  "rg-ausente-quebra": ["portador do\nRG\n[RG DO PACIENTE]\ne CPF", SEM_RG],
  "rg-ausente-duas-vezes": [
    "portador do RG [RG DO PACIENTE] e A, portador do RG [RG DO PACIENTE] e B",
    SEM_RG,
  ],
  "rg-ausente-sem-frase": ["RG: [RG DO PACIENTE].", SEM_RG],
  "rg-nulo-frase": [
    "portador do RG [RG DO PACIENTE] e CPF",
    { pac: { rg: null } },
  ],
  "rg-so-espacos-frase": [
    "portador do RG [RG DO PACIENTE] e CPF",
    { pac: { rg: "   " } },
  ],
  "rg-ctx-nulo-frase": ["portador do RG [RG DO PACIENTE] e CPF", null],
  // normalização embutida (replace chama normalizeTermHtml)
  "norm-hifen-quebra": ["impor-\ntante", CTX],
  "norm-lista-hifen": ["- primeiro\n- segundo", CTX],
  "norm-caixa-alta": ["TERMO DE CONSENTIMENTO LIVRE", CTX],
  "norm-caixa-alta-variavel": [
    "TERMO DO [NOME DO PACIENTE]",
    { pac: { nome: "JOSE" } },
  ],
  // vazios
  "html-vazio": ["", CTX],
  "html-nulo": [null, CTX],
  "html-undefined": [undefined, CTX],
  "html-numero": [123, CTX],
  "html-sem-variavel": ["<p>Texto simples.</p>", CTX],
  "html-so-espacos": ["   ", CTX],
};

const CASOS_NORMALIZA = {
  nulo: null,
  undefined: undefined,
  vazio: "",
  numero: 5,
  simples: "<p>Olá mundo</p>",
  "br-minusculo": "linha um<br>linha dois",
  "br-fechado": "um<br/>dois<br />três",
  "br-maiusculo": "um<BR>dois",
  "paragrafos-colados": "<p>primeiro</p><p>segundo</p>",
  "paragrafos-com-espaco": '<p>primeiro</p>  <p class="x">segundo</p>',
  "quebra-simples": "a\nb",
  "hifen-fim": "impor-\ntante",
  "hifen-fim-espaco": "impor-  \n  tante",
  "hifen-em-tag": "<p>impor-</p>\n<p>tante</p>",
  "ponto-inicio": "fim\n. continua",
  "virgula-inicio": "fim\n, continua",
  "pontovirgula-inicio": "fim\n; continua",
  "doispontos-inicio": "fim\n: continua",
  "exclamacao-inicio": "fim\n! continua",
  "interrogacao-inicio": "fim\n? continua",
  "parenteses-inicio": "fim\n) continua",
  "minuscula-inicio": "primeira parte\nsegunda parte",
  "minuscula-acentuada": "primeira\nárvore",
  "maiuscula-inicio": "primeira parte.\nSegunda parte",
  "numero-inicio": "primeira\n2 coisa",
  "inicio-vazio": "primeira\n\nsegunda",
  "pedaco-hipertrofiad": "gengiva hipertrofiad\no e sangrando",
  "pedaco-sangrame": "com sangrame\nnto",
  "pedaco-responsa": "o responsa\nvel",
  "pedaco-suas-i": "das suas i\nnformações",
  "pedaco-da-p": "dados da p\naciente",
  "pedaco-e-d": "nome e d\no paciente",
  "pedaco-respons": "o respons\nável",
  "pedaco-hiper": "a hiper\nsensibilidade",
  "pedaco-aplic": "a aplic\nação",
  "pedaco-san": "o san\ngue",
  "pedaco-dep": "o dep\nois",
  "pedaco-po": "ou po\nsso",
  "pedaco-um": "este um\nExemplo",
  "pedaco-d-sozinho": "ele d\nEste",
  "pedaco-d-no-fim-de-palavra": "sod\nEste",
  "pedaco-em-tag": "<b>aplic</b>\nação",
  "pedaco-maiuscula-mesmo-assim": "APLIC\nAÇÃO",
  "pedaco-espaco-final": "a aplic   \nação",
  "sem-pedaco": "frase normal\nOutra frase",
  "tres-linhas": "a-\nb\nc",
  encadeia: "um\ndois\ntrês\nQuatro",
  "lista-hifen": "- um\n- dois",
  "lista-asterisco": "* um\n* dois",
  "lista-bolinha": "• um\n• dois",
  "lista-numero-ponto": "1. um\n2. dois",
  "lista-numero-parenteses": "1) um\n2) dois",
  "marcador-sozinho-hifen": "-",
  "marcador-sozinho-asterisco": "*",
  "marcador-sozinho-bolinha": "•",
  "marcador-sozinho-em-tag": "<p>-</p>",
  "marcador-sem-espaco": "-um",
  "marcador-com-tag": "<p>- item <b>forte</b></p>",
  "marcador-nao-lista": "texto - com hifen",
  "marcador-conteudo-multilinha": "- um\ncontinua",
  "caixa-alta-curta": "ABC",
  "caixa-alta-seis": "ABCDEF",
  "caixa-alta-sete": "ABCDEFG",
  "caixa-alta-frase": "TERMO DE CONSENTIMENTO",
  "caixa-alta-com-numeros": "ABC 123 DEF GHI",
  "caixa-alta-acentuada": "AUTORIZAÇÃO DE USO",
  "caixa-alta-em-tag": "<p>TERMO DE CONSENTIMENTO</p>",
  "caixa-alta-so-numeros": "1234567890",
  "caixa-alta-mista": "Termo DE CONSENTIMENTO",
  "caixa-alta-com-minuscula-em-tag": "<p>TERMO <i>de</i> CONSENTIMENTO</p>",
  "caixa-alta-multilinha": "TERMO DE\nCONSENTIMENTO",
  "caixa-alta-espacos-extras": "   TERMO   DE   CONSENTIMENTO   ",
  "so-espacos": "   ",
  "espacos-nas-pontas": "  texto  ",
  "letra-minuscula-nao-letra": "a\n123",
  "maiuscula-latina-acento": "a\nÉ",
  "minuscula-grega": "a\nλ",
  "minuscula-emoji-surrogate": "a\n😀 x",
};

describe("replaceTermVariables — rede: saída exata por entrada", () => {
  const gerado = {};

  for (const [nome, [html, ctx]] of Object.entries(CASOS_REPLACE)) {
    it(`replace: ${nome}`, () => {
      const out = replaceTermVariables(html, ctx);
      gerado[`replace|${nome}`] = out;
      if (process.env.REDE_GERAR) return;
      expect(out).toBe(EXPECTED[`replace|${nome}`]);
    });
  }

  for (const [nome, html] of Object.entries(CASOS_NORMALIZA)) {
    it(`normaliza: ${nome}`, () => {
      const out = normalizeTermHtml(html);
      gerado[`normaliza|${nome}`] = out;
      if (process.env.REDE_GERAR) return;
      expect(out).toBe(EXPECTED[`normaliza|${nome}`]);
    });
  }

  const DATAS = [
    "2024-01-31",
    "2024-01-31T08:00:00",
    "2024-01-31 08:00",
    " 2024-01-31 ",
    "31/01/2024",
    "31/01/2024 10:00",
    "1/1/2024",
    "2024/01/31",
    "20240131",
    "abc",
    "",
    "   ",
    null,
    undefined,
    0,
    20240131,
    true,
  ];
  for (const d of DATAS) {
    it(`formatDateBR(${JSON.stringify(d) ?? "undefined"})`, () => {
      const out = formatDateBR(d);
      gerado[`data|${String(d)}|${typeof d}`] = out;
      if (process.env.REDE_GERAR) return;
      expect(out).toBe(EXPECTED[`data|${String(d)}|${typeof d}`]);
    });
  }

  it("grava (só no modo gerar)", () => {
    if (!process.env.REDE_GERAR) return;
    fs.writeFileSync(process.env.REDE_SAIDA, JSON.stringify(gerado, null, 1));
  });
});

describe("replaceTermVariables — rede: comportamentos nomeados", () => {
  it("cada variável vira o valor do contexto", () => {
    expect(replaceTermVariables("[NOME DO PACIENTE]", CTX)).toBe(
      "Maria da Silva",
    );
    expect(replaceTermVariables("[CPF DO PACIENTE]", CTX)).toBe(
      "123.456.789-00",
    );
    expect(replaceTermVariables("[RG DO PACIENTE]", CTX)).toBe("12.345.678-9");
    expect(replaceTermVariables("[DATA DE NASCIMENTO DO PACIENTE]", CTX)).toBe(
      "17/05/1990",
    );
    expect(replaceTermVariables("[TELEFONE DO PACIENTE]", CTX)).toBe(
      "(11) 98888-7777",
    );
    expect(replaceTermVariables("[NOME DA CLÍNICA]", CTX)).toBe(
      "Clínica Sorriso",
    );
    expect(replaceTermVariables("[CNPJ DA CLÍNICA]", CTX)).toBe(
      "12.345.678/0001-90",
    );
    expect(replaceTermVariables("[NOME DO PROFISSIONAL]", CTX)).toBe(
      "Dra. Ana",
    );
    for (const k of [
      "NOME DO PROCEDIMENTO",
      "PROCEDIMENTO",
      "DESCRICAO DO PROCEDIMENTO",
      "DESCRIÇÃO DO PROCEDIMENTO",
      "DESCRICAO DO TRATAMENTO",
      "DESCRIÇÃO DO TRATAMENTO",
      "TRATAMENTO",
    ]) {
      expect(replaceTermVariables(`[${k}]`, CTX)).toBe("Limpeza dental");
    }
  });

  it("procedimento vazio vira linha de 45 sublinhados; outra variável vazia fica com o colchete", () => {
    expect(replaceTermVariables("[PROCEDIMENTO]", {})).toBe("_".repeat(45));
    expect(replaceTermVariables("a [CPF DO PACIENTE] b", {})).toBe(
      "a [CPF DO PACIENTE] b",
    );
  });

  it("variável desconhecida fica como está", () => {
    expect(replaceTermVariables("x [FOO BAR] y", CTX)).toBe("x [FOO BAR] y");
  });

  it("vazios: html nulo, undefined e vazio dão string vazia", () => {
    expect(replaceTermVariables(null, CTX)).toBe("");
    expect(replaceTermVariables(undefined, CTX)).toBe("");
    expect(replaceTermVariables("", CTX)).toBe("");
    expect(normalizeTermHtml(null)).toBe("");
    expect(normalizeTermHtml("")).toBe("");
  });

  it("formatDateBR: ISO vira dia/mês/ano e o resto da string é preservado", () => {
    expect(formatDateBR("2024-01-31")).toBe("31/01/2024");
    expect(formatDateBR("2024-01-31T08:00:00")).toBe("31/01/2024T08:00:00");
    expect(formatDateBR("31/01/2024")).toBe("31/01/2024");
    expect(formatDateBR(null)).toBe("");
    expect(formatDateBR("  ")).toBe("");
  });

  it('RG ausente: a frase "portador do RG [..] e" é encurtada; com RG, fica inteira', () => {
    const frase = "portador do RG [RG DO PACIENTE] e CPF [CPF DO PACIENTE]";
    expect(replaceTermVariables(frase, CTX)).toContain("12.345.678-9");
    expect(replaceTermVariables(frase, SEM_RG)).not.toContain("RG");
  });

  it("repetidas: todas as ocorrências são trocadas", () => {
    expect(
      replaceTermVariables("[CPF DO PACIENTE]/[CPF DO PACIENTE]", CTX),
    ).toBe("123.456.789-00/123.456.789-00");
  });

  it("chamadas repetidas dão o mesmo resultado (sem estado entre chamadas)", () => {
    const a = replaceTermVariables("[NOME DO PACIENTE] [PROCEDIMENTO]", CTX);
    const b = replaceTermVariables("[NOME DO PACIENTE] [PROCEDIMENTO]", CTX);
    expect(a).toBe(b);
  });

  it("não altera o contexto recebido", () => {
    const ctx = JSON.parse(JSON.stringify(CTX));
    replaceTermVariables(
      "[NOME DO PACIENTE] [PROCEDIMENTO] [RG DO PACIENTE]",
      ctx,
    );
    expect(ctx).toEqual(CTX);
  });
});
