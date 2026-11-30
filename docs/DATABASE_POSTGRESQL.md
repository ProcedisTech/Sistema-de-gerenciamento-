# Banco de dados do Procedi (PostgreSQL)

Este repositório é só o front: as telas falam com a API Spring Boot (`plataforma-procedimentos`), e é ela quem lê e grava no banco. No `src/`, o cliente do Supabase serve à autenticação; não há consulta a tabela nem ao armazenamento por ele. O antigo backend Express (`server/`) foi removido.
Retrato de 29/11/2026, tirado do código do servidor e do catálogo do banco **local**. Se divergir, valem as migrations.

## Onde o esquema mora (repositório do servidor)

| O que                                                                                                                                      | Caminho                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| Migrations Flyway (versionadas `V*` e a repetível `R__seed_local_dev.sql`)                                                                 | `backend/src/main/resources/db/migration/`   |
| Conexão, JPA e Flyway                                                                                                                      | `backend/src/main/resources/application.yml` |
| Postgres local                                                                                                                             | `docker-compose.yml`                         |
| O Hibernate não cria nem altera tabela (`ddl-auto: none`). A API aplica as migrations com o Flyway ao subir (`baseline-on-migrate: true`). |

## Banco local

- Imagem `postgres:16-alpine`, container `procedi-db`.
- Endereço `localhost:5432`, banco `procedi_db`, volume `postgres_data`, fuso do container `America/Sao_Paulo`.
- Usuário e senha: ver `docker-compose.yml`.
  Na pasta do servidor (PowerShell):

```powershell
docker compose up -d db
```

A API monta a conexão com `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` e `SPRING_DATASOURCE_PASSWORD`; na falta delas, usa `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_JDBC_PARAMS`, `DB_USER` e `DB_PASSWORD`, com padrão no banco local.

> **Atenção:** o perfil `dev` (`application-dev.yml`) aponta para **produção**. Não use esse perfil em desenvolvimento nem em teste.

## Tamanho e recursos usados

| Item (schema `public`)                          | Quantidade |
| ----------------------------------------------- | ---------- |
| Tabelas `tb_*` (fora a `flyway_schema_history`) | 118        |
| Tabelas com `organizacao_saude_id`              | 66         |
| Chaves estrangeiras                             | 288        |
| Delas, compostas (mais de uma coluna)           | 113        |
| Gatilhos                                        | 35         |
| Tipos `enum`                                    | 0          |
| Tabelas com RLS (segurança por linha)           | 0          |

Extensões: `pgcrypto`, `pg_trgm` (busca por semelhança de texto), `unaccent` (ignora acento) e `plpgsql`.

## Mapa das tabelas

| Área                    | Tabelas principais                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clínica e rede          | `tb_franquia`, `tb_organizacao_saude`, `tb_organizacao_horario`, `tb_feriado`, `tb_uf`                                                                                                 |
| Pessoas e acesso        | `tb_usuario`, `tb_usuario_organizacao`, `tb_role`, `tb_role_user`, `tb_perfil_acesso`, `tb_perfil_acesso_permissao`, `tb_permissao`, `tb_usuario_perfil_acesso_permissao`, `tb_modulo` |
| Paciente                | `tb_paciente`, `tb_nota_paciente`, `tb_paciente_alergia`, `tb_paciente_medicamento`, `tb_paciente_antecedente_pessoal`, `tb_paciente_alerta_manual`, `tb_paciente_galeria_foto`        |
| Agenda                  | `tb_agenda`, `tb_disponibilidade_profissional`, `tb_status_agenda`, `tb_motivo_cancelamento`, `tb_confirmacao_paciente`                                                                |
| Consulta                | `tb_atendimento`, `tb_atendimento_item`, `tb_atendimento_convidado`, `tb_atendimento_termo`                                                                                            |
| Planejamento e execução | `tb_planejamento`, `tb_planejamento_item`, `tb_procedimento_feito`, `tb_procedimento_feito_consumo`                                                                                    |
| Catálogo                | `tb_catalogo_procedimento`, `tb_catalogo_procedimento_saude`, `tb_tipo_procedimento`, `tb_especialidade`                                                                               |
| Anamnese                | `tb_anamnese`, `tb_pergunta`, `tb_pergunta_opcao`, `tb_preenchimento_anamnese`, `tb_resposta_preenchimento`, `tb_anamnese_gravada`, `tb_anamnese_assinatura`                           |
| Termos e envio          | `tb_termo`, `tb_termo_gravado`, `tb_termo_assinatura`, `tb_template_mensagem`, `tb_assinatura_envio`                                                                                   |
| Mapas e fotos           | `tb_mapa`, `tb_mapa_marcacao`, `tb_mapa_marcacao_vertice`, `tb_tipo_foto`, `tb_angulo_foto`                                                                                            |
| Pós-procedimento        | `tb_orientacao_pos_procedimento`, `tb_relato_acompanhamento`, `tb_relato_intercorrencia`, `tb_reacao_adversa`                                                                          |
| Referência clínica      | `tb_medicamento_catalogo`, `tb_principio_ativo`, `tb_classe_terapeutica`, `tb_alergia_catalogo`                                                                                        |
| Estoque                 | `tb_item_estoque`, `tb_lote_item_estoque`, `tb_movimentacao_estoque`, `tb_laboratorio`                                                                                                 |
| Eventos e rastro        | `tb_evento`, `tb_tipo_evento`, `tb_notificacao`, `tb_auditoria`                                                                                                                        |

