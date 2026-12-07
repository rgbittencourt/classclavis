# Changelog

## 0.40.1 - 2026-12-07

- reduz de cinco minutos para um minuto o cache das versões publicadas pelas aplicações;
- atualiza o catálogo de contingência do ClassTilpass para `0.15.3`;
- evita que o ClassAtrium permaneça exibindo uma versão anterior depois de uma publicação concluída.

## 0.40.0 - 2026-12-07

- cadastra o ClassTilpass `0.15.0` no catálogo oficial e no gateway de lançamentos;
- reconhece a capacidade `app.launch` e permite sessão própria validada para o ClassTilpass;
- adiciona a fonte automática de versão e o endereço de homologação no Render;
- sincroniza o ClassAtrium `0.20.0` pela migração `0043_classtilpass_gateway.sql`.

## 0.39.0 - 2026-12-06

- consulta automaticamente a versão publicada por cada aplicação do Ecossistema Class;
- devolve ao ClassAtrium a versão real, a fonte consultada e a indicação de atualização automática;
- executa as consultas em paralelo, com limite de tempo, cache de cinco minutos e fallback para a última versão do catálogo;
- prepara ClassGradus e ClassElenchos para atualização automática assim que suas publicações estiverem disponíveis;
- sincroniza o ClassAtrium `0.19.0` e a migração `0042_automatic_application_versions.sql`.

## 0.38.5 - 2026-12-06

- registra ClassAuthor `2.0.0` e sua compatibilidade com projetos da série `1.x`;
- sincroniza ClassAtrium `0.18.3` e o catálogo oficial pela migração `0041_classauthor_2_0_0.sql`;
- atualiza a continuidade e o Manual Completo `1.26.0`.

## 0.38.4 - 2026-12-05

- registra ClassAuthor `1.25.2` como interface principal de produção, sem rótulos de teste;
- sincroniza ClassAtrium `0.18.2` e o catálogo oficial pela migração `0040_classauthor_production_design.sql`;
- atualiza o estado de continuidade e a referência do Manual Completo `1.25.0`.

## 0.38.3 - 2026-12-05

- sincroniza o catálogo oficial com as portarias padronizadas de ClassAtelier `1.40.2`, ClassAcervo `1.9.1` e ClassPuente `0.12.1`;
- registra ClassAtrium `0.18.1`, que mantém atualizada a cópia local de contingência do catálogo.

## 0.38.2 - 2026-12-04

- sincroniza o catálogo oficial com ClassAtelier `1.40.1` e ClassAtrium `0.18.0`;
- registra a migração que impede os cards do ClassAtrium de voltarem a apresentar versões antigas.

## 0.38.1 - 2026-12-04

- sincroniza a versão exibida pela saúde pública, pela interface administrativa e pelo catálogo local com a rota de navegação entre ferramentas publicada na `0.38.0`.

## 0.38.0 - 2026-12-04

- acrescenta `POST /api/v1/application-launches`, que aceita a sessão válida de uma ferramenta de origem e revalida no servidor as licenças da origem e do destino;
- emite uma concessão curta exclusiva da ferramenta de destino e devolve somente a URL oficial cadastrada no ClassClavis;
- permite atalhos licenciados ClassAuthor → ClassAtelier, ClassAtelier → ClassAcervo e ClassAcervo → ClassAtelier, sem exigir retorno ao ClassAtrium;
- mantém a negativa por padrão: sem licença da ferramenta de destino, nenhuma URL autorizada nem concessão é emitida.

## 0.37.0 - 2026-12-04

- ativa a CAPA protegida do ClassAtelier `1.39.0`, com “Validando seu acesso…” antes do editor e portaria somente após uma negativa real;
- registra a retirada da exceção temporária no ClassAuthor `1.24.0`: figuras, slides, legendas e resumo de vídeo agora exigem a sessão licenciada do Atelier;
- sincroniza o catálogo do ClassAtrium `0.17.3` e acrescenta a migração `0034_classatelier_protected_cover.sql`.
- aplica a correção visual do ClassAtelier `1.39.1` e sincroniza o ClassAtrium `0.17.4` pela migração `0035_classatelier_logo_fix.sql`.

