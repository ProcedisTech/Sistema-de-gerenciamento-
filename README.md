# Procedi: aplicativo web

Interface da plataforma Procedi para clínicas: pacientes, agenda, consulta (avaliação, anamnese, termos, procedimento e retorno), planos de tratamento, equipe, auditoria e configurações.

É um projeto React 19 com Vite, instalável como PWA. Os dados vêm da API Spring Boot (repositório `plataforma-procedimentos`) e o login é feito pelo Supabase. O desenho do código está em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Antes de começar

- Node 20 (a mesma versão do CI) e npm.
- A API no ar, por padrão em `http://localhost:8080`, ligada a um banco local.
- Endereço e chave pública de um projeto Supabase, o mesmo que a API reconhece.

## Subir na sua máquina

1. Instale as dependências: `npm install`
2. Crie o arquivo `.env.local` tomando `.env.example` como modelo.
3. Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`. Sem as duas, o app para na inicialização.
4. Inicie: `npm run dev`
5. Abra `http://localhost:5173`.

A porta é fixa: se estiver ocupada, o Vite desiste em vez de pegar outra. `npm run dev:clean` encerra o que estiver ouvindo nas portas 5173, 5174 e 3001 e depois sobe o servidor.

## Comandos

| Comando                 | Para que serve                             |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | servidor de desenvolvimento                |
| `npm run build`         | gera a pasta `dist/`                       |
| `npm run preview`       | serve o que foi gerado                     |
| `npm run lint`          | confere o código com ESLint                |
| `npm run lint:fix`      | corrige o que o ESLint consegue            |
| `npm run test:run`      | testes de unidade e de componente, uma vez |
| `npm test`              | os mesmos testes, observando mudanças      |
| `npm run test:coverage` | testes com relatório de cobertura          |
| `npx playwright test`   | testes de ponta a ponta (`tests-e2e/`)     |

O Vitest roda os testes que estão em `src/`, em geral ao lado do código. No Playwright, rodando com `CI` definido, os fluxos de atendimento e de sistema completo só entram se `E2E_LIVE_BACKEND` também estiver definido, porque precisam da API real.

Antes de cada commit, o Husky chama o `lint-staged`.

## Variáveis de ambiente

Tudo que começa com `VITE_` pode ir para dentro do pacote entregue ao navegador: não coloque segredo nelas.

| Variável                         | Uso                                           | Se ficar vazia                           |
| -------------------------------- | --------------------------------------------- | ---------------------------------------- |
| `VITE_SUPABASE_URL`              | projeto de autenticação                       | obrigatória                              |
| `VITE_SUPABASE_PUBLISHABLE_KEY`  | chave pública do projeto                      | obrigatória                              |
| `VITE_API_BASE_URL`              | endereço público da API, sem barra no fim     | caminhos relativos `/api`                |
| `VITE_API_PROXY_TARGET`          | destino do proxy de `/api` em desenvolvimento | `localhost`, na porta `API_PORT` ou 8080 |
| `VITE_PORT`                      | porta do Vite                                 | `PORT` ou 5173                           |
| `VITE_DEFAULT_ORG_ID`            | clínica padrão em desenvolvimento             | descoberta pela API                      |
| `VITE_ALT_ORG_ID`                | segunda clínica, só para desenvolvimento      | nenhuma                                  |
| `VITE_SESSION_TIMEOUT_MIN`       | minutos sem atividade até encerrar a sessão   | 15                                       |
| `VITE_BACKEND_PING_PATH`         | rota usada para ver se a API responde         | `/api/auth/me`                           |
| `VITE_BACKEND_PING_TIMEOUT_MS`   | espera de cada tentativa                      | 55000                                    |
| `VITE_BACKEND_RETRY_INTERVAL_MS` | pausa entre tentativas                        | 10000                                    |
| `VITE_SKIP_BACKEND_CHECK`        | `true` pula essa espera (só desenvolvimento)  | espera a API                             |

## Como o app fala com a API

Em desenvolvimento, deixe `VITE_API_BASE_URL` em branco. O navegador chama `/api/...` no próprio Vite, que repassa para a API. Publicado em outro domínio, informe a URL da API nessa variável.

O acesso é identificado pelo cabeçalho `Authorization: Bearer`, com o token da sessão do Supabase. Rotas que pertencem a uma clínica recebem também `X-Org-Id`. A sessão fica no `sessionStorage`, então fechar a aba encerra o acesso nela.

## Quando algo não funciona

- **O app não passa da tela de conexão com o servidor:** confira se a API está no ar e se o destino do proxy está certo.
- **Erro sobre variáveis do Supabase:** revise o `.env.local` e reinicie o Vite.
- **Resposta 401:** na aba de rede do navegador, veja se a requisição levou o `Authorization` e se a API usa o mesmo projeto Supabase.
- **Aviso de organização não selecionada:** conclua o login e a escolha da clínica; sem ela, o cliente HTTP nem envia o pedido.

## Publicação e cuidados

- O `npm run build` produz um site estático. `public/_redirects` devolve o `index.html` para qualquer endereço, e `netlify.toml` define os cabeçalhos de cache e de segurança.
- Arquivos `.env` com valores reais ficam fora do Git.
- Em produção, use HTTPS e nunca ligue `VITE_SKIP_BACKEND_CHECK`.

## Outros documentos

- [docs/MAINTENANCE.md](docs/MAINTENANCE.md)
- [docs/RUNBOOKS.md](docs/RUNBOOKS.md)
- [docs/CONTEXTO_SPRING_E_PLANO.md](docs/CONTEXTO_SPRING_E_PLANO.md): registro do plano de integração com a API.
