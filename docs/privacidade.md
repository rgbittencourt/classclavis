# Privacidade, segurança e auditoria

## Minimização

O ClassClavis registra somente o necessário para comprovar a autorização: licença, sujeito pseudonimizado, aplicativo, recurso, decisão, instante e motivo técnico.

## O que não deve ser registrado

- texto de post-its;
- comentários privados;
- conteúdo de escrita manuscrita;
- senha ou token Moodle completo;
- chave privada de assinatura;
- dados pessoais sem finalidade definida.

## Eventos mínimos

- `license_issued`;
- `grant_issued`;
- `access_allowed`;
- `access_denied`;
- `license_suspended`;
- `license_revoked`.

Políticas de retenção, descarte e atendimento a titulares devem ser aprovadas institucionalmente antes do uso em produção.
