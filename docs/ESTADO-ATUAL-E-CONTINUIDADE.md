# Estado atual e continuidade do Ecossistema Class

**Registro de passagem:** 7 de dezembro de 2026
**Responsável:** Prof. Rogério Bittencourt · INOVALAB — IFSC
**Objetivo:** permitir a retomada integral do trabalho em uma nova conversa, máquina ou ambiente, sem depender do histórico anterior.

## 1. Estado publicado

| Componente | Versão | Endereço |
|---|---:|---|
| ClassClavis | `0.40.0` preparado | <https://classclavis-homologacao.rogerio-bittencourt-1a9.workers.dev/> |
| API ClassClavis | `0.40.0` preparada | <https://classclavis-homologacao.rogerio-bittencourt-1a9.workers.dev/api/v1/health> |
| ClassAtrium | `0.20.0` preparado | <https://rgbittencourt.github.io/classatrium/> |
| ClassTilpass | `0.15.0` preparado | <https://classtilpass-homologacao.onrender.com/> |
| ClassAuthor | `2.0.0` publicado | <https://classauthor.vercel.app/> |
| ClassAtelier | `1.40.2` publicado | <https://rgbittencourt.github.io/classatelier/> |
| ClassAcervo | `1.9.1` publicado | <https://rgbittencourt.github.io/classacervo/> |
| ClassPuente | `0.12.1` publicado | <https://rgbittencourt.github.io/classpuente/public/> |
| Extensão ClassPuente | `0.6.2` | download pelo ClassPuente |
| ClassNotlibro | `0.12.2` | <https://caderno-aula-lti-homologacao.vercel.app/> |
| Manual completo | `1.24.0` | <https://github.com/rgbittencourt/ecossistema-class-marcas/blob/main/docs/MANUAL-COMPLETO-ECOSSISTEMA-CLASS.md> |

### Publicação protegida mais recente

