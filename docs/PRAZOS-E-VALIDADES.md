# Prazos, validades e janelas de segurança

Este documento é a referência canônica dos tempos usados pelo ClassClavis e pelo gateway do Ecossistema Class. Os prazos não têm todos a mesma finalidade: alguns identificam uma pessoa, outros mantêm uma sessão aberta, outros autorizam uma aplicação e outros definem por quanto tempo dados administrativos são conservados.

## Resumo

| Parâmetro | Valor atual | Quando começa | Para que serve | Ao terminar |
| --- | --- | --- | --- | --- |
| Código administrativo enviado por e-mail | 10 minutos, uso único | quando o ClassClavis emite o e-mail | confirmar que quem está entrando no painel controla o e-mail do proprietário | o código é recusado; deve-se solicitar outro |
| Sessão administrativa do ClassClavis | 8 horas | depois da confirmação do código do e-mail | manter o painel administrativo aberto sem pedir um novo código em cada operação | a sessão é recusada e o proprietário autentica-se novamente |
| Código pessoal comum do ClassAtrium | até a data definida pelo proprietário | quando o acesso é criado | identificar a pessoa e localizar suas licenças | deixa de gerar novas sessões; também pode ser revogado antes da data |
| Código pessoal do proprietário | sem vencimento por data | quando é criado | identificar o proprietário no ClassAtrium | não vence automaticamente; continua revogável e pode ser substituído se for perdido |
| Sessão do ClassAtrium | 10 minutos | quando um código pessoal válido é trocado por uma concessão do portal | carregar o perfil e o catálogo e solicitar aberturas de ferramentas | o Atrium pede nova identificação; o código permanente continua válido |
| Concessão de abertura de uma ferramenta | 5 minutos | quando o usuário clica no card do Atrium | transportar com segurança a identidade, a ferramenta e a capacidade autorizada até a aplicação correta | a ferramenta recusa a concessão e exige nova abertura pelo Atrium |
| Handoff pendente do ClassPuente | até 10 minutos | quando uma abertura precisa passar pelo Atrium e depois retornar ao Puente | preservar apenas o destino pendente durante o redirecionamento | o destino pendente é apagado e o fluxo deve recomeçar |
| Sessão própria de uma aplicação protegida (ClassAcervo e ClassAuthor) | até 8 horas | quando a aplicação troca a concessão de 5 minutos por sua sessão | permitir trabalho prolongado sem reutilizar a concessão curta | a aplicação bloqueia operações e deve ser aberta novamente pelo Atrium |
| Cache de revalidação no ClassAcervo | no máximo 60 segundos para leituras; zero para alterações | após uma verificação bem-sucedida | evitar chamadas repetidas durante navegação de leitura | uma nova verificação é feita; toda alteração sempre força verificação imediata |
| Autorização persistente de uma atividade | data escolhida, com sugestão técnica inicial de 30 dias | quando o professor libera o recurso da atividade | registrar que uma capacidade, como `notebook.enable`, permanece autorizada para aquela atividade | a capacidade é recusada; o professor deve renovar a autorização |

## O que é permanente e o que não é

A credencial pessoal do proprietário é emitida e administrada exclusivamente pelo ClassClavis e é a única credencial humana do Ecossistema Class que não vence por data. O ClassAtrium não cria outra credencial: ele apenas recebe essa mesma credencial na porta de entrada e consulta o ClassClavis. Isso não significa manter todas as telas abertas para sempre. Ao usar a credencial permanente, o ClassClavis emite uma sessão curta do Atrium. Quando essa sessão termina, a mesma credencial permanente pode ser usada outra vez. A separação limita o impacto de uma aba abandonada, de um computador compartilhado ou de uma concessão capturada.

Uma tentativa comum de emitir novamente a credencial do proprietário é recusada e não altera a existente. Se a credencial for realmente perdida, a substituição exige uma marcação explícita e uma confirmação administrativa no ClassClavis. A nova credencial somente revoga as anteriores depois de sua entrega; depois disso ela permanece a única credencial permanente ativa.

“Sem vencimento” também não significa “irrevogável”. O ClassClavis armazena somente o hash da credencial. Se ela for perdida, o proprietário autenticado pelo e-mail administrativo pode executar a substituição excepcional; depois da entrega da nova credencial, o sistema revoga automaticamente todas as anteriores. Se houver suspeita de exposição, a substituição deve ser imediata.

