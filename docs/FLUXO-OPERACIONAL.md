# ClassClavis — fluxo operacional

## Responsabilidade

O ClassClavis controla **quem pode usar quais ferramentas e até quando**. Ele é independente de Moodle e de qualquer outro AVA. Não administra aulas, turmas pedagógicas, notas, avaliações, anotações ou relatórios de aprendizagem.

## Proprietário global

O Prof. Rogério Bittencourt (`rogerio.bittencourt@ifsc.edu.br`) é o único proprietário global. Esse papel:

- acessa todas as ferramentas cadastradas;
- administra instituições, pessoas, acessos, convites, licenças e identidades;
- não depende de convite, licença ou data de validade;
- é o único papel autorizado a conceder ou revogar acessos.

## Instituições

Uma instituição é um agrupador administrativo. Cadastrá-la não concede acesso automaticamente.

Fluxo coletivo:

1. cadastrar a instituição e, opcionalmente, seu primeiro câmpus;
2. convidar pessoas ou importar a lista institucional em CSV para que se tornem membros ativos;
3. emitir uma licença institucional escolhendo as ferramentas e a validade;
4. todos os membros ativos passam a receber essas ferramentas no ClassAtrium.

O cadastro de um câmpus não limita uma licença institucional. Se antes havia somente uma licença para o Câmpus Florianópolis–Continente e agora o acesso deve valer para todo o IFSC, emita uma nova licença de escopo **Instituição — IFSC** e revogue a antiga licença de câmpus. Os membros já vinculados ao câmpus também pertencem à instituição e passam a herdar a licença institucional.

Domínios como `ifsc.edu.br` ou `ifsul.edu.br` ajudam a classificar e validar o vínculo institucional. O domínio, sozinho, não prova a identidade: a concessão ocorre depois de convite aceito, importação aprovada pelo proprietário ou futura verificação de e-mail.

## Câmpus

Cada câmpus pertence a uma instituição e pode ter sua própria lista de docentes, estudantes e gestores. Uma licença de câmpus não alcança outros câmpus da mesma instituição.

A importação usa CSV UTF-8 com as colunas `nome,email,papel`. CSV foi escolhido por ser portátil, auditável, compatível com Excel/LibreOffice/Google Planilhas e por não carregar macros ou fórmulas. Arquivos XLSX devem ser salvos como **CSV UTF-8** antes da importação.

Papéis aceitos em português:

- `professor`;
- `estudante`;
- `gestor_campus`;
- `gestor_instituicao`;
- `auditor`.

Por compatibilidade, também são aceitos `teacher`, `student`, `campus_manager` e `institution_admin`.

Na importação institucional, o vínculo não recebe câmpus. Na importação de um câmpus, todas as pessoas válidas ficam vinculadas àquela unidade.

## Ferramentas

É o catálogo de aplicações que o ClassClavis pode autorizar. Uma ferramenta precisa estar ativa ou em piloto e ter endereço de abertura. O catálogo não concede acesso por si só.

## Pessoas

Mostra o proprietário global e as pessoas criadas por convite ou acesso ao Atrium. Uma pessoa pode receber acesso de três maneiras:

- acesso pessoal direto ao Atrium;
- licença individual;
- licença de uma instituição da qual seja membro ativo.

## Convites

O convite cria um vínculo entre e-mail, instituição e papel. O código é de uso único e possui prazo. Ao aceitá-lo, a pessoa é cadastrada e torna-se membro ativo. O convite não libera ferramentas sozinho.

## Acessos ao Atrium

É o caminho mais simples para liberar ferramentas a uma pessoa, sem exigir instituição. O proprietário informa nome, e-mail opcional, ferramentas e validade. O ClassClavis mostra o código uma única vez e armazena somente seu hash.

Ao informar o código no ClassAtrium:

1. o código e a validade são verificados;
2. uma concessão assinada com duração de dez minutos é emitida;
3. o Atrium apresenta somente as ferramentas autorizadas;
4. o último uso e a decisão de acesso são auditados.

## Identidades externas

São vínculos opcionais para reconhecer uma pessoa já cadastrada por um provedor externo, como OIDC ou LTI. Moodle é apenas uma possibilidade. O identificador original não é armazenado: somente um hash irreversível.

## Licenças

- **Individual:** libera as ferramentas escolhidas para uma pessoa até a validade.
- **Institucional:** libera as ferramentas para todos os membros ativos da instituição até a validade.
- **Câmpus:** libera somente para membros ativos vinculados ao câmpus escolhido.

Uma licença pode ser revogada. O proprietário global não precisa de licença.

## Auditoria

Registra data, evento, decisão, motivo e recurso relacionado a:

- cadastro de instituição;
- criação, aceite e revogação de convite;
- liberação, uso, recusa e revogação de acesso ao Atrium;
- emissão e revogação de licença;
- vínculo de identidade externa;
- emissão de sessão temporária.

A auditoria não armazena senhas, códigos em texto aberto, conteúdo pedagógico ou anotações.

## Restrições de segurança

- códigos pessoais e de convite são exibidos uma única vez;
- somente hashes são persistidos;
- sessões do Atrium são assinadas e temporárias;
- acesso revogado, vencido ou inexistente é recusado;
- apenas o proprietário global administra concessões;
- links diretos de ferramentas públicas não substituem proteção interna de recursos sensíveis.

## Operações administrativas

- **Instituições:** editar nome e domínios; suspender, reativar ou excluir; importar lista institucional.
- **Câmpus:** editar nome; suspender, reativar ou excluir; importar lista própria.
- **Pessoas:** corrigir nome e e-mail; alterar instituição, câmpus e papel; suspender, reativar ou excluir. O proprietário não pode ser alterado, suspenso nem excluído.
- **Convites:** usar como modelo, revogar e criar outro. Um convite já compartilhado não é alterado silenciosamente.
- **Acessos ao Atrium:** alterar ferramentas e validade ou revogar.
- **Identidades externas:** vincular ou desvincular. O conteúdo original do identificador nunca é exibido.
- **Licenças:** alterar ferramentas e validade ou revogar. O escopo não muda; para trocar pessoa, câmpus ou instituição, revogue e emita outra.

Suspensão preserva o cadastro para reativação. A exclusão administrativa revoga acessos e oculta o registro operacional; para manter integridade, segurança e prestação de contas, permanece somente a trilha mínima de auditoria. O cadastro do proprietário global é protegido de qualquer exclusão.
