<p align="center">
  <img src="brand/png/classclavis-logo-horizontal.png" alt="ClassClavis" width="620">
</p>

# ClassClavis

O ClassClavis centraliza a emissão, a verificação e a auditoria das licenças técnicas do Ecossistema Digital de Aprendizagem Class.

**Versão:** 0.3.0
**Estado:** protótipo técnico inicial  
**Licença:** código-fonte disponível para consulta e uso autorizado, não comercial, sem modificações e sem redistribuição.

## O que já existe

- esquema de licença institucional ou individual;
- autorização por aplicativo e recurso;
- validade, período de tolerância, suspensão e revogação;
- tokens curtos assinados com Ed25519;
- testes automatizados contra adulteração;
- documentação jurídica e técnica inicial.
- modelo administrativo para instituições, campi, grupos, usuários e licenças;
- autorização hierárquica por papel, escopo, aplicativo e funcionalidade;
- contrato inicial da API administrativa e de concessões;
- auditoria sem armazenamento do conteúdo privado das anotações.

## Princípio de segurança

Aplicações estáticas podem verificar assinaturas, mas qualquer pessoa com controle de uma cópia local do JavaScript consegue remover verificações do cliente. Por isso, recursos sensíveis devem depender de serviços hospedados que validem a licença no servidor. A licença jurídica proíbe a remoção; a arquitetura técnica limita o valor de uma cópia adulterada.

## Desenvolvimento

```sh
npm test
```

As chaves privadas nunca devem ser armazenadas no repositório, no navegador nem no pacote distribuído.

## Documentação

- [Arquitetura](docs/arquitetura.md)
- [Contrato técnico](docs/contrato-tecnico.md)
- [Integração](docs/integracao.md)
- [Privacidade e auditoria](docs/privacidade.md)
- [Administração e papéis](docs/administracao.md)
- [Implantação gradual](docs/implantacao-gradual.md)
- [Contrato OpenAPI](api/openapi.yaml)
- [Licença jurídica](LICENSE.md)
- [Manual oficial da marca](brand/README.md)

## Marca oficial

A identidade visual oficial está preservada na pasta [`brand/`](brand/). Os arquivos não devem ser redesenhados, recoloridos, girados, deformados ou acrescidos de sombras, gradientes e efeitos. Para implementação web, use o conteúdo de [`brand/web/`](brand/web/); para cabeçalhos e interfaces, prefira os SVGs indicados no manual da marca.

## Aviso jurídico

Os textos jurídicos deste repositório são minutas técnicas e institucionais. Antes de sua adoção definitiva, precisam ser revisados pela área jurídica competente do IFSC.