## 0.36.0 - 2026-12-04

- torna permanentes as sessões do proprietário no ClassAtrium, ClassClavis e nas aplicações que trocam a concessão de abertura por sessão própria;
- mantém temporárias somente as concessões técnicas descartáveis usadas na passagem entre aplicativos;
- persiste a sessão do proprietário no navegador, sem armazenar o texto da credencial humana permanente.

## 0.35.0 - 2026-12-04

- permite que o proprietário abra o ClassClavis pelo card do ClassAtrium sem informar outra chave;
- troca a concessão assinada `classclavis/app.launch` por uma sessão administrativa de oito horas somente depois de confirmar no servidor que a identidade é a proprietária ativa;
- remove a concessão do endereço e conserva o código temporário por e-mail apenas como recuperação para a abertura direta do ClassClavis;
- recusa a troca para identidades não proprietárias e mantém toda a auditoria da sessão.

## 0.34.2 - 2026-12-04

- autoriza explicitamente a origem oficial `https://classauthor.vercel.app` a trocar concessões de abertura por sessões próprias;
- mantém origens desconhecidas bloqueadas e acrescenta teste de regressão para a política CORS;
- corrige a abertura do ClassAuthor pelo card do ClassAtrium sem ampliar a licença nem permitir acesso direto.

## 0.34.1 - 2026-12-04

- impede a emissão repetida de credenciais permanentes para o proprietário;
- exige confirmação explícita para uma substituição excepcional e revoga as credenciais permanentes anteriores somente após a entrega da nova;
- esclarece que existe uma única credencial pessoal do Ecossistema Class, emitida pelo ClassClavis e utilizada na porta de entrada do ClassAtrium;
- diferencia a credencial permanente dos códigos temporários de confirmação administrativa e das sessões técnicas internas.

## 0.34.0 - 2026-12-04

- integra o ClassAuthor 1.23.0 ao lançamento protegido pelo ClassAtrium;
- exige sessão própria do ClassAuthor nas operações do estúdio e revalida a licença a cada operação;
- preserva quatro ações legadas do ClassAtelier até que a CAPA do editor transporte sua própria sessão, evitando interrupção do uso em produção;
- preserva `AULA_ACCESS_CODE` exclusivamente como autorização das chaves de IA do servidor, sem permitir que código ou chave própria substituam a licença;
- sincroniza o catálogo do ClassAtrium 0.16.5 e acrescenta a migração `0033_classauthor_protected_cover.sql`.

## 0.33.0 - 2026-12-04

- troca a concessão curta de lançamento por uma sessão de aplicação de até oito horas;
- revalida a sessão contra a licença vigente antes de operações protegidas;
- prepara o ClassAcervo 1.8.0 como segunda CAPA administrativa protegida;
- mantém páginas públicas de cursos e aulas fora da portaria administrativa.
- cria a referência canônica que explica duração, início, finalidade e término de códigos, sessões, concessões, licenças, retenção, RPO e RTO.

## 0.32.0 - 2026-12-04

- adiciona `POST /api/v1/application-grants/verify` para as CAPAS das ferramentas;
- revalida assinatura, prazo, público, capacidades reconhecidas e licença vigente;
- inaugura a proteção de entrada no ClassPuente, sem substituir a autorização adicional das operações sensíveis.

## 0.31.2 - 2026-12-03

- corrige o catálogo central para marcar ClassAtrium e ClassNotlibro como disponíveis;
- cadastra para o ClassAtrium o ícone, a versão, a descrição e o manual oficiais;
- remove os estados `pilot` que haviam ficado desatualizados nessas duas ferramentas.

## 0.31.1 - 2026-12-03

- torna permanente, sem vencimento por data, o código pessoal vinculado exclusivamente ao usuário proprietário;
- mantém o código armazenado somente como hash e permite sua revogação explícita;
- migra autorizações ativas do proprietário e exibe `Sem vencimento` na administração;
- preserva validade obrigatória para professores e todas as demais pessoas.

