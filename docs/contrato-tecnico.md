# Contrato técnico de licença

## Campos principais

| Campo | Finalidade |
| --- | --- |
| `licenseId` | Identificador imutável da licença. |
| `subjectId` | Pessoa, instituição ou instalação licenciada. |
| `apps` | Aplicativos autorizados. |
| `features` | Recursos autorizados em cada concessão. |
| `notBefore` e `expiresAt` | Janela de validade. |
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

Para o ClassNotlibro, a concessão representa a habilitação da atividade preparada por ClassAtelier, preservada por ClassAcervo e instalada por ClassPuente. ClassSaga e ClassGradus usam concessões próprias para indicadores e evidências explicitamente autorizadas. A identidade cotidiana do estudante continua sendo comprovada pelo LTI, e o conteúdo privado das anotações não é concedido automaticamente a consumidores posteriores.
