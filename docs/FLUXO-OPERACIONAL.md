# ClassClavis — fluxo operacional

## Responsabilidade

O ClassClavis controla **quem pode usar quais ferramentas e até quando**. Ele é independente de Moodle e de qualquer outro AVA. Não administra aulas, turmas pedagógicas, notas, avaliações, anotações ou relatórios de aprendizagem.

## Proprietário global

O Prof. Rogério Bittencourt (`rogerio.bittencourt@ifsc.edu.br`) é o único proprietário global. Esse papel:

- acessa todas as ferramentas cadastradas;
- administra instituições, pessoas, acessos, convites, licenças e identidades;
- possui uma licença global preservada, integral e sem vencimento prático;
- é o único papel autorizado a conceder ou revogar acessos.

## Instituições

Uma instituição é um agrupador administrativo. Cadastrá-la não concede acesso automaticamente.

Fluxo coletivo:

1. cadastrar a instituição e um ou mais domínios reconhecidos;
2. opcionalmente cadastrar câmpus, somente para limitar unidades;
3. emitir uma licença institucional escolhendo as ferramentas e a validade;
4. somente então as identidades ativas reconhecidas pelos domínios recebem essas ferramentas no ClassAtrium.

O cadastro de um câmpus não limita uma licença institucional. Se antes havia somente uma licença para o Câmpus Florianópolis–Continente e agora o acesso deve valer para todo o IFSC, emita uma nova licença de escopo **Instituição — IFSC** e revogue a antiga licença de câmpus. Os membros já vinculados ao câmpus também pertencem à instituição e passam a herdar a licença institucional.

Domínios como `ifsc.edu.br`, `aluno.ifsc.edu.br` ou `ifsul.edu.br` determinam o vínculo institucional. Não há importação de lista na instituição. A pessoa precisa primeiro possuir uma identidade autenticada no Ecossistema Class; depois, seu e-mail verificado é comparado com os domínios ativos.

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

Listas CSV existem somente para câmpus. Na importação de um câmpus, todas as pessoas válidas ficam vinculadas àquela unidade.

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

É o caminho mais simples para identificar uma pessoa no Atrium e, opcionalmente, liberar ferramentas pessoais sem exigir instituição. O proprietário informa nome, e-mail de identidade, e-mail de entrega, ferramentas e validade. Para uma pessoa já cadastrada, as ferramentas podem ficar vazias: o código autentica a identidade e o catálogo passa a depender somente das licenças vigentes. Para uma pessoa desconhecida, pelo menos uma ferramenta pessoal é obrigatória. O ClassClavis envia o código ao endereço de entrega quando o provedor transacional está ativo e armazena somente seu hash. Durante a homologação, várias identidades podem encaminhar códigos ao mesmo e-mail controlado pelo proprietário.

Exclusivamente para a identidade marcada como proprietária, o código pessoal não vence por data. A administração mostra **Sem vencimento**. O código permanece armazenado somente como hash e pode ser revogado a qualquer momento. Professores e todas as demais pessoas continuam obrigatoriamente sujeitos à data de validade.

### Se o proprietário perder o código permanente

1. abra o ClassClavis e solicite o código administrativo de uso único por e-mail;
2. confirme esse código dentro de dez minutos para abrir a sessão administrativa permanente do único proprietário;
3. em **Acessos ao Atrium**, prepare uma nova credencial para o mesmo e-mail do proprietário;
4. selecione todas as ferramentas; a data exibida no formulário é ignorada para a identidade proprietária;
5. marque a opção excepcional de substituição e confirme conscientemente a operação; o ClassClavis entrega a nova credencial e revoga automaticamente todas as credenciais permanentes anteriores somente depois da entrega bem-sucedida;
6. confirme que o novo registro aparece como **Sem vencimento**;
7. guarde a nova credencial: tentativas comuns de gerar outra serão recusadas e não a modificarão.

O ClassClavis não consegue recuperar o texto de uma credencial perdida, porque guarda apenas seu hash. A recuperação é, portanto, uma substituição controlada e excepcional. A nova credencial, a sessão do ClassAtrium e as sessões próprias das aplicações são permanentes exclusivamente para o proprietário. As sessões de outras pessoas continuam temporárias. O ClassAtrium nunca emite uma segunda credencial: ele utiliza a credencial do ClassClavis para consultar o catálogo autorizado.

Os tempos deste fluxo — código administrativo de 10 minutos, sessões permanentes do proprietário, sessão do Atrium de 10 minutos para as demais pessoas, concessão de abertura de 5 minutos e sessões próprias de até 8 horas para as demais pessoas — estão explicados, com início da contagem e efeito do vencimento, em [Prazos, validades e janelas de segurança](PRAZOS-E-VALIDADES.md).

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

Uma licença pode ser revogada. O proprietário global mantém uma licença integral, protegida e sem vencimento prático.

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

- **Instituições:** editar nome e múltiplos domínios; suspender, reativar ou excluir. Não importam listas.
- **Câmpus:** editar nome; suspender, reativar ou excluir; importar lista própria.
- **Pessoas:** corrigir nome e e-mail; alterar instituição, câmpus e papel; suspender, reativar ou excluir. O proprietário não pode ser alterado, suspenso nem excluído.
- **Convites:** usar como modelo, revogar e criar outro. Um convite já compartilhado não é alterado silenciosamente.
- **Acessos ao Atrium:** alterar ferramentas e validade ou revogar.
- **Identidades externas:** vincular ou desvincular. O conteúdo original do identificador nunca é exibido.
- **Licenças:** alterar ferramentas e validade ou revogar. O escopo não muda; para trocar pessoa, câmpus ou instituição, revogue e emita outra.

Suspensão preserva o cadastro para reativação. A exclusão administrativa revoga acessos e oculta o registro operacional; para manter integridade, segurança e prestação de contas, permanece somente a trilha mínima de auditoria. O cadastro do proprietário global é protegido de qualquer exclusão.