## 0.31.0 - 2026-12-03

- adiciona `POST /api/v1/app-launches` como corretor comum de lançamento do Ecossistema Class;
- recalcula a licença, seleciona a URL oficial cadastrada e emite concessão Ed25519 de cinco minutos;
- registra lançamentos autorizados na auditoria e nega aplicações não licenciadas;
- mantém explícito que origens públicas estáticas ainda exigem migração ou proteção própria para bloquear a URL direta.

## 0.30.0 - 2026-12-03

- adiciona expurgo real manual, autenticado e com confirmação literal, limitado a desafios de login encerrados há mais de 30 dias e sessões administrativas encerradas há mais de 90 dias;
- registra cada execução na auditoria e não apaga eventos de auditoria;
- mantém todas as demais categorias somente no relatório `dry-run`;
- exige exportação de segurança do D1 antes da execução em homologação.

## 0.29.2 - 2026-12-03

- inclui no relatório `dry-run` os identificadores de entrega de e-mail com prazo aprovado de 180 dias;
- continua retornando somente totais e sem modificar registros.

## 0.29.1 - 2026-12-03

- registra como aprovados para homologação os prazos técnicos exibidos pelo relatório de retenção;
- mantém o relatório em `dry-run`, sem rotina de exclusão automática;
- mantém identificadores do provedor de e-mail, cópias locais e compactação fora desta aprovação.

## 0.29.0 - 2026-12-03

- adiciona `GET /api/v1/retention/report`, protegido pela sessão do proprietário;
- calcula somente totais agregados e datas-limite, sem excluir ou modificar registros;
- distingue os prazos aprovados das categorias que não fazem parte do relatório;
- publica `retentionMode: dry-run` no endpoint de saúde.

Todas as mudanças relevantes seguem o Versionamento Semântico.

## [0.28.0] - 2026-12-03

### Adicionado

- revogação administrativa de concessões persistentes de atividade por endpoint autenticado;
- auditoria explícita de revogação e de cada revalidação recusada.

### Segurança

- revalidação distingue e bloqueia concessões inválidas, vencidas e revogadas;
- revogação exige sessão vigente do proprietário e não aceita a antiga chave fixa.

## [0.27.2] - 2026-12-03

### Corrigido

- emissão de autorização de atividade agora é idempotente por pessoa, aplicação, recurso e capacidade enquanto a concessão estiver ativa;
- recargas durante a configuração reutilizam o mesmo identificador e token, sem criar autorizações persistentes duplicadas;
- a reutilização recebe auditoria própria `activity_authorization_reused`.

## [0.27.1] - 2026-12-03

### Corrigido

- catálogo remoto passa a abrir a interface do ClassPuente em `/classpuente/public/`;
- botão do e-mail administrativo inclui o identificador do desafio e abre diretamente o campo do código;
- identificador do desafio é removido do endereço assim que a página o recupera;
- interface e servidor local exibem a mesma versão da API publicada.

## [0.27.0] - 2026-12-03

### Adicionado

- capacidade curta `activity.configure` exclusiva do ClassPuente;
- emissão da autorização persistente de atividade somente mediante concessão específica do ClassPuente;
- sincronização do catálogo com ClassAtrium `0.15.0`, ClassPuente `0.10.0` e ClassNotlibro `0.6.0`.

### Segurança

- a sessão ampla do ClassAtrium não pode emitir diretamente uma autorização persistente de atividade;
- o ClassPuente recebe somente uma concessão de cinco minutos e finalidade única;
- tentativa de usar a concessão do portal no endpoint de atividade é recusada.

## [0.26.0] - 2026-12-03

### Adicionado

- concessão persistente e revogável para uma atividade ClassNotlibro;
- revalidação pública servidor-a-servidor que recalcula a licença vigente no lançamento LTI;
- identificador estável da atividade e auditoria de emissão e verificação.

### Segurança

- o token da atividade é transportado no corpo da requisição e nunca em URL;
- revogação ou vencimento da licença impede novos lançamentos mesmo antes do vencimento do token assinado.

## [0.25.0] - 2026-12-03