- ClassAuthor `1.23.0`: portaria pelo ClassAtrium, sessão própria na aba e validação da licença pelo servidor nas operações do estúdio, inclusive com chave própria de IA; rejeita servidores de autorização indicados por terceiros e preserva temporariamente somente quatro ações legadas do ClassAtelier até a CAPA dele receber sessão própria; `376/376` testes aprovados;
- ClassClavis `0.36.0`: torna permanentes as sessões do único proprietário no Atrium, no Clavis e nas aplicações protegidas, mantendo temporárias apenas as concessões descartáveis de passagem; `39/39` testes aprovados;
- ClassAtrium `0.17.0`: preserva a sessão do proprietário no navegador sem guardar o texto da credencial humana e mostra “Proprietário · acesso global permanente”; `17/17` testes aprovados;
- Worker `0.36.0` implantado com o identificador `1b692619-98fb-46eb-b660-79e70d06e8a7`.
- GitHub Pages do ClassAtrium `0.17.0` publicado e versão pública confirmada no navegador.
- ClassAuthor `1.23.2` corrige também a regra posterior de `studio-ui.css`: a capa fica presa à viewport com rolagem interna, o workspace conserva rolagem de segurança e a portaria não aparece durante uma validação bem-sucedida. A aba real autenticada confirmou viewport de 616 px, conteúdo de 710 px, `overflow-y:auto`, portaria removida e versão `1.23.2`; `377/377` testes aprovados. ClassAtrium `0.17.2` sincroniza o card.
- ClassAtelier `1.39.0` aplica o mesmo padrão de portaria: mostra “Validando seu acesso…” durante a confirmação, abre o editor quando autorizado e só explica a licença após uma negativa real. A concessão curta sai imediatamente do endereço, a sessão permanente do único proprietário fica neste navegador e as sessões comuns permanecem somente na aba. As quatro operações integradas com o ClassAuthor transportam a sessão do Atelier.
- ClassAuthor `1.24.0` remove a exceção temporária por origem: figuras, slides, legendas e resumo de vídeo exigem agora uma sessão válida destinada ao ClassAtelier. A suíte completa do Author passou em `378/378`; os testes do Atelier para licença passaram em `4/4`, além das `63` verificações do corretor. ClassAtrium `0.17.3` sincroniza os dois cards.
- ClassClavis `0.37.0` teve a migração remota `0034_classatelier_protected_cover.sql` aplicada e o Worker implantado com o identificador `2a3da526-b5b1-4894-9f02-5773d096bdf6`; saúde pública e ClassAtrium `0.17.3` confirmados após a publicação.
- ClassAtelier `1.39.1` corrige o caminho da marca exibida durante a validação; ClassAtrium `0.17.4` sincroniza o card e a migração `0035_classatelier_logo_fix.sql` atualiza o catálogo remoto.
- ClassClavis `0.38.0`, ClassAuthor `1.25.0`, ClassAtelier `1.40.0` e ClassAcervo `1.9.0` implantam a navegação licenciada direta entre aplicações: o aplicativo de origem pede ao Clavis uma concessão específica para o destino, sem obrigar a pessoa a voltar manualmente ao Atrium.
- ClassAtrium `0.18.0` passa a tratar o catálogo retornado pelo ClassClavis como fonte oficial das versões, endereços e estados dos cards; o arquivo local fica apenas como apoio visual. ClassAtelier `1.40.1` mantém a tela “Validando seu acesso…” visível por pelo menos 900 ms antes de abrir o ClassAcervo. ClassClavis `0.38.2` sincroniza as duas versões no catálogo central pela migração `0038_atrium_catalog_authority.sql`.
- As portarias de acesso sem licença de ClassAtelier `1.40.2`, ClassAcervo `1.9.1` e ClassPuente `0.12.1` seguem o padrão visual do ClassAuthor: somente cartão central, marca do aplicativo, fundo claro, botão coral e a mesma orientação de acesso pelo ClassAtrium. ClassAtrium `0.18.1` atualiza a contingência local e ClassClavis `0.38.3` registra as versões pela migração `0039_standard_access_gates.sql`.
- ClassAuthor `1.25.2` promove formalmente o redesenho do estúdio a interface principal de produção, remove as marcas “teste” e “nova proposta” e adota o subtítulo “estúdio de autoria pedagógica”. ClassAtrium `0.18.2`, ClassClavis `0.38.4` e a migração `0040_classauthor_production_design.sql` sincronizam o catálogo.
- ClassAuthor `2.0.0` identifica a nova geração da interface e mantém compatibilidade integral com projetos, rascunhos e backups da série `1.x`. ClassAtrium `0.18.3`, ClassClavis `0.38.5` e a migração `0041_classauthor_2_0_0.sql` publicam essa decisão no catálogo oficial.
- ClassAtrium `0.19.0` e ClassClavis `0.39.0` eliminam a atualização manual das versões nos cards. O ClassClavis consulta a versão publicada por cada aplicação, em paralelo, usa cache de cinco minutos e devolve a última versão conhecida se uma fonte estiver indisponível. O Atrium atualiza os cards na entrada e novamente a cada cinco minutos enquanto permanecer aberto.
- ClassTilpass `0.15.0`, ClassAtrium `0.20.0` e ClassClavis `0.40.0` preparam a entrada licenciada do novo aplicativo. O ClassTilpass troca a concessão `app.launch` por cookie próprio `HttpOnly`, mantém permanente a sessão do único proprietário e bloqueia a interface funcional quando a autorização não é confirmada. O card, a versão automática e a capacidade `classtilpass:app.launch` passam a integrar o catálogo central. O material do professor permanece no diretório local escolhido; a hospedagem processa apenas a cópia temporária necessária e a elimina ao finalizar o pacote.

Ao abrir qualquer ferramenta pelo ClassAtrium, a concessão assinada `app.launch` vale somente cinco minutos para realizar a passagem entre os dois aplicativos e é descartada logo depois. Para o Prof. Rogério Bittencourt, único proprietário, o Clavis troca essa mensagem técnica por uma sessão permanente: não existe encerramento automático no Atrium, no Clavis ou nas aplicações que já adotaram a sessão protegida. Os cinco minutos não são prazo de acesso. Todas as demais pessoas continuam sujeitas a licenças, revogação e sessões temporárias.

Repositórios oficiais: `rgbittencourt/classclavis`, `rgbittencourt/classatrium` e `rgbittencourt/ecossistema-class-marcas`. Todas as publicações usam Versionamento Semântico e possuem etiqueta Git correspondente.

### Relatório de retenção em simulação

O ClassClavis `0.29.1` está publicado com o endpoint administrativo `GET /api/v1/retention/report` em modo `dry-run`: o relatório informa somente datas-limite e totais agregados, não devolve registros individuais e não executa exclusões. Estão aprovados para homologação: auditoria por 18 meses, desafios de login por 30 dias, sessões administrativas por 90 dias e convites, autorizações de acesso, autorizações de atividade e licenças revogadas por 180 dias. Esta aprovação não ativa exclusão automática.

