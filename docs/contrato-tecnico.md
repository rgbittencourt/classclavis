# Contrato técnico de licença

## Campos principais

| Campo | Finalidade |
| --- | --- |
| `licenseId` | Identificador imutável da licença. |
| `subjectId` | Pessoa, instituição ou instalação licenciada. |
| `apps` | Aplicativos autorizados. |
| `features` | Recursos autorizados em cada concessão. |
| `notBefore` e `expiresAt` | Janela de validade. |

O código pessoal do usuário proprietário é a única exceção: a autorização é marcada como permanente e não vence por data. O segredo continua armazenado apenas como hash e pode ser revogado. Todos os demais usuários exigem `expiresAt` futuro.

Os valores atuais, a semântica de `expiresAt` e a diferença entre validade de licença, concessão e sessão estão em [Prazos, validades e janelas de segurança](PRAZOS-E-VALIDADES.md).

### Validação na CAPA da aplicação

`POST /api/v1/application-grants/verify` recebe a concessão curta no cabeçalho `Authorization: Bearer`. O ClassClavis confere assinatura Ed25519, prazo, público, capacidades reconhecidas e se a licença da pessoa continua vigente. A resposta nunca devolve o token. Uma CAPA deve liberar a interface somente após `valid: true`; operações sensíveis continuam obrigadas a validar sua autorização específica no servidor.

Aplicações com uma jornada de trabalho maior podem trocar a concessão curta por uma sessão própria em `POST /api/v1/application-sessions`. A sessão dura no máximo oito horas, conserva o mesmo público e capacidades e fica somente em `sessionStorage`. `POST /api/v1/application-sessions/verify` revalida assinatura, prazo e licença vigente. O ClassAcervo exige essa verificação periodicamente e sempre antes de uma alteração no GitHub.
| `graceUntil` | Tolerância operacional opcional. |
| `status` | `active`, `suspended` ou `revoked`. |
| `issuer` | Emissor confiável. |

## Regras

- A licença é negada por padrão.
- Suspensão e revogação vencem qualquer permissão funcional.
- O aplicativo e o recurso precisam constar explicitamente.
- A concessão deve ter curta duração e ser assinada.
- O servidor deve repetir a autorização para operações sensíveis.

## Validação no servidor da ferramenta

O backend recebe a concessão curta do Atrium e consulta `POST /api/v1/authorizations/check` com `app`, `capability` e, opcionalmente, `resourceId`. O ClassClavis recalcula a licença vigente. Uma decisão permitida inclui uma nova concessão Ed25519 de cinco minutos cujo `aud` é somente a ferramenta solicitada e cujo `scope` contém somente a capacidade solicitada. Uma negativa nunca inclui token.

A ferramenta confere assinatura, `kid`, `aud`, `scope`, `nbf` e `exp` antes da operação sensível. O token não deve ser incluído em URL, log ou armazenamento persistente.

### Lançamento pelo ClassAtrium

`POST /api/v1/app-launches` recebe a sessão curta do Atrium e o par aplicação/capacidade. A resposta permitida contém a URL oficial cadastrada, uma concessão de cinco minutos e `gatewayMode: application-grant`. Uma aplicação não licenciada não recebe URL nem token. O fragmento usado na transição deve ser removido imediatamente pela ferramenta de destino. A concessão curta não deve ser persistida; somente a sessão própria derivada pode ficar em `sessionStorage`.

### Lançamento entre ferramentas

`POST /api/v1/application-launches` recebe a sessão própria da ferramenta que já está aberta. O ClassClavis primeiro confirma que essa sessão é autêntica e que a licença da ferramenta de origem continua ativa. Depois verifica, em tempo real, se a mesma pessoa possui licença para a ferramenta de destino. Somente com as duas verificações positivas devolve a URL oficial e uma concessão de cinco minutos destinada ao novo aplicativo.

Assim, um botão interno pode mostrar “Validando seu acesso…” e seguir diretamente para a outra ferramenta, sem obrigar o professor a voltar ao ClassAtrium. A sessão da origem nunca é reaproveitada como sessão do destino: o destino troca a concessão curta por sua própria sessão. Se a licença do destino não existir, nenhuma URL autorizada nem token é entregue, e a origem explica qual licença está faltando.

Para o ClassNotlibro, a concessão representa a habilitação da atividade preparada por ClassAtelier, preservada por ClassAcervo e instalada por ClassPuente. ClassSaga e ClassGradus usam concessões próprias para indicadores e evidências explicitamente autorizadas. A identidade cotidiana do estudante continua sendo comprovada pelo LTI, e o conteúdo privado das anotações não é concedido automaticamente a consumidores posteriores.

O ClassAtrium solicita uma concessão curta com público `classpuente` e capacidade `activity.configure`. A Extensão ClassPuente conserva essa concessão somente durante a sessão e, já dentro do formulário Moodle, chama `POST /activity-authorizations`. A resposta persistente não circula no endereço: a extensão inclui `class_activity_id` e `classclavis_grant` como parâmetros personalizados do LTI. O Moodle os entrega dentro do `id_token` assinado. No lançamento, o ClassNotlibro envia ambos pelo corpo de `POST /activity-authorizations/verify`; o ClassClavis confere assinatura, registro ativo e licença vigente. O token não integra a sessão do estudante nem o banco de anotações.

O proprietário pode revogar uma concessão ativa por `POST /activity-authorizations/{authorizationId}/revoke`. A revalidação retorna negativas distintas para token inválido, autorização vencida e autorização revogada, e todas as recusas ficam registradas na auditoria.
