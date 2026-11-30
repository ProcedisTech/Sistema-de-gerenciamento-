# Arquitetura do frontend

Retrato do código como ele está. Para instalar e rodar, veja o [README](../README.md).

## Peças externas

| Peça                                         | Papel                                                 |
| -------------------------------------------- | ----------------------------------------------------- |
| API Spring Boot (`plataforma-procedimentos`) | regras de negócio e dados, em `/api`                  |
| Supabase Auth                                | login, sessão e renovação do token                    |
| Armazenamento de arquivos por URL assinada   | download direto de binários, sem os cabeçalhos da API |

## Partida do app

1. `src/main.jsx` instala o tratamento de erros globais (inclusive a recarga única quando um pedaço do pacote falha ao carregar), converte chaves antigas em endereço e monta o roteador, as mensagens de tela (`ToastProvider`) e o aviso de versão nova.
2. `src/rotas/roteador.jsx` manda `/` para a lista de pacientes e entrega os demais endereços ao `AppRoot`.
3. `src/components/AppRoot.jsx` envolve o app em limite de erro, `BackendGate` (espera a API responder) e `OrgProvider`.
4. `src/components/App.jsx` desenha `AppRefactored.jsx`, que decide a tela e liga os estados entre si.

## Navegação

`src/rotas/tabela.js` é a lista única de endereços e `src/rotas/caminhos.js` é quem os monta; filtros da lista de pacientes viajam na própria URL. Os prefixos de páginas abertas, sem login, são `/c/` (confirmação de agendamento), `/anamnese` e `/assinar` (assinatura de termos). A lista está em `src/pwa/ehRotaPublica.js`.

## Entrada do usuário

1. O formulário de login usa `useAuthState`, que autentica no Supabase com e-mail e senha.
2. A sessão é guardada no `sessionStorage` (`src/lib/supabaseClient.js`).
3. O app consulta `GET /api/auth/me` e a descoberta de clínicas; conforme a resposta, pede para completar o perfil, cadastrar uma clínica ou escolher uma.
4. Com a clínica definida, `useContextoOrgMe` repete a consulta com `X-Org-Id` e recebe papel, permissões e fuso. Enquanto isso não termina, o conteúdo fica bloqueado.
5. A inatividade encerra a sessão local; o relógio para enquanto a consulta está na tela.

## Cliente HTTP

`src/services/api.js` concentra os contratos REST, agrupados por assunto (`pacientesApi`, `agendasApi`, `atendimentosApi`, `termosApi` e outros).

- Cada pedido autenticado leva o token atual em `Authorization: Bearer`; os do cliente central não enviam cookies.
- Pedido que exige clínica e não tem uma escolhida falha antes de sair.
- Num 401, o token é renovado, com uma só renovação compartilhada entre pedidos simultâneos, e o pedido é refeito uma vez. Só a recusa definitiva encerra a sessão; falha de rede não.
- Páginas abertas podem usar um caminho próprio, sem token e sem clínica.
- O cabeçalho `Date` das respostas corrige a diferença para o relógio do servidor.

A base da URL e a decisão de anexar credenciais a downloads ficam em `src/config/apiEnv.js`.

## Estado

Não há biblioteca de estado global.

- `src/contexts/OrgContext.jsx`: clínica ativa e o que depende dela (papel, vínculo, permissões, fuso). Trocar de clínica zera a autorização e o cache do `/me`.
- `src/contexts/`: também avisos em tempo real, revisão de disponibilidade, prévia de acesso e mensagens de tela.
- `src/hooks/` e `src/components/hooks/`: carga e regras dos fluxos.

## Permissões

`usePapel` traduz o contexto em capacidades; os códigos ficam em `src/constants/permissoes.js`. `RoleGuard` esconde ou nega trechos da tela. Isso é conforto de uso: quem protege o dado é a API.

## Consulta

As telas estão em `src/components/consulta/`, com etapas e mapa sobre foto em `src/components/journey/`. O atendimento também existe no servidor: `useAtendimentoServidor` envia as diferenças, `filaConsulta.js` guarda o que ainda não subiu e `consultaServidor.js` mescla o que volta com o que está no aparelho.

## Avisos em tempo real

`AvisosProvider` mantém um leitor por aba, em `src/services/avisos/canalAvisos.js`, que recebe eventos do servidor (SSE) por `fetch` em `/api/v1/eventos/stream`. O leitor reconecta sozinho; sem canal por 30 segundos com a aba visível, o app passa a pedir recarga em intervalos. As telas se inscrevem por `useAviso`, e os tipos estão em `tiposAviso.js`, que espelha o catálogo da API.

## PWA e atualização

O `vite.config.js` gera o service worker sem cache de API. A versão nova não é aplicada por cima de trabalho em andamento: `src/pwa/travaAtualizacao.js` registra os motivos de bloqueio e coordena as abas quando há consulta aberta.

## Mapa de pastas

| Pasta em `src/`                          | Conteúdo                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `components/`                            | telas e componentes, separados por assunto (`agenda`, `patients`, `planos`, `configuracoes`, `termos` e outros) |
| `pages/`                                 | fluxos abertos de anamnese e de assinatura                                                                      |
| `rotas/`                                 | endereços                                                                                                       |
| `contexts/`, `hooks/`                    | estado compartilhado e regras reutilizadas                                                                      |
| `services/`                              | acesso à API e canal de avisos                                                                                  |
| `utils/`                                 | conversões, datas no fuso da clínica, geração de PDF                                                            |
| `config/`, `constants/`, `data/`, `lib/` | ambiente, valores fixos, listas e cliente Supabase                                                              |
| `pwa/`, `styles/`, `test/`               | atualização do app, estilos e apoio aos testes                                                                  |

## Qualidade

`.github/workflows/frontend-ci.yml` instala as dependências e roda lint, testes do Vitest e testes do Playwright, com valores falsos para o Supabase.