O ClassClavis `0.29.2` acrescenta ao relatório a contagem dos identificadores de entrega de e-mail com prazo aprovado de 180 dias. O ClassNotlibro `0.12.2` simula a retenção da cópia local por período letivo mais 365 dias e a compactação de marcações sincronizadas por 90 dias. Também mostra no painel pessoal, em linguagem simples, a data de encerramento, a data-limite e a informação de que nenhuma exclusão automática está ativa, e permite que o estudante exclua antecipadamente somente o próprio caderno da atividade autenticada, com confirmação literal e comprovante mínimo sem conteúdo privado. A exportação discente foi removida. Para o docente autenticado, oferece relatórios e simulações por atividade e consolidadas por curso; estudantes recebem `403` nas rotas docentes. As datas por atividade ficam em cadastro separado, alimentado exclusivamente pelo `period_end` recebido em lançamento LTI assinado.

O ClassClavis `0.31.0` preserva a primeira etapa manual do expurgo real da versão anterior: desafios de login encerrados há mais de 30 dias e sessões administrativas encerradas há mais de 90 dias. A operação exige sessão do proprietário, confirmação literal, backup anterior e gera auditoria. Todas as demais categorias continuam exclusivamente em `dry-run`; não existe agendamento automático.

## 2. Banco remoto e dados de homologação

O D1 `classclavis-homologacao` foi limpo depois de uma exportação de segurança. A base mínima preservada foi:

- `1` pessoa: Prof. Rogério Bittencourt, `rogerio.bittencourt@ifsc.edu.br`;
- `1` licença global do proprietário, ativa e sem vencimento operacional (`9999-12-31`);
- `8` ferramentas e `8` direitos vinculados à licença global;
- `0` instituições, câmpus, pessoas adicionais, acessos pessoais, convites, identidades externas e eventos antigos de teste.

Depois do saneamento, foram criados somente registros sintéticos controlados para os testes reais de e-mail e autorização. Permanecem a instituição `Instituição Sintética Sem Licença`, o `Câmpus Sintético CSV`, seu membro sintético, os acessos pessoais das duas identidades de e-mail e os respectivos eventos de auditoria. As licenças institucional e de câmpus usadas nos testes foram revogadas e não concedem ferramentas.

A cópia anterior ao saneamento está somente na máquina de desenvolvimento, fora do Git, em `.wrangler/backups/classclavis-before-real-data-20261202.sql`. Ela não deve ser publicada, pois contém dados administrativos antigos.

## 3. Decisões consolidadas

### Proprietário

O Prof. Rogério Bittencourt é o único proprietário global. Seu cadastro não pode ser editado, suspenso ou excluído pela interface. A licença preservada garante todas as oito ferramentas e não possui vencimento prático. Desde a versão `0.23.0`, o painel publicado não aceita chave administrativa fixa: envia um código de uso único ao e-mail cadastrado do proprietário e emite uma sessão permanente do único proprietário, persistida somente como hash.

### Instituições e câmpus

- cadastrar instituição ou domínios não concede ferramenta alguma;
- não existe importação de lista no escopo da instituição;
- a identidade é reconhecida institucionalmente pelo domínio do e-mail;
- somente licença institucional ativa, válida e com ferramentas escolhidas produz autorização;
- câmpus é opcional e serve para limitar uma autorização a determinada unidade;
- lista CSV e licença de câmpus pertencem somente ao escopo de câmpus;
- licença institucional alcança toda a instituição reconhecida, independentemente do câmpus.

Domínio é critério de autorização, não autenticação. A pessoa precisa primeiro possuir identidade conhecida e acesso válido.

Desde a versão `0.22.0`, uma pessoa já cadastrada pode receber um código de identificação sem ferramentas pessoais. Esse código autentica a identidade no Atrium, enquanto o catálogo continua sendo calculado exclusivamente pelas licenças vigentes. Para pessoas ainda desconhecidas, pelo menos uma ferramenta pessoal continua obrigatória.

### Pessoas de teste e e-mail

