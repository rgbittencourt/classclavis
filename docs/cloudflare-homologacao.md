# Cloudflare Workers + D1 — homologação

## O que esta etapa entrega

A versão 0.11.0 acrescenta um alvo separado para Cloudflare Workers com:

- health check;
- JWKS público;
- emissão de sessão curta do ClassAtrium;
- validação Ed25519 no Worker;
- consulta das licenças no D1;
- CORS por lista explícita;
- migração inicial versionada.

As migrações criam uma licença exclusiva do proprietário para as ferramentas
já cadastradas. Ela serve somente à homologação, expira em 31 de dezembro de
2027 e não concede acesso a nenhum outro usuário.

O painel administrativo completo permanece no servidor local. O Worker ainda
não deve substituir o ClassClavis local nem ser chamado de produção.

## Preparação local

```sh
pnpm install
pnpm run key:generate
```

Copie `.dev.vars.example` para `.dev.vars` apenas no seu computador pessoal e
substitua os valores. `.dev.vars` é ignorado pelo Git.

## Banco local de desenvolvimento

```sh
pnpm run cf:d1:local
pnpm run cf:dev
```

O Wrangler mantém o D1 local dentro de `.wrangler/`, também ignorado pelo Git.

## Antes de criar recursos remotos

1. confirmar que a conta Cloudflare continuará no plano sem custo;
2. criar um banco D1 exclusivo de homologação;
3. substituir `SUBSTITUIR_APOS_CRIAR_D1` pelo identificador retornado;
4. cadastrar os segredos com `wrangler secret put`, nunca em `wrangler.jsonc`;
5. aplicar as migrações com `pnpm run cf:d1:remote`;
6. publicar primeiro em endereço de homologação, sem ligar Moodle ou alunos.

Nenhum desses passos remotos é executado automaticamente por este repositório.
