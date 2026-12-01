# ClassClavis: pacote da marca para implementação

O ClassClavis é o app de licenças, autorizações, integridade e acesso seguro do **Ecossistema Digital de Aprendizagem Class**. Este pacote tem tudo o que é preciso para aplicar a marca no app. Use os arquivos como estão: não redesenhe nem mude as cores.

## 1. Ícones do navegador e do app (pasta `web/`)

Copie **todo o conteúdo de `web/`** para a raiz pública do projeto (por exemplo, `public/` em Vite, Next.js ou React, ou a raiz do GitHub Pages). Depois cole o conteúdo de `web/head.html` dentro do `<head>` da página principal.

| Arquivo | Para quê |
|---|---|
| `favicon.ico` | Favicon clássico, com 16, 32 e 48 px no mesmo arquivo |
| `favicon.svg` | Favicon vetorial para navegadores modernos |
| `favicon-16.png`, `favicon-32.png`, `favicon-48.png` | Favicons soltos, para quem precisar de PNG |
| `apple-touch-icon.png` | Ícone de 180 × 180 para a tela inicial do iPhone e do iPad |
| `icon-192.png`, `icon-512.png` | Ícones do PWA (`purpose: any`), com cantos arredondados e fundo transparente |
| `icon-maskable-192.png`, `icon-maskable-512.png` | Ícones do PWA para Android (`purpose: maskable`), com fundo creme até a borda |
| `site.webmanifest` | Manifesto do PWA: nome, cores e ícones |
| `og-image.png` | Imagem de compartilhamento (1200 × 630) para WhatsApp, Teams e redes sociais |
| `head.html` | As tags do `<head>`. Troque `https://SEU-DOMINIO` pela URL pública |

Se o app já tiver um manifesto, junte os campos `name`, `theme_color`, `background_color` e `icons` em vez de substituir o arquivo inteiro. Se o app não ficar na raiz do domínio (por exemplo, `usuario.github.io/classclavis/`), troque os caminhos `/arquivo` por caminhos relativos (`./arquivo`) no `head.html` e no `site.webmanifest`. No manifesto, troque também `start_url` para `./`.

## 2. Logotipo dentro da interface

| Situação | Arquivo |
|---|---|
| Cabeçalho ou barra superior com fundo claro | `svg/classclavis-logo-horizontal.svg` |
| Cabeçalho com fundo azul-marinho | `svg/classclavis-logo-horizontal-negativo.svg` |
| Tela de login, splash, "sobre" | `svg/classclavis-logo-vertical.svg` (ou `-negativo`) |
| Espaço pequeno, menu lateral recolhido, avatar do app | `svg/classclavis-simbolo.svg` |
| Impressão ou carimbo em uma cor | `svg/classclavis-logo-horizontal-mono.svg`, `svg/classclavis-simbolo-mono.svg` |
| Onde SVG não for aceito (e-mail, documentos) | o PNG de mesmo nome em `png/` (2× ou maior) |

**Atenção às fontes:** nos SVGs de logotipo, o nome "ClassClavis" é texto e precisa das fontes **DM Sans** e **Newsreader**.

- Dentro do app, carregue as fontes (o `head.html` já faz isso) e coloque o SVG **inline** no HTML ou JSX.
- Se o logotipo for usado como `<img src="…svg">`, o navegador não carrega as fontes. Nesse caso use o PNG ou o logotipo em texto, abaixo.
- Os arquivos de símbolo e de ícone não têm texto e funcionam em qualquer lugar.

**Logotipo em texto (alternativa leve):** com `tokens/tokens.css` carregado, use

```html
<span class="cc-wordmark"><b>Class</b><i>Clavis</i></span>
<!-- sobre fundo azul-marinho: class="cc-wordmark negativo" -->
```

Para ficar com a aparência completa, coloque `svg/classclavis-simbolo.svg` à esquerda, com a mesma altura do texto vezes 1,3 e um espaço de 0,25 dessa altura.

## 3. Cores e fontes (pasta `tokens/`)

`tokens.css` define variáveis CSS e `tokens.json` tem os mesmos valores para outras ferramentas.

| Token | Valor | Uso |
|---|---|---|
| `--class-marinho` | `#14213D` | Arco, textos principais, "Class", barra superior |
| `--class-coral` | `#E76F51` | A única área acesa: núcleo da chave, destaque de "autorizado" |
| `--class-coral-texto` | `#BF4C34` | "Clavis" e links sobre fundo claro (contraste suficiente para texto) |
| `--class-amarelo` | `#F4B942` | A chave. Só objetos e ícones, nunca texto sobre fundo claro |
| `--class-creme` | `#FFF8ED` | Fundo do ícone, traços sobre o azul-marinho |
| `--class-papel` | `#FBF6EC` | Fundo das páginas |
| `--class-borda` | `#E5DCCB` | Bordas e divisórias |
| `--class-texto-2` | `#4A5263` | Texto secundário |

Fontes (Google Fonts, licença OFL): **DM Sans** 400/500/800 para interface e títulos, **Newsreader Italic** 400 para o nome da ferramenta e destaques editoriais, e **DM Mono** para rótulos e legendas em caixa-alta.

## 4. Regras de uso

- **Não altere o símbolo.** Não gire, não estique, não troque cores e não aplique sombra, gradiente ou efeito 3D.
- **Margem livre** em volta do logotipo: no mínimo a largura de um dente da chave, que é cerca de 1/8 da altura do símbolo. Na prática, use 16 px em cabeçalhos.
- **Tamanho mínimo:** símbolo completo com 32 px. Abaixo disso, use o `favicon.svg`, uma versão reduzida só com o arco e a chave. O logotipo horizontal deve ter no mínimo 24 px de altura.
- **Fundos:** use a versão em cores sobre creme, branco ou papel, e a versão negativa sobre o azul-marinho. Sobre fotos ou cores fora da paleta, use a monocromática.
- O coral é a **única** área acesa. Não acrescente outros destaques coloridos ao símbolo.

## 5. O que o símbolo representa

É a mesma janela em arco das outras ferramentas Class (ClassAuthor, ClassAtelier, ClassAcervo e as demais), com o vidro em quatro partes e um painel aceso em coral. Por cima dela, no lugar da caneta do ClassAuthor, há uma chave amarela:

- a argola forma o **C** de Class;
- o **núcleo coral** no centro é a autorização válida;
- os **três dentes** são identidade, licença e permissão.