O formulário separa o **e-mail de identidade**, usado para domínio e licenças, do **e-mail de entrega**, usado apenas para receber o código. Várias pessoas diferentes podem usar identidades distintas e encaminhar todos os códigos para `rogerio.bittencourt@ifsc.edu.br`. Os usuários são distinguidos por identificador interno e nome, não pelo e-mail de entrega. Em produção, normalmente os dois endereços serão iguais.

### ClassAtrium

O ClassAtrium não apresenta catálogo demonstrativo. Sem código válido e concessão assinada:

- nenhuma ferramenta é mostrada;
- o botão de abertura permanece bloqueado;
- o visitante vê somente a capa e o formulário;
- `#ferramentas` digitado manualmente não contorna a proteção.

Após a validação, `/api/v1/me/apps` retorna somente ferramentas abrangidas por licenças ativas.

## 4. Segurança implementada

- login do proprietário por código de e-mail de uso único, válido por dez minutos;
- limite de cinco tentativas, resposta sem enumeração de e-mail e recuperação do desafio pendente sem novo envio;
- sessão administrativa permanente e exclusiva do proprietário, armazenada somente como hash e encerrada apenas por ação deliberada ou resposta excepcional a incidente;
- decisão de recurso recalculada no servidor, com concessão Ed25519 de cinco minutos limitada à ferramenta e capacidade;
- atividades ClassNotlibro recebem concessão própria emitida somente após uma concessão curta `activity.configure` do ClassPuente; ClassSaga e ClassGradus usam capacidades separadas para indicadores e evidências autorizadas;
- códigos armazenados somente como hash SHA-256;
- sessão do Atrium assinada com Ed25519: permanente para o proprietário e válida por dez minutos para as demais pessoas;
- segredos fora do Git;
- validação de licença no servidor e CORS restrito ao ClassAtrium;
- auditoria de emissões, recusas, usos e revogações;
- exclusão administrativa revoga concessões e preserva trilha mínima;
- proprietário protegido contra exclusão.

## 5. Envio de e-mail: ativado em homologação

O envio transacional pelo Resend foi ativado em 3 de dezembro de 2026. A chave está armazenada somente como segredo protegido `RESEND_API_KEY` no Worker de produção da homologação, com permissão limitada a envio. O endpoint de saúde confirmou `emailDeliveryMode: "configured"`.

Durante a homologação, o remetente autorizado é `ClassClavis <onboarding@resend.dev>` e a entrega é obrigatória (`EMAIL_DELIVERY_REQUIRED=true`). Antes da produção, verificar um domínio próprio e substituir esse remetente. Nunca registrar a chave em conversas, arquivos locais ou Git.

Em 3 de dezembro de 2026, o painel do Resend confirmou que não há domínio cadastrado e a conta Cloudflare confirmou que não há zona DNS sob controle do projeto. A verificação foi adiada até que exista um domínio próprio; `ifsc.edu.br` somente poderá ser usado com participação da equipe institucional responsável pelo DNS. Não é necessário adquirir um domínio durante a homologação.

A migração `0013_transactional_email.sql` já foi aplicada e registra e-mail de entrega, situação (`pending`, `preview`, `sent` ou `failed`), data de envio e identificador da mensagem. Variáveis: segredo `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` e `EMAIL_DELIVERY_REQUIRED`.

Ativação concluída:

1. conta Resend criada com a identidade IFSC;
2. chave com permissão somente de envio configurada como segredo protegido `RESEND_API_KEY`;
3. remetente temporário `onboarding@resend.dev` configurado;
4. `EMAIL_DELIVERY_REQUIRED=true` implantado;
5. endpoint de saúde confirmou o provedor configurado.

Validação ponta a ponta concluída em 3 de dezembro de 2026:

1. uma identidade sintética para **Pessoa Teste ClassAcervo** recebeu o código na caixa controlada pelo proprietário e visualizou somente o ClassAcervo;
2. outra identidade sintética para **Pessoa Teste Autoria** recebeu o código na mesma caixa de entrega e visualizou somente ClassAtelier e ClassAuthor;
3. os dois e-mails chegaram pelo remetente `ClassClavis <onboarding@resend.dev>`;
4. a auditoria registrou autorização, envio transacional e emissão de sessão do Atrium;
5. os códigos não foram devolvidos pela API administrativa e foram armazenados somente como hash.

## 6. Verificações concluídas

