# Preparação para hospedagem

## Estado da versão 0.31.1

O ClassClavis mantém a identidade criptográfica entre reinicializações e autentica o proprietário por código de e-mail de uso único. A implantação Cloudflare usa D1, segredo Ed25519 e Resend. Esta versão continua sendo homologação e ainda não deve ser tratada como produção.

## Segredos obrigatórios

| Variável | Finalidade |
| --- | --- |
| `CLASSCLAVIS_SIGNING_KEY_B64` | chave Ed25519 privada em PKCS#8, codificada em Base64 |
| `RESEND_API_KEY` | envio dos códigos de entrada e acessos pessoais |
| `CLASSCLAVIS_PUBLIC_URL` | origem HTTPS pública do ClassClavis |
| `CLASSATRIUM_URL` | endereço HTTPS oficial do ClassAtrium |
| `CLASSCLAVIS_ALLOWED_ORIGINS` | lista explícita de origens autorizadas, separadas por vírgula |

Gere uma chave com `npm run key:generate`. Copie o valor privado diretamente
para o cofre de segredos. Não crie arquivo `.env` em computador compartilhado,
não cole o valor em documentação e nunca o envie ao GitHub.

## Persistência

O arquivo SQLite permanece adequado ao laboratório local. A homologação publicada usa D1 com migrações versionadas. Antes da produção, a restauração e as cópias de segurança precisam ser testadas e documentadas.

## Critérios antes da produção

- autenticação institucional ou LTI validada no servidor;
- banco persistente com migrações e restauração testada;
- rotação de chaves e revogação de sessões;
- HTTPS obrigatório e origens CORS mínimas;
- política LGPD, retenção e descarte aprovada;
- monitoramento, alertas e trilha de auditoria protegida;
- revisão institucional e jurídica da licença e dos termos.
