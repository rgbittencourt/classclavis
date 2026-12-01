# Arquitetura inicial

## Componentes

1. **Emissor ClassClavis:** valida a autorização administrativa e emite a licença de longa duração.
2. **Serviço de concessões:** recebe uma identidade autenticada, verifica a licença e emite um token curto assinado.
3. **Aplicativos Class:** verificam a assinatura e habilitam somente os recursos concedidos.
4. **Serviços sensíveis:** repetem a autorização no servidor antes de acessar dados, relatórios, LTI ou operações administrativas.
5. **Auditoria:** registra emissão, uso, negação, suspensão e revogação sem armazenar conteúdo privado de anotações.

## Limite de uma aplicação estática

Uma verificação executada apenas em JavaScript no navegador é uma conveniência, não uma barreira definitiva. A proteção forte depende de manter chaves privadas e operações valiosas fora do cliente.

## Sequência recomendada

ClassPuente autentica o contexto Moodle ou LTI. O ClassClavis verifica instituição, usuário, aplicativo e recurso. Em seguida, emite uma concessão curta. ClassNotlibro, ClassSaga, ClassGradus ou outro aplicativo verifica a assinatura e solicita ao servidor apenas as operações permitidas.