- ClassClavis `0.35.0`: `39/39` testes aprovados, inclusive a troca da concessão `app.launch` do Atrium por sessão administrativa do proprietário;
- ClassAtrium `0.16.8`: `16/16` testes;
- ClassAcervo `1.8.0`: `4/4` testes da sessão protegida;
- ClassPuente `0.12.0`: `26/26` testes;
- ClassNotlibro `0.12.2`: `22/22` testes;
- API `0.31.2` publicada com corretor de lançamento comum e código pessoal permanente exclusivo do proprietário; a `0.32.0` acrescenta a revalidação das concessões pelas CAPAS;
- ClassAtrium `0.16.2` publicado solicitando URL oficial e concessão curta em todos os cards; a `0.16.3` sincroniza o catálogo protegido;
- ClassPuente `0.12.0` publicado como primeira CAPA protegida: link direto mostra somente a portaria, a interface exige licença vigente e o encaminhamento de uma aula do ClassAcervo é preservado por no máximo dez minutos durante a passagem pelo ClassAtrium;
- versões ClassClavis `0.32.0`, ClassAtrium `0.16.3`, ClassPuente `0.12.0` e Manual `1.21.0` publicadas em 4 de dezembro de 2026; migração `0031_classpuente_protected_cover.sql` aplicada e Worker implantado com o identificador `1d860009-4db8-495b-9b75-505f4ecd7024`;
- versões ClassClavis `0.33.0`, ClassAtrium `0.16.4`, ClassAcervo `1.8.0` e Manual `1.22.0` publicadas em 4 de dezembro de 2026; migração `0032_classacervo_protected_cover.sql` aplicada e Worker implantado com o identificador `bcf54227-8eb9-4a12-9cd5-3b5c27ac545b`;
- versões ClassAuthor `1.23.0`, ClassClavis `0.34.0` e ClassAtrium `0.16.5` publicadas em 4 de dezembro de 2026; migração `0033_classauthor_protected_cover.sql` aplicada e Worker implantado com o identificador `6f1d3941-611e-4ffe-b9fa-3c106db59583`;
- correção ClassClavis `0.34.1` e ClassAtrium `0.16.6` publicada em 4 de dezembro de 2026: existe uma única credencial humana permanente do proprietário, emitida pelo ClassClavis e usada na porta do Atrium; emissões comuns posteriores são recusadas, a substituição exige confirmação excepcional e as credenciais anteriores são revogadas somente após a entrega da nova;
- correção ClassClavis `0.34.2` e ClassAtrium `0.16.7` publicada em 4 de dezembro de 2026: a origem oficial `classauthor.vercel.app` pode trocar a concessão curta por sessão própria, enquanto origens desconhecidas continuam bloqueadas; a validação positiva confirmou a identificação do proprietário, as nove ferramentas, a remoção da concessão do endereço e a abertura da tela funcional do ClassAuthor `1.23.0`;
- versões ClassClavis `0.35.0` e ClassAtrium `0.16.8` publicadas em 4 de dezembro de 2026: o card do ClassClavis troca a concessão assinada de cinco minutos por sessão administrativa própria de oito horas, sem solicitar uma segunda chave; validação positiva no navegador confirmou “Proprietário autenticado”, acesso global sem vencimento, remoção da concessão do endereço e painel funcional `0.35.0`;
- novo código permanente do proprietário validado no ClassAtrium com as nove ferramentas; abertura do ClassAcervo pelo card criou sessão própria e removeu a concessão do endereço; link direto mostrou somente a portaria protegida;
- revogação do ClassAcervo validada de ponta a ponta com a identidade controlada **Pessoa Teste Revogação ClassAcervo**: antes da revogação, o Atrium mostrou exclusivamente o ClassAcervo e a CAPA abriu; depois, o acesso ficou `REVOGADO` e a recarga da sessão já emitida mostrou “Sua licença do ClassAcervo foi revogada ou encerrada”, sem alterar o código permanente do proprietário;
- preservação das páginas públicas confirmada com resposta HTTP `200` no índice real <https://rgbittencourt.github.io/Oceanografia_por_Satelites/Professor/> e na aula <https://rgbittencourt.github.io/Oceanografia_por_Satelites/Professor/aula-01.html>; a raiz do repositório responde `404` e não deve ser usada como endereço de curso;
- validação pública confirmou a saúde `0.32.0`, a portaria visível do ClassPuente `0.12.0`, o catálogo `0.16.3`, o Manual `1.21.0` e resposta `401 invalid_application_grant` para uma concessão inválida;
- validação positiva no navegador concluída com o acesso permanente do proprietário: o ClassAtrium exibiu o catálogo global, lançou uma concessão `activity.configure` e o ClassPuente liberou a interface completa; uma nova aba aberta pelo endereço direto exibiu somente a portaria e não liberou as funções de integração;
- revogação validada de ponta a ponta com a identidade controlada **Pessoa Teste Revogação ClassPuente**: antes da revogação, o ClassAtrium mostrou exclusivamente o ClassPuente e a CAPA foi liberada; depois da revogação, o acesso e sua licença ficaram `REVOGADO`, o ClassAtrium abriu sem ferramentas e o ClassPuente voltou à portaria; a auditoria registrou `access_revoked` às 11:26 de 4 de dezembro de 2026, sem alterar o acesso permanente do proprietário;
- ClassPuente `0.11.2` e Extensão `0.6.2` duplicam com segurança uma atividade-modelo LTI oculta, migram atividades legadas sem substituir parâmetros existentes ou inserir tokens em URLs e gravam `period_end` somente nos parâmetros personalizados da atividade ClassNotlibro; a correção `0.6.2` lê a data antes de fechar o modal;
- fluxo novo validado no curso-laboratório com a atividade oculta `144412`: nome, conteúdo, abertura em nova janela, autorização ClassClavis e `period_end=2026-12-20` foram conferidos; o lançamento LTI foi aceito, o relatório autenticado calculou a retenção até `2027-12-20`, permaneceu em `dry-run` e executou zero exclusões; o curso de produção não foi acessado;
- o painel pessoal do ClassNotlibro `0.8.0` mostrou: “Prazo deste caderno: até 20/12/2027 (365 dias após o encerramento do período letivo em 20/12/2026). Nenhuma exclusão automática está ativa.”;
- a exclusão individual foi validada de ponta a ponta na atividade oculta `144412`: exigiu a frase literal `EXCLUIR MEU CADERNO`, mostrou a confirmação de sucesso, zerou os três contadores de conteúdo e continuou zerada após recarregar a atividade; o comprovante mínimo permanece por 18 meses sem texto, post-it, desenho ou token privado;
- o ClassNotlibro `0.9.0` foi publicado e o endpoint de saúde confirmou a nova versão com Supabase ativo, emissor Moodle validado e autorização de atividade preparada; testes cobrem o aviso de 90 dias, o reforço de 30 dias e a permanência da exclusão automática desativada;
- a simulação administrativa do ClassNotlibro `0.10.0` foi validada na atividade oculta `144412`, curso-laboratório `2695`, recurso LTI `447`: situação dentro do prazo até `2027-12-20`, zero cadernos elegíveis, `dry-run` e zero remoções; a página exibiu somente totais e os requisitos para uma futura operação real;
- o cadastro persistente do ClassNotlibro `0.11.0` foi validado após novo lançamento da atividade oculta `144412`: recurso LTI `447`, identificador estável `classnotlibro:1296e8dc-e2c2-4b06-86b8-68e4c7736980`, fim do período `2026-12-20`, data-limite `2027-12-20` e origem `LTI assinado`; a listagem não oferece edição nem exclusão;
- a simulação consolidada do ClassNotlibro `0.12.1` foi validada no curso-laboratório: oito atividades encontradas, sete atividades legadas sem data oficial, recurso `447` dentro do prazo até `2027-12-20`, zero atividades e cadernos elegíveis e zero remoções; a correção `0.12.1` excluiu da contagem o registro técnico do cadastro de datas;
- a Extensão ClassPuente `0.6.2` acrescentou `period_end=2026-12-20` à atividade oculta `141901` sem alterar nome nem autorização; o novo lançamento LTI registrou o recurso `430` com origem assinada e prazo até `2027-12-20`, reduzindo de sete para seis as atividades sem data oficial, com zero elegíveis e zero remoções;
- após autorização explícita, as seis atividades restantes do curso-laboratório (`141907`, `141908`, `141909`, `141910`, `141911` e `144396`) foram migradas com a mesma data; o cadastro passou a conter os oito recursos `430`–`435`, `446` e `447`, todos com origem LTI assinada e prazo até `2027-12-20`; a simulação consolidada confirmou zero atividades sem data oficial, zero elegíveis e zero remoções;
- a exportação JSON chegou a ser validada na atividade oculta `144412`, mas foi posteriormente removida no ClassNotlibro `0.12.2` por decisão de produto: o estudante apenas usa o caderno incorporado e não acessa exportação nem relatórios;
- backup remoto anterior ao expurgo salvo fora do Git em `.wrangler/backups/classclavis-before-retention-purge-stage1-20261203.sql`;
- primeira etapa do expurgo real executada em homologação em 3 de dezembro de 2026: havia zero desafios e zero sessões elegíveis, portanto nenhum registro foi excluído e a auditoria foi preservada;
- devido ao retorno tardio do navegador, a confirmação pelo painel e a verificação operacional direta produziram dois eventos `retention_purge_completed`, ambos fiéis, com `challenges=0,sessions=0`; os eventos foram preservados e não representam exclusão duplicada;
- atividade `144396` criada oculta no curso-laboratório, lançada como professor e vinculada à aula atual do ClassAtelier sobre fundamentos de radar;
- escrita, recarga, persistência e exclusão de um post-it do ClassNotlibro comprovadas; o caderno voltou ao contador zero após a limpeza;
- autorização persistente de atividade idempotente: solicitações repetidas reutilizam o mesmo identificador e token ativos;
- ClassNotlibro `0.6.1` revalida a concessão no lançamento LTI, bloqueia decisões negativas e mantém atividades antigas em `legacy_unverified`;
- token deliberadamente inválido recusado pela API pública com `invalid_activity_grant`;
- vencimento temporário e reversível da autorização usada pela atividade `144396` bloqueou um novo lançamento LTI no Moodle;
- revogação temporária e reversível da mesma autorização também bloqueou o lançamento; após a restauração, a atividade voltou a carregar normalmente em `0.6.1`;
- atividade legada oculta `141901` migrada no curso-laboratório com o identificador estável `classnotlibro:moodle-ifsc-edu-br:cm-141901`; o ClassPuente acrescentou somente `class_activity_id` e `classclavis_grant`, o Moodle preservou a atividade oculta, o ClassNotlibro abriu incorporado e a auditoria registrou `activity authorization issued` e `activity authorization verified`;
- o curso de produção `PCT0111` não foi acessado durante a migração da atividade legada;
- dois registros duplicados históricos, emitidos antes da idempotência, foram revogados; somente a autorização realmente usada pela atividade `144396` permanece ativa;
- envio real pelo Resend observado em duas identidades diferentes com a mesma caixa de entrega;
- filtragem do Atrium comprovada com conjuntos de uma e duas ferramentas;
- identidade institucional conhecida autenticada sem licença pessoal e com acesso inicial zero;
- licença institucional comprovada por domínio com exatamente ClassPuente e ClassSaga;
- revogação comprovada: uma nova sessão manteve a identidade e retornou zero ferramentas;
- emissão, sessões e revogação registradas na auditoria;
- CSV de câmpus comprovado com `0` pessoas criadas, `1` atualizada e `0` rejeitadas;
- licença de câmpus comprovada com somente ClassNotlibro para o membro importado;
- revogação da licença de câmpus comprovada em nova sessão com catálogo vazio;
- login real do proprietário comprovado com código recebido no e-mail IFSC;
- mensagem administrativa contém o código e um botão direto para abrir o ClassClavis;
- painel rejeitou a antiga chave fixa e a auditoria registrou solicitação, envio e sessão administrativa;
- D1 remoto limpo e migrações aplicadas;
- código, changelogs, documentação e etiquetas publicados.