### Adicionado

- concessões vinculadas ao identificador da atividade para recursos do ClassNotlibro;
- capacidades separadas para habilitação do caderno, indicadores do ClassSaga e evidências do ClassGradus;
- ClassGradus incluído no catálogo remoto como piloto.

### Segurança

- operações `notebook.*` exigem `resourceId` e não concedem acesso automático ao conteúdo privado do estudante.

## [0.24.1] - 2026-12-03

### Segurança

- capacidades emitidas passam a obedecer uma lista explícita por ferramenta;
- uma licença do ClassNotlibro não pode solicitar capacidades administrativas ou de relatório.

## [0.24.0] - 2026-12-03

### Adicionado

- decisão de autorização em tempo real por `POST /api/v1/authorizations/check`;
- concessão Ed25519 de cinco minutos, limitada à ferramenta e à capacidade solicitadas;
- auditoria de decisões permitidas e negadas para recursos internos.

### Segurança

- o servidor da ferramenta pode repetir a validação da licença sem receber chave administrativa;
- aplicação não licenciada recebe negativa explícita e nenhuma concessão assinada.

## [0.23.0] - 2026-12-03

### Adicionado

- solicitação de código administrativo pelo e-mail cadastrado do proprietário;
- e-mail administrativo com botão direto para abrir o ClassClavis e inserir o código;
- desafios de uso único com validade de dez minutos, limite de cinco tentativas e intervalo mínimo entre envios;
- sessões administrativas aleatórias de oito horas, persistidas somente como hash e revogadas no logout;
- auditoria de solicitação, envio, recusa, emissão e encerramento da sessão administrativa.

### Segurança

- a chave fixa da Cloudflare deixa de ser aceita pelo painel e deixa de ser devolvida como token de sessão;
- respostas para e-mails não reconhecidos não revelam se uma identidade existe;
- códigos anteriores pendentes são invalidados quando um novo desafio é criado.

## [0.22.1] - 2026-12-03

### Validado

- cadastro do Câmpus Sintético CSV na instituição controlada de homologação;
- importação CSV de um membro já existente, com `0` pessoas criadas, `1` atualizada e `0` rejeitadas;
- licença de câmpus comprovada no ClassAtrium com somente o ClassNotlibro;
- revogação da licença comprovada em nova sessão, mantendo a identidade e retornando zero ferramentas;
- trilha de auditoria confirmada para cadastro do câmpus, importação, emissão da licença, sessão e revogação.

### Documentado

- continuidade atualizada para autenticação real por e-mail ou SSO e proteção interna das ferramentas.

## [0.22.0] - 2026-12-03

### Adicionado

- código de entrada sem licença pessoal para identidades já cadastradas;
- autenticação neutra necessária para comprovar acesso institucional zero, herança por domínio e revogação.

### Alterado

- formulário do Atrium separa identificação da pessoa de ferramentas pessoais opcionais;
- e-mail sem concessão pessoal explica que o catálogo será definido pelas licenças vigentes.

### Configurado

- envio transacional ativado na homologação com chave Resend protegida e limitada a envio;
- remetente temporário `onboarding@resend.dev` e entrega obrigatória sincronizados no Wrangler;
- duas identidades distintas validadas ponta a ponta, com entrega na mesma caixa e catálogos diferentes no Atrium;
- ciclo institucional validado ponta a ponta com acesso inicial zero, herança de ClassPuente e ClassSaga por domínio e retirada em nova sessão após revogação;
- auditoria confirmada para emissão da licença, sessões do Atrium e revogação;
- documento de continuidade atualizado com as evidências e o próximo teste de licença de câmpus por CSV.

## [0.21.1] - 2026-12-02

### Documentado

- estado completo da homologação para continuidade em nova conversa ou máquina;
- decisões, inventário do banco, segurança, versões, testes e comandos de operação;
- pendência de ativação do Resend e roteiro dos testes reais;
- texto pronto para retomada sem depender do histórico desta conversa.

## [0.21.0] - 2026-12-02

### Adicionado