A lista completa sai do próprio banco local:

```powershell
docker exec procedi-db psql -U postgres -d procedi_db -c "\dt public.tb_*"
```

## Convenções

### Identificadores e datas

- A chave primária leva o nome da tabela com sufixo `_id` (ex.: `paciente_id`).
- As colunas de instante são `timestamp with time zone`. Exceção entre as tabelas `tb_*`: `tb_perfil_acesso_permissao.atualizado_em`, sem fuso.
- A API grava em UTC (`hibernate...time_zone: UTC`). Regra de "hoje" e "agora" usa o fuso da clínica, por `ClinicaRelogio`.
- Há gatilho `fn_set_atualizado_em` em várias tabelas, não em todas. O serviço deve preencher `atualizado_em` explicitamente.

### Várias clínicas no mesmo banco

Cada dado de clínica carrega `organizacao_saude_id`, e toda consulta filtra por ele. Como não há RLS, o isolamento depende da aplicação e das chaves estrangeiras compostas, por exemplo `(organizacao_saude_id, paciente_id)`. Algumas vão além e amarram também o paciente: `tb_procedimento_feito` aponta para `tb_atendimento` por `(organizacao_saude_id, paciente_id, atendimento_id)`.

### Domínios

Valores enumeráveis ficam em tabelas (`tb_status_*`, `tb_tipo_*` e semelhantes), não em `enum`. Semente em migration usa `INSERT ... SELECT` pelo código, com `ON CONFLICT DO NOTHING`.

## Regras garantidas pelo banco

| Gatilho (função)                                                                   | Tabelas                              | Assunto, pelo nome                             |
| ---------------------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------- |
| `bloquear_mutacao_tb_auditoria`                                                    | `tb_auditoria`                       | impede alterar a auditoria                     |
| `fn_anamnese_gravada_imutavel`, `fn_termo_gravado_imutavel`                        | documentos gravados                  | imutabilidade                                  |
| `fn_validar_anamnese_assinatura`, `fn_validar_termo_assinatura`                    | assinaturas                          | validação                                      |
| `fn_validar_conflito_agenda`                                                       | `tb_agenda`                          | choque de horário                              |
| `fn_chk_origem_org`, `fn_chk_pergunta_pai_org`, `fn_chk_pergunta_pai_profundidade` | anamnese e perguntas                 | origem, clínica e profundidade da pergunta-mãe |
| `fn_anamnese_pergunta_sync_org`, `fn_resposta_preench_sync_org`                    | anamnese e respostas                 | sincronia da clínica                           |
| `fn_origem_declaracao_confirmado_em`                                               | alergias, medicamentos, antecedentes | data de confirmação                            |
| `fn_org_metodo_assinatura_sem_delete_padrao`                                       | `tb_organizacao_metodo_assinatura`   | protege o método padrão contra exclusão        |

## Cuidados para quem altera

- Nunca editar migration já aplicada nem mexer em `flyway_schema_history`. Mudança entra em migration nova, com aprovação.
- Todo tipo novo de aviso precisa de semente em `tb_tipo_evento` por migration; sem ela a API não sobe.
- Rotina agendada que grava usa `TravaRotina`: trava consultiva do Postgres presa à transação, para rodar em uma instância por vez.
- Testes de integração rodam só no banco local; `LocalDbGuard` aborta se o perfil for `dev` ou `prod` ou se o endereço for outro.
- Banco local recriado do zero deixa os perfis de acesso da clínica sem funções; é preciso rodar o script de correção.
