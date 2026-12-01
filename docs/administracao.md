# Administração, escopos e papéis

## Princípio

O ClassClavis separa identidade, papel, escopo e licença. Ter um papel de professor não concede acesso administrativo; pertencer ao IFSC não concede acesso a todos os aplicativos.

## Papéis

| Papel | Escopo e responsabilidade |
| --- | --- |
| Proprietário | Acesso global exclusivo do Prof. Rogério Bittencourt. Emite e revoga licenças e define administradores. |
| Administrador institucional | Gerencia usuários e grupos da instituição somente quando autorizado pelo proprietário. |
| Gestor de campus | Gerencia vínculos dentro de um campus, sem emitir licença global. |
| Professor | Cria e publica os próprios materiais dentro das ferramentas liberadas. |
| Estudante | Acessa aulas, atividades e anotações próprias. |
| Auditor | Consulta relatórios e eventos autorizados, sem conteúdo privado das anotações. |

## Escopos

Uma autorização pode valer para todo o ecossistema, uma instituição, um campus, um grupo, uma pessoa ou uma sala. A decisão exige simultaneamente:

1. identidade ativa;
2. papel com a capacidade solicitada;
3. escopo correspondente ao contexto;
4. licença ativa e válida;
5. aplicativo e funcionalidade explicitamente autorizados.

## Futuro ClassAtrium

O ClassAtrium consumirá `GET /me/apps`. Ele apresentará somente os aplicativos resultantes da matriz de autorização, sem duplicar regras de acesso no portal.

## Convites na homologação local

Na versão 0.5.0, o proprietário pode preparar convites para uma instituição e um papel. O código bruto é exibido uma única vez; o banco armazena somente seu hash SHA-256. Nenhum e-mail é enviado automaticamente nesta fase.

Aceitar o convite, comprovar a identidade externa e criar o vínculo ativo serão etapas posteriores. Essa separação impede que um simples endereço de e-mail seja tratado como identidade verificada.

## Licenças individuais

Além do escopo institucional, o proprietário pode emitir uma licença para uma pessoa ativa. As concessões resultantes usam escopo `user` e não se propagam a outros membros da instituição.