## 7. Matriz das dez ferramentas e próximos passos

O critério “cada ferramenta validando autorização no servidor” acompanha as dez ferramentas do Ecossistema Class, respeitando o estágio real de cada uma:

| Ferramenta | Situação da autorização | Continuidade |
| --- | --- | --- |
| ClassClavis | **em produção**; núcleo servidor de identidade, licença, concessão e auditoria | manter como fonte única da decisão |
| ClassAtrium | **em produção**; catálogo e sessão recalculados no ClassClavis | manter a entrega apenas das ferramentas autorizadas |
| ClassPuente | **em produção**; concessão curta `activity.configure` e autorização persistente de atividade implantadas | ampliar somente quando outra integração Moodle exigir |
| ClassNotlibro | **em produção**; autorização de atividade revalidada no servidor em cada lançamento LTI | manter retenção e expurgo nos limites aprovados |
| ClassSaga | **início da implementação**; contrato `0.8.1` aprovado para piloto exclusivamente docente, sem coleta real | implementar testes sintéticos e homologar o backend antes de definir qualquer ingestão |
| ClassGradus | **início da implementação**; projeto definido, sem coleta neste fluxo | definir contrato de evidências antes de implementar autorização |
| ClassAuthor | **em produção**; proteção `1.23.0` publicada, abertura positiva pelo Atrium validada e sessão própria confirmada | quatro ações legadas do ClassAtelier continuam como exceção até a próxima CAPA |
| ClassAtelier | **em produção**; validação servidor ainda não evidenciada neste roteiro | mapear publicação e oferta do ClassNotlibro; qualquer alteração exige autorização específica |
| ClassAcervo | **em produção**; CAPA `1.8.0`, sessão de até oito horas, revogação e separação das páginas públicas validadas | manter a revalidação nas operações e não colocar páginas pedagógicas públicas atrás da portaria administrativa |
| ClassElenchos | **em produção**; integração servidor ainda não evidenciada neste roteiro | mapear a fronteira atual e a futura integração com ClassGradus |