- entrega transacional de códigos pessoais por e-mail, com endereço de identidade separado do endereço de entrega para testes;
- registro do estado da entrega e do identificador do provedor;
- base remota reiniciada para testes reais, preservando somente proprietário, licença global e catálogo.

### Alterado

- pessoas com o mesmo e-mail podem ser distinguidas pelo nome durante a homologação;
- códigos deixam de ser devolvidos pela API quando a entrega real por e-mail está configurada.

## [0.20.0] - 2026-12-02

### Alterado

- instituições reconhecem pessoas exclusivamente pelos domínios de e-mail cadastrados;
- múltiplos domínios são obrigatórios e aceitos no cadastro e na edição;
- importação CSV foi removida do escopo institucional e mantida apenas para câmpus;
- ações de exclusão passaram a aparecer diretamente nas tabelas administrativas.

### Corrigido

- identidade do proprietário global restaurada para Prof. Rogério Bittencourt;
- herança de licença institucional passa a funcionar por domínio, sem exigir vínculo de câmpus.

## [0.19.0] - 2026-12-02

### Adicionado

- exclusão administrativa protegida para instituições, câmpus e pessoas;
- revogação automática das concessões vinculadas ao registro excluído;
- proteção permanente contra exclusão do proprietário global.

### Alterado

- instituições inteiras e câmpus específicos foram separados conceitual e visualmente;
- a tela institucional não apresenta mais câmpus como se fossem obrigatórios;
- importação institucional e licença institucional ganharam orientação explícita.

## [0.18.0] - 2026-12-02

### Adicionado

- edição e suspensão de instituições, câmpus e pessoas, com proteção absoluta do proprietário;
- importação CSV para instituição inteira ou câmpus específico;
- papéis em português no CSV e na interface, com compatibilidade retroativa;
- alteração de ferramentas e validade de acessos pessoais e licenças;
- desvinculação auditada de identidades externas;
- ações administrativas e situações explícitas em todas as tabelas.

### Segurança

- suspender instituição ou câmpus interrompe licenças herdadas sem apagar o histórico;
- convites compartilhados permanecem imutáveis: devem ser revogados e recriados a partir do modelo.

## [0.17.2] - 2026-12-02

### Corrigido

- versão do próprio ClassClavis sincronizada no catálogo e na API pública.

## [0.17.1] - 2026-12-02

### Corrigido

- emissão por câmpus agora mostra primeiro a instituição e filtra apenas seus câmpus;
- instituições exibem os nomes dos câmpus cadastrados, além da contagem;
- a licença técnica legada do proprietário deixou de aparecer como concessão com vencimento;
- recursos estáticos receberam versionamento de URL para evitar interface antiga em cache.

## [0.17.0] - 2026-12-02

### Adicionado

- domínios institucionais reconhecidos;
- cadastro e licenciamento por câmpus;
- importação de membros por CSV UTF-8, com resumo de validação;
- seleção opcional de câmpus nos convites;
- catálogo visual com logos oficiais e fichas detalhadas em modal.

### Segurança

- domínio de e-mail classifica o vínculo, mas não concede acesso sem convite, importação aprovada ou verificação confiável;
- listas importadas são limitadas e auditadas;
- licença de câmpus não alcança membros de outros câmpus.

## [0.16.0] - 2026-12-02

### Adicionado

- cadastro de instituições e primeiro câmpus;
- convites institucionais de uso único, com aceite, vínculo e revogação;
- licenças individuais e institucionais, com revogação;
- identidades externas opcionais e pseudonimizadas;
- documentação completa de fluxos, operações e restrições.

### Alterado

- proprietário global recebe acesso irrestrito sem depender de licença;
- e-mail oficial do proprietário registrado;
- todas as áreas do painel passam a explicar finalidade e efeito operacional;
- auditoria concentra instituições, convites, acessos, licenças, identidades e sessões.

## [0.15.0] - 2026-12-02

### Adicionado

- autorizações pessoais independentes de AVA, com código armazenado somente como hash;
- troca do código por sessão curta e assinada do ClassAtrium;
- criação, listagem e revogação de autorizações pela API administrativa;
- migração D1 para validade, revogação e registro do último uso.