## Por que existem 5, 10 e 60 minutos

- **5 minutos para abrir uma ferramenta:** tempo suficiente para o redirecionamento entre Atrium e aplicação, mas curto demais para servir como licença duradoura.
- **10 minutos para o código administrativo:** permite consultar o e-mail e digitar o código, limitando tentativas com um código antigo.
- **10 minutos para a sessão do Atrium:** o portal é um corredor de lançamento, não o local de trabalho prolongado.
- **10 minutos para o handoff do Puente:** cobre o redirecionamento de ida e volta sem guardar indefinidamente uma intenção de navegação.
- **60 segundos de cache no Acervo:** reduz verificações repetidas somente em leituras. Alterações nunca usam esse intervalo; elas revalidam imediatamente.

## Por que existem sessões de 8 horas

Oito horas representam uma jornada de trabalho contínua. A sessão administrativa e a sessão própria de uma aplicação não transformam a licença em uma licença de oito horas: durante a verificação, o ClassClavis continua consultando a situação atual da pessoa e da licença. Revogação e expiração da licença bloqueiam novas verificações e, nas operações sensíveis, interrompem o uso mesmo antes do fim nominal da sessão.

No ClassAuthor, a verificação ocorre no servidor em cada operação da API. O código de acesso de IA (`AULA_ACCESS_CODE`) não altera esse prazo: ele decide somente se as chaves de IA mantidas no servidor podem ser usadas. Uma chave própria de IA também não é licença e não dispensa a sessão do ClassClavis.

As sessões ficam em `sessionStorage`, portanto pertencem à aba e não são gravadas como credencial permanente no navegador. Fechar a aba normalmente elimina a cópia do cliente. O servidor guarda, quando aplicável, somente informação mínima ou hash.

## Licenças, códigos e autorizações de atividade

O proprietário escolhe a validade de licenças de professores, instituições e câmpus. Essa data controla o direito de uso e é diferente das sessões técnicas acima. Uma licença pode durar meses, enquanto cada abertura continua gerando concessões de minutos.

A autorização de atividade é mais estreita: vincula pessoa, aplicação, atividade e capacidade. O valor padrão técnico de 30 dias é apenas uma sugestão quando nenhuma data é informada; a interface operacional deve apresentar a data de forma explícita. Para um período letivo, a validade deve acompanhar a decisão pedagógica e nunca ultrapassar a licença que permite ao professor usar a ferramenta.

## Retenção, continuidade e recuperação

Estes tempos tratam de conservação e recuperação, não de login:

| Parâmetro | Valor aprovado | Significado prático |
| --- | --- | --- |
| Cadernos e eventos detalhados | período letivo + 365 dias | permanecem disponíveis durante a oferta e por mais um ano; depois entram no processo de expurgo |
| Auditoria | 18 meses | decisões de acesso e comprovantes mínimos permanecem tempo suficiente para investigação e prestação de contas |
| Backups | 90 dias | cópias mais antigas saem da janela normal de recuperação |
| RPO | 24 horas | no pior caso admitido, a restauração pode perder até um dia de alterações |
| RTO | até 2 dias úteis | prazo-alvo para restaurar o serviço após um incidente recuperável |
| Aviso de expurgo do caderno | 90 dias, reforçado nos últimos 30 | apenas comunica a proximidade da data; não antecipa nem executa o apagamento |
| Desafios administrativos encerrados | 30 dias | período de retenção após uso ou vencimento antes do expurgo manual |
| Sessões administrativas encerradas | 90 dias | período de retenção após revogação ou vencimento antes do expurgo manual |
| Demais registros revogados ou encerrados do Clavis | 180 dias, conforme a categoria | preservação para auditoria antes do expurgo manual aprovado |

Agregados efetivamente anonimizados podem permanecer depois do expurgo. Nenhum desses prazos ativa exclusão automática por si só: na homologação, o expurgo permanece manual, autenticado, confirmado e precedido de backup.

## Regra de alteração

Mudar um prazo exige atualizar, na mesma versão:

1. a constante ou regra no código;
2. os testes automatizados correspondentes;
3. este documento canônico;
4. o manual da aplicação afetada;
5. o manual completo do Ecossistema Class;
6. o changelog e o estado de continuidade.

Uma interface, um e-mail ou um manual não deve usar expressões vagas como “por algum tempo” ou “sessão temporária” quando o valor estiver definido tecnicamente.
