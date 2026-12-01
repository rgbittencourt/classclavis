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