A conclusão da retenção no curso-laboratório não encerra o Ecossistema Class. Ela encerra somente essa etapa do ClassNotlibro. Oito ferramentas já estão em produção; ClassSaga e ClassGradus permanecem no início da implementação. A evolução segue ferramenta por ferramenta, sem declarar como operacional o que ainda é contrato, preparação local ou conceito.

### Próximos passos imediatos

1. publicar o ClassTilpass `0.15.0`, criar o serviço de homologação no Render e validar o lançamento real pelo ClassAtrium;
2. manter a tabela canônica de prazos sincronizada com código, testes e manuais;
3. manter convites, autorizações, licenças revogadas, identificadores de entrega e eventos de auditoria somente em `dry-run`; qualquer nova categoria de expurgo exige outra autorização explícita e novo backup;
4. verificar domínio próprio no Resend e substituir `onboarding@resend.dev` quando o projeto possuir uma zona DNS controlada;
5. avaliar SSO institucional como evolução futura, sem reintroduzir uma chave administrativa fixa.

## 8. Comandos de operação

```powershell
node --test
wrangler d1 migrations apply classclavis-homologacao --remote
wrangler deploy
wrangler secret put RESEND_API_KEY
```

O `CLASSCLAVIS_OWNER_TOKEN` permanece apenas no servidor local de desenvolvimento. O Worker publicado não lê esse segredo. Nunca imprimir ou versionar `CLASSCLAVIS_SIGNING_KEY_B64`, `RESEND_API_KEY` ou qualquer segredo local.

