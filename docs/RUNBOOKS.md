# Runbooks do frontend

O que fazer quando o Procedi web falha. Instalação e variáveis estão no [README](../README.md); rotina de cuidado, em [MAINTENANCE.md](MAINTENANCE.md).

Regras para qualquer incidente:

- Reproduza só em ambiente local, com banco local. Nunca ligue a API local com o perfil `dev`: ele aponta para o banco de produção.
- Não cole token, chave ou dado de paciente em chamado, conversa ou captura de tela.
- Anote hora, clínica, tela e o código HTTP do pedido que falhou (aba de rede do navegador).

## 1. Parado antes do login ("Conectando ao servidor")

O `BackendGate` só libera o app quando a API responde. Qualquer resposta HTTP serve, inclusive 401. Falta de rede, 502, 503, 504 ou estouro do tempo contam como fora do ar, e há nova tentativa automática.

| Título na tela                         | Leitura                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------- |
| "Servidor demorando a responder"       | estourou o tempo, ou o 502/503/504 demorou a chegar; a hospedagem pode estar acordando |
| "Não foi possível alcançar o servidor" | falha de rede ou recusa imediata                                                       |

1. Espere até dois minutos se a API acabou de ser publicada ou estava ociosa.
2. Consulte `/actuator/health/readiness` no endereço da API. É a verificação usada pelo `render.yaml` do repositório da API.
3. Se a API estiver bem, confira `VITE_API_BASE_URL` na hospedagem do site (a tela mostra o endereço quando a variável está preenchida). Mudou o valor: gere e publique de novo.
4. Erro de CORS no navegador aponta para `CORS_ALLOWED_ORIGINS` na API: o endereço do site precisa estar lá.
5. Localmente, confira a API na porta 8080 e o destino em `VITE_API_PROXY_TARGET`.

Não use `VITE_SKIP_BACKEND_CHECK` para contornar o problema em produção.

## 2. "Falha ao carregar o app"

Erro não tratado no navegador. O detalhe aparece abaixo do título.

- Pedaço do pacote que não carregou (pode ocorrer logo após uma publicação): o app recarrega sozinho uma vez. Se repetir, confira se a publicação terminou e se o `index.html` está saindo sem cache.
- Mensagem sobre variáveis do Supabase: faltou `VITE_SUPABASE_URL` ou `VITE_SUPABASE_PUBLISHABLE_KEY` no build. Corrija e gere de novo.
- Outro erro: guarde o detalhe, reproduza localmente e, se começou em uma publicação, volte a anterior (item 7).

## 3. Login ou sessão

- **401 repetido:** o cliente renova o token uma vez e refaz o pedido. Se continuar, veja se o pedido levou `Authorization` e se site e API usam o mesmo projeto Supabase.
- **Saiu sozinho:** a inatividade encerra a sessão após `VITE_SESSION_TIMEOUT_MIN` minutos (padrão 15, com aviso 2 minutos antes). Com a consulta na tela o relógio não corre.
- **Pede login em aba nova ou depois de fechar a aba:** esperado, a sessão fica no `sessionStorage`.
- **Organização não selecionada:** conclua a escolha da clínica. Sem ela, o pedido nem sai.
- **Acesso negado numa tela:** confira o perfil de acesso da pessoa; quem decide é a API. Em banco local recriado do zero, os perfis da clínica nascem sem funções.

## 4. Telas que não se atualizam sozinhas

Os avisos chegam por `GET /api/v1/eventos/stream`.

1. Na aba de rede, veja o status desse pedido.
2. 403, ou 401 que persiste após a renovação: o leitor para de tentar. Resolva o acesso e entre de novo.
3. 503: ele respeita o `Retry-After`, esperando mais a cada recusa, até 5 minutos. Na API, olhe `APP_AVISOS_CANAL_ATIVO`, `APP_AVISOS_CONEXOES_POR_PESSOA` e `APP_AVISOS_TETO_INSTANCIA`.
4. Rede, 404 ou 5xx: nova tentativa com espera crescente, de cerca de 1 a 30 segundos.
5. Aba escondida ou sem uso fecha o canal de propósito; voltar a ela e usar reabre. Aba marcada como substituída reabre ao ganhar foco.
6. Sem canal por 30 segundos com a aba visível, o app passa a recarregar os dados em intervalos. É o modo reduzido, não a causa.

## 5. Versão nova não entra

O app avisa em vez de trocar por cima do trabalho: consulta aberta (nesta ou em outra aba) e tela com dado por salvar seguram a atualização.

1. Peça para salvar, sair da consulta e conferir as outras abas.
2. Use "Atualizar agora" na faixa ou o selo "Atualização pendente".
3. O app procura versão nova ao registrar o service worker, ao trocar de tela, ao voltar para a aba e a cada 10 minutos.
4. Só limpe os dados do site no navegador depois de confirmar que não há consulta por enviar: o que está apenas no aparelho se perde.

## 6. Servidor de desenvolvimento não sobe

A porta é fixa. `npm run dev:clean` força o fim de quem estiver ouvindo em 5173, 5174 e 3001 e sobe o Vite. Confira antes se nada importante usa essas portas. A 8080, da API, não é tocada.

## 7. Voltar uma publicação

A configuração de build e o histórico de publicações ficam no painel da hospedagem, fora deste repositório.

1. No painel, publique de novo a última versão que funcionava.
2. Confirme que a API atual ainda atende essa versão do site.
3. Abra o app, entre, escolha a clínica e abra pacientes e agenda.
4. Abas já abertas recebem a troca pelo aviso do item 5.
5. Corrija no código antes da próxima publicação, senão o erro volta.

## 8. CI vermelho

O fluxo `.github/workflows/frontend-ci.yml` instala as dependências e roda lint, Vitest e Playwright, com Node 20 e valores falsos do Supabase. Rode localmente o passo que falhou. No Playwright, consulte o relatório guardado pelo fluxo. Corrija a causa; não afrouxe o teste.
