<p align="center">
  <img src="brand/png/classclavis-logo-horizontal.png" alt="ClassClavis" width="620">
</p>

# ClassClavis

O ClassClavis centraliza a emissão, a verificação e a auditoria das licenças técnicas do Ecossistema Digital de Aprendizagem Class.

**Versão:** 0.40.0
**Estado:** aplicação local e API Cloudflare em homologação isolada
**Licença:** código-fonte disponível para consulta e uso autorizado, não comercial, sem modificações e sem redistribuição.

## O que já existe

- esquema de licença institucional ou individual;
- autorização por aplicativo e recurso;
- validade, período de tolerância, suspensão e revogação;
- tokens curtos assinados com Ed25519;
- testes automatizados contra adulteração;
- documentação jurídica e técnica inicial;
- modelo administrativo para instituições, campi, grupos, usuários e licenças;
- autorização hierárquica por papel, escopo, aplicativo e funcionalidade;
- contrato inicial da API administrativa e de concessões;
- auditoria sem armazenamento do conteúdo privado das anotações.
- painel local do proprietário para consultar o ecossistema e emitir licenças institucionais de teste.
- administração local de pessoas, vínculos, convites e licenças individuais.
- aceitação de convite com prazo, uso único e criação auditada do vínculo institucional.
- vínculo pseudonimizado de identidades externas, com Moodle IFSC cadastrado como provedor-piloto.
- projeção licenciada de ferramentas para o ClassAtrium, sem duplicar regras no portal.
- botão que abre o ClassAtrium com concessão assinada, específica e válida por dez minutos.
- chave Ed25519 persistente por segredo de ambiente e chave pública identificada.
- liberação pessoal e independente de AVA: o proprietário escolhe a pessoa, as ferramentas e a validade, e entrega um código exibido uma única vez.
- relatório administrativo de retenção em modo simulação, com apenas datas-limite e totais agregados, sem exclusão automática.
- consulta automática da versão publicada por cada aplicação para manter os cards do ClassAtrium atualizados, com cache de cinco minutos e fallback para o catálogo.

## Limite de responsabilidade

O ClassClavis responde somente por **quem pode acessar quais ferramentas e até quando**. Ele não exige Moodle e não administra AVA, salas, turmas, aulas, avaliações, notas, anotações ou relatórios pedagógicos. Essas responsabilidades pertencem às aplicações especializadas do ecossistema.

A credencial pessoal do Ecossistema Class é emitida e administrada exclusivamente pelo ClassClavis e informada na porta de entrada do ClassAtrium. O Atrium não emite uma segunda credencial: apenas consulta o ClassClavis e mostra as ferramentas autorizadas. No banco de dados fica somente o hash irreversível da credencial, além da validade, situação e data do último uso. Para o proprietário, ela não vence nem muda a cada entrada; códigos temporários de confirmação administrativa e sessões técnicas internas são automáticos e não a substituem.

## Princípio de segurança

Aplicações estáticas podem verificar assinaturas, mas qualquer pessoa com controle de uma cópia local do JavaScript consegue remover verificações do cliente. Por isso, recursos sensíveis devem depender de serviços hospedados que validem a licença no servidor. A licença jurídica proíbe a remoção; a arquitetura técnica limita o valor de uma cópia adulterada.

## Desenvolvimento

```sh
npm test
npm start
```

O servidor local continua restrito a `127.0.0.1`. Na homologação Cloudflare, o proprietário solicita um código de uso único enviado ao e-mail cadastrado; após a validação, recebe uma sessão administrativa aleatória de oito horas, armazenada no banco somente como hash e mantida no navegador apenas em `sessionStorage`.

Consulte o [guia de homologação local](docs/homologacao-local.md) para iniciar, encerrar e preservar o ambiente de testes.

As chaves privadas nunca devem ser armazenadas no repositório, no navegador nem no pacote distribuído.

## Documentação

- [Arquitetura](docs/arquitetura.md)
- [Contrato técnico](docs/contrato-tecnico.md)
- [Prazos, validades e janelas de segurança](docs/PRAZOS-E-VALIDADES.md)
- [Integração](docs/integracao.md)
- [Privacidade e auditoria](docs/privacidade.md)
- [Administração e papéis](docs/administracao.md)
- [Fluxo operacional completo](docs/FLUXO-OPERACIONAL.md)
- [Estado atual, decisões e roteiro de continuidade](docs/ESTADO-ATUAL-E-CONTINUIDADE.md)
- [Implantação gradual](docs/implantacao-gradual.md)
- [Homologação local](docs/homologacao-local.md)
- [Preparação para hospedagem](docs/hospedagem.md)
- [Cloudflare Workers + D1 — homologação](docs/cloudflare-homologacao.md)
- [Contrato OpenAPI](api/openapi.yaml)
- [Licença jurídica](LICENSE.md)
- [Manual oficial da marca](brand/README.md)

## Marca oficial

A identidade visual oficial está preservada na pasta [`brand/`](brand/). Os arquivos não devem ser redesenhados, recoloridos, girados, deformados ou acrescidos de sombras, gradientes e efeitos. Para implementação web, use o conteúdo de [`brand/web/`](brand/web/); para cabeçalhos e interfaces, prefira os SVGs indicados no manual da marca.

## Aviso jurídico

Os textos jurídicos deste repositório são minutas técnicas e institucionais. Antes de sua adoção definitiva, precisam ser revisados pela área jurídica competente do IFSC.