## 9. Texto pronto para uma nova conversa

> Continue a implementação do Ecossistema Class a partir da documentação oficial. Leia primeiro `docs/ESTADO-ATUAL-E-CONTINUIDADE.md`, `docs/FLUXO-OPERACIONAL.md` e `docs/PRAZOS-E-VALIDADES.md` no repositório `rgbittencourt/classclavis`, depois o Manual Completo, a referência de design do ClassAuthor e a política vigente em `rgbittencourt/ecossistema-class-marcas`. Estão preparados ClassClavis `0.40.0`, ClassAtrium `0.20.0` e ClassTilpass `0.15.0`; o Tilpass entra pelo Atrium, exige licença `classtilpass:app.launch`, guarda os materiais no diretório local escolhido pelo professor e usa o servidor apenas para processamento temporário. Existe uma única credencial humana permanente do proprietário; suas sessões no Clavis, no Atrium e nas aplicações protegidas também são permanentes. A concessão de passagem continua válida por cinco minutos e descartável para todos, pois não é licença nem sessão. As demais pessoas têm sessão do Atrium de dez minutos e sessões próprias de até oito horas, sempre limitadas pela licença. O estudante não acessa ferramentas do Ecossistema Class. Preserve Versionamento Semântico, documentação, capturas atuais, testes, GitHub, a tabela canônica de prazos e as regras de segurança registradas.

## 10. Critério para sair da homologação

- envio real ativo e observado;
- identidade comprovada, não apenas declarada;
- licenças institucional, individual e de câmpus testadas ponta a ponta;
- revogação bloqueando sessões futuras e recursos sensíveis;
- cada ferramenta validando autorização no servidor;
- políticas de privacidade, retenção e recuperação aprovadas;
- manuais correspondendo ao comportamento publicado.
