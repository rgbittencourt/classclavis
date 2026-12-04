# Arquitetura inicial

## Componentes

1. **Emissor ClassClavis:** valida a autorização administrativa e emite a licença de longa duração.
2. **Serviço de concessões:** recebe uma identidade autenticada, verifica a licença e emite um token curto assinado.
3. **Aplicativos Class:** verificam a assinatura e habilitam somente os recursos concedidos.
4. **Serviços sensíveis:** repetem a autorização no servidor antes de acessar dados, relatórios, LTI ou operações administrativas.
5. **Auditoria:** registra emissão, uso, negação, suspensão e revogação sem armazenar conteúdo privado de anotações.
6. **Provedores de identidade:** descrevem protocolo e emissor confiável; o vínculo guarda somente o hash do identificador externo.

## Sessão do ClassAtrium

O token administrativo nunca é entregue ao ClassAtrium. O proprietário solicita
uma concessão Ed25519 com público `classatrium`, escopo `portal:read` e validade
de dez minutos. O serviço valida novamente assinatura, público, escopo e prazo
antes de retornar o catálogo licenciado.

## Sessão administrativa

O proprietário solicita um código no e-mail cadastrado. O código é armazenado somente como hash, expira em dez minutos e funciona uma única vez. Depois da validação, o ClassClavis emite um segredo aleatório de sessão com validade de oito horas; no D1 permanece somente o hash. O logout revoga a sessão no servidor e a remove do `sessionStorage` do navegador.

A finalidade e o término de cada janela estão consolidados em [Prazos, validades e janelas de segurança](PRAZOS-E-VALIDADES.md). A chave pessoal permanente do proprietário não deve ser confundida com essas sessões temporárias derivadas.

## Limite de uma aplicação estática

Uma verificação executada apenas em JavaScript no navegador é uma conveniência, não uma barreira definitiva. A proteção forte depende de manter chaves privadas e operações valiosas fora do cliente.

## Gateway comum de lançamento

O ClassAtrium não abre mais diretamente a URL armazenada no catálogo local. Para cada card, chama `POST /api/v1/app-launches` com a aplicação e a capacidade solicitada. O ClassClavis recalcula a licença, escolhe a URL oficial cadastrada no servidor e emite uma concessão curta destinada somente à ferramenta. O Atrium transporta essa concessão no fragmento do endereço, que não é enviado ao servidor de hospedagem.

Quando o professor já está em uma ferramenta licenciada, os atalhos internos usam `POST /api/v1/application-launches`. A sessão da origem prova quem está fazendo o pedido, mas não dá acesso automático ao destino: o ClassClavis reconfirma ambas as licenças e cria uma concessão nova, exclusiva do destino. Esse é o mesmo gateway de licenças, apenas sem a volta visual ao ClassAtrium.

Essa etapa protege o fluxo de entrada e impede que um card adulterado escolha outro destino. Ela não torna privada uma origem já publicada no GitHub Pages. O bloqueio integral do endereço direto exige que a ferramenta valide a concessão antes de operações sensíveis ou seja servida por uma origem protegida pelo gateway.

## Sequência recomendada

ClassPuente autentica o contexto Moodle ou LTI. O ClassClavis verifica instituição, usuário, aplicativo e recurso. Em seguida, emite uma concessão curta. ClassNotlibro, ClassSaga, ClassGradus ou outro aplicativo verifica a assinatura e solicita ao servidor apenas as operações permitidas.

## Identidade externa na homologação

O Moodle IFSC está cadastrado como provedor-piloto LTI 1.3. Isso apenas prepara o modelo de dados e a interface: a versão 0.11.0 não registra uma ferramenta no Moodle, não recebe lançamentos LTI reais e não altera salas ou usuários.

Ao vincular uma identidade, o ClassClavis calcula `SHA-256(provedor + emissor + subject)`. O `subject` original não é persistido nem devolvido nas listagens. Uma resolução posterior repete o cálculo e encontra a pessoa ativa correspondente.
