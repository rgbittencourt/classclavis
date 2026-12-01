# Homologação local do ClassClavis

## Finalidade

O painel da versão 0.10.0 permite validar a administração de instituições, pessoas, convites, identidades externas, ferramentas, licenças, projeção do ClassAtrium e auditoria sem conectar o ClassClavis ao Moodle, ao ClassNotlibro ou a qualquer serviço em produção.

Ele escuta exclusivamente em `127.0.0.1`: outras máquinas da rede não conseguem acessar o painel.

## Requisitos

- Node.js 24 ou versão compatível com `node:sqlite`;
- repositório clonado localmente;
- terminal aberto na pasta do ClassClavis.

## Iniciar

```sh
npm start
```

O terminal apresentará um endereço semelhante a:

```text
http://127.0.0.1:4174/#token=TOKEN_TEMPORARIO
```

Abra exatamente esse endereço no navegador. O token é removido da barra de endereços e mantido apenas durante a sessão daquela aba.

## Dados locais

Na primeira inicialização, o arquivo `data/classclavis.sqlite` é criado automaticamente com:

- Instituto Federal de Santa Catarina;
- Câmpus Florianópolis-Continente;
- Prof. Rogério Bittencourt como proprietário;
- catálogo inicial das ferramentas do Ecossistema Class.

A pasta `data/` não é versionada pelo Git e não deve ser enviada ao GitHub.

## O que pode ser testado

- visão geral do ambiente;
- catálogo de instituições e ferramentas;
- emissão de licença institucional local;
- emissão de licença individual;
- criação de convite local, sem envio de e-mail;
- aceitação local do convite e criação do vínculo institucional;
- vínculo pseudonimizado com um provedor de identidade cadastrado;
- criação automática das concessões correspondentes;
- registro da ação no histórico de auditoria.

Não são armazenados textos de anotações, respostas de estudantes ou outros conteúdos pedagógicos privados.

## Encerrar

Pressione `Ctrl+C` no terminal que executa o servidor. Ao iniciar novamente sem definir `CLASSCLAVIS_OWNER_TOKEN`, um novo token temporário será gerado.

## Limites desta versão

- não autentica usuários externos;
- não envia convites;
- não aplica bloqueios nas demais ferramentas;
- não está publicada como serviço de produção;
- não substitui a futura integração com o ClassAtrium.

Depois de emitir uma licença individual para o proprietário, use o botão **Abrir ClassAtrium** no cabeçalho. O ClassClavis abrirá o portal com uma concessão exclusiva e válida por dez minutos; o token administrativo não sai do painel.

Esses limites são intencionais: a versão 0.10.0 serve para homologar a experiência administrativa, o modelo de dados, as sessões curtas, a identidade criptográfica persistente e o catálogo autorizado do ClassAtrium com risco mínimo.