### Segurança

- código pessoal retornado somente no momento da criação;
- concessões continuam limitadas ao público `classatrium` e ao escopo `portal:read`;
- eventos de autorização, uso, recusa e revogação registrados na auditoria.

## [0.14.0] - 2026-12-02

### Alterado

- capa de acesso do proprietário reconstruída a partir do padrão visual do ClassAuthor;
- hierarquia editorial, tipografia, escala, cores, formulário e responsividade normalizados;
- preservados o controle de sessão segura e o painel administrativo existente.

## [0.13.3] - 2026-12-02

### Alterado

- barra inferior alinhada integralmente ao padrão oficial do ClassAtelier.

## [0.13.2] - 2026-12-01

### Corrigido

- rodapé substituído pelo componente visual oficial do ClassAuthor e do ClassSaga;
- ajustados altura, margens, divisores, pesos tipográficos, cores, créditos, versão e comportamento responsivo;
- favicon substituído pelo ícone oficial em quadrado claro com cantos arredondados;
- acrescentadas descrições acessíveis para INOVALAB, GitHub e versionamento semântico.

## [0.13.1] - 2026-12-01

### Corrigido

- acesso publicado recebe formulário seguro para a sessão do proprietário;
- consultas administrativas essenciais passam a funcionar no Worker Cloudflare;
- tipografia, densidade e rodapé passam a seguir integralmente o padrão ClassAuthor.

## [0.13.0] - 2026-12-01

### Adicionado

- interface web do ClassClavis publicada na raiz do Worker de homologação;
- separação explícita entre o acesso humano à aplicação e o endpoint técnico de saúde.

### Alterado

- mensagens de acesso administrativo adequadas ao ambiente publicado.

## [0.12.0] - 2026-12-01

### Alterado

- interface passa a seguir o padrão integral do ClassAuthor;
- cabeçalho branco recebe assinatura compacta e positiva do ClassClavis;
- canvas, superfícies, tipografia, campos, botões e densidade adotam o padrão compartilhado;
- acesso direto ao Manual Completo do Ecossistema Class;
- versão do painel, API local, Worker e especificação sincronizada.

## [0.11.1] - 2026-12-01

### Corrigido

- identificador real do banco D1 gratuito de homologação;
- endereço público canônico do Worker;
- configuração explícita de `workers.dev` e desativação de URLs de prévia;
- diagnóstico de versão da API após a primeira publicação remota.

## [0.11.0] - 2026-12-01

### Adicionado

- alvo isolado de homologação para Cloudflare Workers;
- migração inicial para D1;
- licença inicial de homologação restrita ao proprietário;
- assinatura e verificação Ed25519 pelo Web Crypto;
- sessões e catálogo licenciado compatíveis com o ClassAtrium;
- configuração Wrangler e testes do Worker sem recursos remotos.

## [0.10.0] - 2026-12-01

### Adicionado

- chave Ed25519 persistente por `CLASSCLAVIS_SIGNING_KEY_B64`;
- identificador `kid` nas concessões assinadas;
- endpoint público `GET /api/v1/jwks` sem material privado;
- diagnóstico do modo e identificador da chave no health check;
- gerador local de chave e guia de preparação para hospedagem.

## [0.9.0] - 2026-12-01

### Adicionado

- sessões do ClassAtrium assinadas com Ed25519 e válidas por dez minutos;
- endpoint protegido `POST /api/v1/sessions/portal`;
- botão administrativo para abrir o portal sem compartilhar o token do proprietário;
- auditoria de emissão das concessões temporárias;
- validação de público e escopo no acesso a `GET /api/v1/me/apps`.

## [0.8.0] - 2026-12-01

### Adicionado

- projeção licenciada `GET /api/v1/me/apps` para o ClassAtrium;
- combinação de licenças individuais e institucionais válidas;
- CORS restrito e configurável para homologação local do portal;
- endereços oficiais das ferramentas já publicadas;
- testes da filtragem de aplicativos por concessão.

## [0.7.0] - 2026-12-01

### Adicionado

