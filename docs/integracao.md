# Integração com o Ecossistema Class

## ClassPuente e Moodle

O ClassPuente obtém o contexto autenticado do Moodle sem expor credenciais ao aplicativo de aula. Quando houver LTI, os identificadores devem ser estáveis, pseudonimizados e limitados ao contexto necessário.

Na homologação v0.11.0, o provedor `moodle_ifsc` usa o emissor `https://moodle.ifsc.edu.br` e protocolo `lti13`. Esse registro é declarativo: ainda não existe troca de chaves ou lançamento LTI real. O futuro adaptador deverá validar assinatura, emissor, público e `nonce` antes de solicitar a resolução ao ClassClavis.

O identificador LTI (`sub`) nunca deve aparecer em relatórios ou interfaces administrativas. O ClassClavis conserva apenas uma impressão digital abreviada para diagnóstico e o hash integral para correspondência.

## ClassNotlibro

A licença controla a disponibilidade do serviço de persistência, sincronização, impressão e recuperação das anotações. O conteúdo privado das anotações não integra o registro de licença.

## ClassSaga

O ClassSaga consulta apenas eventos pedagógicos e metadados autorizados. A permissão para relatórios deve ser distinta da permissão de uso discente.

## ClassAtelier e ClassAcervo

O ClassAtelier registra a intenção de habilitar recursos Class. O ClassAcervo preserva a publicação. Nenhum dos dois deve conter chave privada ou segredo de emissão.
