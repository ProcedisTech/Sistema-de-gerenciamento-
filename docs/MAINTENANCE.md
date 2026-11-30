# Manutenção do frontend

Cuidados de rotina do Procedi web. Para o desenho do código, veja [ARCHITECTURE.md](ARCHITECTURE.md); para incidentes, [RUNBOOKS.md](RUNBOOKS.md).

## Antes de entregar uma mudança

Em PowerShell, um comando por vez:

```powershell
npm run lint
npm run test:run
npm run build
npx playwright test
```

No commit, o Husky chama o `lint-staged`: `.js` e `.jsx` passam por `eslint --fix`; `.json`, `.md` e `.css`, por `prettier --write`. Revise o que ele alterar.

## Regras que o lint cobra

| Assunto             | Faça assim                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Datas e horas       | use `src/utils/datasClinica.js`, com o fuso da clínica; nada de `getHours`, fuso fixo ou corte de `toISOString()` |
| Endereços de tela   | escreva só em `src/rotas/caminhos.js`                                                                             |
| Navegação           | use as rotas, não os antigos controles de tela por estado                                                         |
| Registro no console | `console.warn` e `console.error`; `console.log` gera aviso                                                        |

Não aumente as exceções do `eslint.config.js` para calar um erro novo.

## Testes

- Vitest cuida dos testes de unidade e de componente; Playwright, dos que estão em `tests-e2e/`.
- Os fluxos de atendimento e de sistema completo precisam da API real, ligada a banco local. No CI, só entram com `E2E_LIVE_BACKEND`.
- Instantâneos (`__snapshots__`) e fixtures de contrato são referência: só mude quando o comportamento mudou de propósito, e revise a diferença.
- Toda regressão corrigida ganha um teste que falha sem a correção.

## Acordos com a API

Mudou na API, mude aqui na mesma entrega:

| No frontend                         | Acompanha                    |
| ----------------------------------- | ---------------------------- |
| `src/services/api.js`               | rotas e formato dos dados    |
| `src/services/avisos/tiposAviso.js` | catálogo de tipos de aviso   |
| `src/constants/permissoes.js`       | códigos de permissão         |
| `src/test/contrato/`                | exemplos de resposta         |
| `src/pwa/ehRotaPublica.js`          | endereços abertos, sem login |

Um endereço aberto novo precisa entrar em `PREFIXOS`, lista que também tira esses caminhos do atalho de navegação do service worker.

## PWA

- O service worker é gerado no build pelo `vite.config.js`. Não acrescente cache de API, Supabase ou arquivos de paciente.
- Fluxo que não pode ser interrompido usa `travar` e `liberar`, de `src/pwa/travaAtualizacao.js`; sempre libere ao sair.
- Ícones: a fonte é `public/pwa-icone-fonte.svg` e os tamanhos estão em `pwa-assets.config.js`. Para gerar de novo: `npx pwa-assets-generator`.

## Configuração

- Variável nova: documente no `.env.example` e na tabela do [README](../README.md). Registre o nome, nunca o valor real.
- Tudo com prefixo `VITE_` fica visível no navegador e é fixado no build; mudar exige publicar de novo.
- Ao criar, renomear ou remover uma variável, ajuste também a hospedagem e o CI.

## Cabeçalhos e publicação

- `netlify.toml`: `/assets/*` com cache longo, o restante sem cache, mais a política de segurança de conteúdo (CSP). A ordem das regras importa.
- Domínio externo novo para script, fonte ou conexão precisa caber na CSP. Prefira restringir a alargar.
- `public/_redirects` entrega o `index.html` em qualquer endereço; sem ele, recarregar uma tela interna falha.

## Dependências

1. Veja o que há: `npm outdated` e `npm audit`.
2. Atualize um grupo relacionado por vez e versione o `package-lock.json`.
3. Rode a lista do começo deste documento.
4. Depois de mexer no Vite ou no plugin de PWA, confira no `npm run preview` a instalação, a recarga e o aviso de versão nova.
5. Mantenha na máquina a mesma versão do Node usada no CI.

## Revisão periódica

- Resultado do CI nas branches principais.
- Alertas do `npm audit`.
- `.env.example`, README e estes documentos ainda batem com o código.
- Exceções de lint que já podem sair.