- catálogo local de provedores de identidade;
- Moodle IFSC cadastrado como provedor-piloto LTI 1.3;
- área administrativa de identidades externas;
- vínculo entre pessoa ativa e identificador fornecido pelo provedor;
- resolução local da identidade vinculada e atualização do último reconhecimento;
- eventos de vínculo e resolução na auditoria;
- contrato de API para provedores e identidades externas;
- testes de pseudonimização, resolução e ausência do identificador original nas respostas.

### Segurança

- o identificador externo é combinado com provedor e emissor antes do hash SHA-256;
- listas administrativas expõem somente uma impressão digital abreviada;
- nenhuma credencial Moodle, senha ou conteúdo pedagógico é armazenado.

## [0.6.0] - 2026-12-01

### Adicionado

- página pública local de aceitação de convite;
- links de convite com código no fragmento, removido da barra após a abertura;
- validação de código, prazo, estado e nome do convidado;
- criação transacional da pessoa e do vínculo institucional;
- auditoria de aceitações e recusas por expiração;
- proteção contra reutilização do convite;
- testes de uso único, expiração, persistência e aceitação sem token administrativo.

### Segurança

- o código bruto continua ausente do banco, que armazena somente seu hash SHA-256;
- aceitar um convite não cria sessão administrativa nem concede acesso global.

## [0.5.0] - 2026-12-01

### Adicionado

- área de pessoas e vínculos institucionais;
- criação de convites com código exibido uma única vez e armazenamento exclusivo do hash SHA-256;
- papéis de administrador institucional, gestor de câmpus, professor, estudante e auditor;
- emissão de licenças para uma pessoa específica;
- identificação do titular na listagem de licenças;
- eventos de convite e licenciamento individual na auditoria;
- testes de segurança do token de convite e do escopo individual.

### Corrigido

- reinicialização sobre bancos SQLite de versões anteriores sem apagar dados existentes.

## [0.4.0] - 2026-12-01

### Adicionado

- aplicação web executável de homologação, restrita a localhost;
- painel do proprietário com visão geral, instituições, aplicativos, licenças e auditoria;
- API HTTP local protegida por token administrativo temporário;
- banco SQLite inicializado pelo esquema oficial;
- dados iniciais do IFSC, Câmpus Florianópolis-Continente e catálogo do Ecossistema Class;
- emissão local de licença institucional com registro de auditoria;
- interface responsiva com a identidade oficial do ClassClavis;
- testes do repositório administrativo e da API local.

## [0.3.0] - 2026-12-01

### Adicionado

- modelo de dados administrativo para instituições, campi, grupos, usuários e vínculos;
- catálogo de aplicativos e funcionalidades do Ecossistema Class;
- licenças e concessões com escopo institucional, de campus, grupo ou pessoa;
- papéis de proprietário, administrador institucional, gestor de campus, professor, estudante e auditor;
- convites com token armazenado somente como hash;
- auditoria de decisões de acesso sem conteúdo privado de anotações;
- contrato OpenAPI inicial;
- estratégia de implantação em modo observação, piloto e aplicação efetiva;
- testes da matriz de autorização, inclusive acesso global exclusivo do proprietário.

## [0.2.0] - 2026-12-01

### Adicionado

- identidade visual oficial do ClassClavis em SVG e PNG;
- favicons, ícones PWA, Apple Touch Icon e imagem Open Graph;
- tokens oficiais de cores e tipografia;
- manual de aplicação e preservação da marca;
- marca oficial na documentação institucional e no README.

## [0.1.1] - 2026-12-01

### Corrigido

- teste de adulteração agora modifica inequivocamente um byte significativo da assinatura Base64URL, evitando resultado ambíguo nos bits de preenchimento.

## [0.1.0] - 2026-12-01

### Adicionado

- contrato JSON de licenças técnicas;
- validação de período, estado, aplicativo e recurso;
- concessões assinadas com Ed25519;
- testes de autorização, expiração e adulteração;
- minuta da licença jurídica Class 1.0;
- documentação inicial de arquitetura, integração, privacidade e manutenção.
