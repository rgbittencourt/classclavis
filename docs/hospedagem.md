# Preparação para hospedagem

## Estado da versão 0.11.0

O ClassClavis já consegue manter a mesma identidade criptográfica entre
reinicializações, desde que a chave privada seja fornecida pelo cofre de
segredos da hospedagem. Esta versão ainda não deve ser tratada como produção:
o servidor HTTP e o SQLite continuam sendo a implantação local de homologação.

## Segredos obrigatórios

| Variável | Finalidade |
| --- | --- |
| `CLASSCLAVIS_OWNER_TOKEN` | acesso administrativo exclusivo do proprietário |
| `CLASSCLAVIS_SIGNING_KEY_B64` | chave Ed25519 privada em PKCS#8, codificada em Base64 |
| `CLASSCLAVIS_PUBLIC_URL` | origem HTTPS pública do ClassClavis |
| `CLASSATRIUM_URL` | endereço HTTPS oficial do ClassAtrium |
| `CLASSCLAVIS_ALLOWED_ORIGINS` | lista explícita de origens autorizadas, separadas por vírgula |

Gere uma chave com `npm run key:generate`. Copie o valor privado diretamente
para o cofre de segredos. Não crie arquivo `.env` em computador compartilhado,
não cole o valor em documentação e nunca o envie ao GitHub.

## Persistência

O arquivo SQLite é adequado ao laboratório local. Antes da hospedagem, é
necessário escolher armazenamento transacional persistente com cópias de
segurança. Plataformas serverless que apagam o sistema de arquivos entre
requisições não podem usar o arquivo SQLite atual como banco definitivo.

## Critérios antes da produção

- autenticação institucional ou LTI validada no servidor;
- banco persistente com migrações e restauração testada;
- rotação de chaves e revogação de sessões;
- HTTPS obrigatório e origens CORS mínimas;
- política LGPD, retenção e descarte aprovada;
- monitoramento, alertas e trilha de auditoria protegida;
- revisão institucional e jurídica da licença e dos termos.
