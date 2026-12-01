from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "documentos"
OUT.mkdir(parents=True, exist_ok=True)
BRAND = ROOT / "docs" / "assets"
NAVY = "14233F"
GOLD = "D7AF55"
CORAL = "D45A43"
GREEN = "17805C"
LIGHT = "F4F2ED"
GRAY = "5B6575"


def shade(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def set_cell_margins(cell, top=110, start=130, bottom=110, end=130):
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    tcMar = tcPr.first_child_found_in("w:tcMar")
    if tcMar is None:
        tcMar = OxmlElement("w:tcMar")
        tcPr.append(tcMar)
    for m, v in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tcMar.find(qn(f"w:{m}"))
        if node is None:
            node = OxmlElement(f"w:{m}")
            tcMar.append(node)
        node.set(qn("w:w"), str(v))
        node.set(qn("w:type"), "dxa")


def add_hyperlink(paragraph, text, url):
    rel = paragraph.part.relate_to(url, RT.HYPERLINK, is_external=True)
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), rel)
    run = OxmlElement("w:r")
    props = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), CORAL)
    props.append(color)
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    props.append(underline)
    run.append(props)
    node = OxmlElement("w:t")
    node.text = text
    run.append(node)
    link.append(run)
    paragraph._p.append(link)


def page_field(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = paragraph.add_run("Página ")
    r.font.size = Pt(8)
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    paragraph._p.append(fld)


def add_body(doc, text, bold_lead=None):
    p = doc.add_paragraph()
    if bold_lead and text.startswith(bold_lead):
        a, b = text.split(bold_lead, 1)
        p.add_run(bold_lead).bold = True
        p.add_run(b)
    else:
        p.add_run(text)
    return p


def add_bullets(doc, items, level=0):
    for item in items:
        p = doc.add_paragraph(style="List Bullet" if level == 0 else "List Bullet 2")
        p.add_run(item)


def add_numbered(doc, items):
    for item in items:
        p = doc.add_paragraph(style="List Number")
        p.add_run(item)


def heading(doc, number, title):
    p = doc.add_paragraph(style="Heading 1")
    p.add_run(f"{number}. {title}")
    return p


def add_status_box(doc):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = table.cell(0, 0)
    shade(cell, "FFF0D5")
    set_cell_margins(cell, 180, 220, 180, 220)
    p = cell.paragraphs[0]
    r = p.add_run("MINUTA PARA REVISÃO JURÍDICA E INSTITUCIONAL")
    r.bold = True
    r.font.color.rgb = RGBColor.from_string("9C5B00")
    p.add_run("\nEste documento organiza a intenção do titular e os requisitos técnicos. Não substitui parecer jurídico nem aprovação formal do IFSC.")


doc = Document()
sec = doc.sections[0]
sec.page_width = Cm(21)
sec.page_height = Cm(29.7)
sec.top_margin = Cm(2.2)
sec.bottom_margin = Cm(2.0)
sec.left_margin = Cm(2.35)
sec.right_margin = Cm(2.35)

styles = doc.styles
normal = styles["Normal"]
normal.font.name = "Aptos"
normal.font.size = Pt(10.5)
normal.font.color.rgb = RGBColor.from_string(NAVY)
normal.paragraph_format.space_after = Pt(6)
normal.paragraph_format.line_spacing = 1.12

title = styles["Title"]
title.font.name = "Georgia"
title.font.size = Pt(24)
title.font.bold = True
title.font.color.rgb = RGBColor.from_string(NAVY)
for border in title.element.xpath("./w:pPr/w:pBdr/w:bottom"):
    border.set(qn("w:val"), "nil")

for sname, size, color in (("Heading 1", 15, NAVY), ("Heading 2", 12, CORAL)):
    s = styles[sname]
    s.font.name = "Georgia"
    s.font.size = Pt(size)
    s.font.bold = True
    s.font.color.rgb = RGBColor.from_string(color)
    s.paragraph_format.keep_with_next = True
    s.paragraph_format.space_before = Pt(12)
    s.paragraph_format.space_after = Pt(5)

# Header
header = sec.header
ht = header.add_table(rows=1, cols=3, width=Cm(16.3))
ht.columns[0].width = Cm(5.2)
ht.columns[1].width = Cm(6.0)
ht.columns[2].width = Cm(5.1)
ht.cell(0, 0).paragraphs[0].add_run().add_picture(str(BRAND / "ifsc-institutional-mark.png"), width=Cm(3.0))
mid = ht.cell(0, 1).paragraphs[0]
mid.alignment = WD_ALIGN_PARAGRAPH.CENTER
mr = mid.add_run("ECOSSISTEMA DIGITAL DE APRENDIZAGEM CLASS")
mr.bold = True
mr.font.size = Pt(7.5)
mr.font.color.rgb = RGBColor.from_string(NAVY)
rp = ht.cell(0, 2).paragraphs[0]
rp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
rp.add_run().add_picture(str(BRAND / "inovalab-signature.png"), width=Cm(2.8))

# Footer
footer = sec.footer
line = footer.add_paragraph()
line.paragraph_format.space_before = Pt(2)
run = line.add_run("________________________________________________________________________________")
run.font.color.rgb = RGBColor.from_string(GOLD)
run.font.size = Pt(5)
ft = footer.add_table(rows=1, cols=2, width=Cm(16.3))
left = ft.cell(0, 0).paragraphs[0]
left.add_run("Prof. Rogério Bittencourt | INOVALAB - IFSC\n").bold = True
left.add_run("Ecossistema Digital de Aprendizagem Class | Licença v1.0").font.size = Pt(7.5)
page_field(ft.cell(0, 1).paragraphs[0])

# Cover
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.paragraph_format.space_before = Pt(36)
r = p.add_run("CLASSCLAVIS")
r.font.name = "Georgia"
r.font.size = Pt(13)
r.font.bold = True
r.font.color.rgb = RGBColor.from_string(CORAL)

t = doc.add_paragraph(style="Title")
t.alignment = WD_ALIGN_PARAGRAPH.CENTER
t.add_run("Licença de Uso Autorizado,\nAtribuição Obrigatória, Não Comercial\ne Sem Modificações")

sub = doc.add_paragraph()
sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
sub.add_run("Ecossistema Digital de Aprendizagem Class").bold = True
sub.add_run("\nVersão jurídica 1.0 | Documento institucional detalhado")

doc.add_paragraph()
add_status_box(doc)

meta = doc.add_paragraph()
meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
meta.paragraph_format.space_before = Pt(40)
meta.add_run("Titular e responsável pelo desenvolvimento\n").font.color.rgb = RGBColor.from_string(GRAY)
rr = meta.add_run("Prof. Rogério Bittencourt")
rr.bold = True
rr.font.size = Pt(12)
meta.add_run("\nINOVALAB - Instituto Federal de Santa Catarina\nFlorianópolis, dezembro de 2026")

doc.add_page_break()

# Decision summary
heading(doc, "1", "Finalidade e decisão de licenciamento")
add_body(doc, "Esta licença preserva a autoria, a integridade técnica e a identidade institucional do Ecossistema Class. Ela permite que pessoas e instituições utilizem as versões oficiais autorizadas, mas reserva exclusivamente ao Prof. Rogério Bittencourt a alteração de código, aparência, documentação e identidade visual.")
add_body(doc, "O código pode ser consultado para estudo e auditoria, porém não pode ser modificado, redistribuído, vendido nem incorporado a ofertas pagas. Os créditos e as barras institucionais devem permanecer exatamente como publicados.")

table = doc.add_table(rows=1, cols=2)
table.alignment = WD_TABLE_ALIGNMENT.CENTER
table.style = "Table Grid"
for i, name in enumerate(("PODE", "NÃO PODE")):
    cell = table.rows[0].cells[i]
    shade(cell, GREEN if i == 0 else CORAL)
    p = cell.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(name)
    r.bold = True
    r.font.color.rgb = RGBColor(255, 255, 255)
allowed = [
    "Executar a versão oficial dentro da autorização recebida.",
    "Consultar o código para estudo, auditoria e compreensão.",
    "Compartilhar o link oficial da ferramenta.",
    "Usar em atividades educacionais autorizadas.",
    "Fazer cópia de segurança estritamente necessária ao uso."
]
forbidden = [
    "Alterar código, visual, textos, marcas ou documentação.",
    "Vender, cobrar pelo código ou condicionar seu acesso a pagamento.",
    "Redistribuir cópias ou criar versões derivadas.",
    "Remover, reduzir, ocultar ou substituir os créditos.",
    "Contornar o ClassClavis ou alegar autoria própria."
]
for left_text, right_text in zip(allowed, forbidden):
    row = table.add_row().cells
    for idx, text in enumerate((left_text, right_text)):
        row[idx].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
        set_cell_margins(row[idx])
        row[idx].paragraphs[0].add_run(("✓ " if idx == 0 else "✕ ") + text)

heading(doc, "2", "Definições")
definitions = [
    ("Ecossistema Class", "conjunto de aplicativos, serviços, bibliotecas, interfaces, documentos e marcas publicados sob os nomes Class e derivados."),
    ("Versão oficial", "versão disponibilizada pelo titular em endereço, repositório ou ambiente reconhecido como oficial."),
    ("Titular", "Prof. Rogério Bittencourt, ressalvados os direitos institucionais do IFSC e os direitos expressamente reconhecidos de terceiros."),
    ("Código", "código-fonte, código compilado, scripts, esquemas de banco, configurações, APIs, integrações e arquivos de infraestrutura."),
    ("Identidade visual", "interfaces, layouts, cores, tipografia, logotipos, ícones, barras institucionais, créditos e demais elementos visuais."),
    ("Uso autorizado", "execução da versão oficial nos limites de uma licença técnica válida e das regras institucionais aplicáveis."),
    ("Modificação", "qualquer alteração, correção, adaptação, tradução, transformação, portabilidade, derivação, retirada ou acréscimo."),
    ("Cobrança pelo código", "qualquer preço, assinatura, taxa, contraprestação ou vantagem econômica vinculada à entrega, cópia, acesso ou uso do código.")
]
for term, desc in definitions:
    p = doc.add_paragraph()
    p.add_run(term + ": ").bold = True
    p.add_run(desc)

heading(doc, "3", "Permissões concedidas")
add_body(doc, "A autorização é pessoal, limitada, revogável, não exclusiva, intransferível e não comercial. O usuário autorizado poderá:")
add_numbered(doc, allowed)
add_body(doc, "Nenhuma permissão é concedida por silêncio, tolerância, acesso ao repositório ou possibilidade técnica de copiar arquivos. Tudo o que não estiver expressamente permitido permanece reservado.")

heading(doc, "4", "Alterações reservadas exclusivamente ao titular")
add_body(doc, "Somente o Prof. Rogério Bittencourt poderá alterar o Ecossistema Class. Uma pessoa por ele designada somente poderá fazê-lo mediante autorização prévia, escrita, específica e limitada ao trabalho descrito nessa autorização.")
add_bullets(doc, [
    "Código-fonte, serviços, APIs, integrações, configurações e banco de dados.",
    "Aparência, temas, componentes, cores, fontes, ícones, logotipos e responsividade.",
    "Barras superiores e inferiores, créditos, avisos, links e identificação institucional.",
    "Textos, manuais, licenças, termos, metadados, changelogs e versionamento.",
    "Nomes, marcas e estrutura dos produtos do Ecossistema Class."
])
add_body(doc, "A proibição abrange correções aparentemente pequenas, traduções, alterações para uso interno, forks, patches, extensões não autorizadas e versões recompiladas. Sugestões podem ser encaminhadas ao titular; sua apresentação não autoriza a implementação por terceiros.")

heading(doc, "5", "Proibição de venda e de cobrança")
add_body(doc, "É terminantemente proibido vender, alugar, sublicenciar, comercializar, cobrar download, cobrar acesso, cobrar assinatura ou receber qualquer contraprestação pelo código ou por cópia das ferramentas.")
add_body(doc, "A proibição também alcança formas indiretas: inclusão em pacote pago, hospedagem paga de versão copiada, acesso condicionado à compra de outro produto, taxa disfarçada de suporte obrigatório, venda de versão modificada e entrega do código como parte de consultoria.")
add_body(doc, "Serviços profissionais independentes somente poderão ser cobrados com autorização escrita do titular. Devem ser descritos e faturados separadamente, sem atribuir preço ao código, e não podem envolver modificação não autorizada.")

heading(doc, "6", "Créditos e barras institucionais")
add_body(doc, "Os créditos cumprem função jurídica de atribuição e identificação de origem. Devem permanecer integrais, legíveis, visíveis e funcionalmente acessíveis em todas as telas e documentos em que a versão oficial os apresentar.")
add_bullets(doc, [
    "Não remover, ocultar, recortar, sobrepor ou substituir créditos.",
    "Não reduzir fonte, contraste ou dimensão a ponto de prejudicar a leitura.",
    "Não deslocar os créditos para área escondida, secundária ou inacessível.",
    "Não retirar links oficiais nem alterar seu destino.",
    "Não atribuir o desenvolvimento a outra pessoa ou instituição.",
    "Não usar os créditos como prova de apoio institucional a produto de terceiro."
])

heading(doc, "7", "Redistribuição, cópias e versões derivadas")
add_body(doc, "Terceiros não podem republicar, espelhar, distribuir, enviar, disponibilizar para download ou entregar cópias do código ou de versões executáveis. A forma permitida de divulgação é o compartilhamento de um link para a versão oficial.")
add_body(doc, "Também não é permitido criar ou manter fork, versão derivada, white label, cópia rebatizada, aplicativo equivalente construído a partir do código ou componente extraído para outro sistema.")

heading(doc, "8", "Marcas, logotipos e identidade institucional")
add_body(doc, "A autorização de uso do software não concede licença autônoma sobre os nomes Class, ClassClavis ou dos demais aplicativos, nem sobre os símbolos do IFSC e do INOVALAB. Esses elementos permanecem submetidos às regras de seus titulares.")
add_body(doc, "A presença de marcas na versão oficial identifica origem e contexto institucional. É proibido reutilizá-las em produto próprio, registrar nome semelhante, criar identidade que cause confusão ou sugerir patrocínio, certificação ou endosso inexistente.")

heading(doc, "9", "ClassClavis e o controle técnico de acesso")
add_body(doc, "O ClassClavis aplica tecnicamente as autorizações do Ecossistema Class. Ele não substitui a licença jurídica: as duas camadas atuam em conjunto.")
steps = [
    "O ClassPuente ou outro integrador obtém a identidade autenticada e o contexto institucional.",
    "O ClassClavis verifica sujeito, instituição, aplicativo, recurso, validade e estado da licença.",
    "Uma concessão de curta duração é assinada digitalmente e entregue ao aplicativo.",
    "O aplicativo e o serviço hospedado validam a assinatura antes de liberar o recurso.",
    "Eventos mínimos de autorização, negação, suspensão e revogação são registrados para auditoria."
]
add_numbered(doc, steps)
add_body(doc, "É proibido contornar, desativar, emular, adulterar ou remover autenticação, autorização, assinaturas, auditoria, limitação de recursos e verificações de integridade.")

heading(doc, "10", "Privacidade, LGPD e dados educacionais")
add_body(doc, "O ClassClavis deve tratar apenas os dados necessários para comprovar a autorização. Os registros recomendados são identificador pseudonimizado, licença, aplicativo, recurso, decisão, data, hora e motivo técnico.")
add_body(doc, "Não devem integrar o registro de licença o texto de post-its, comentários privados, escrita manuscrita, senhas, tokens completos do Moodle ou conteúdo pedagógico privado. Retenção, descarte, bases legais e direitos dos titulares precisam ser definidos antes da produção, em conformidade com a Lei nº 13.709/2018.")

heading(doc, "11", "Violação, suspensão e encerramento")
add_body(doc, "A violação encerra automaticamente as permissões e pode causar suspensão imediata da licença técnica. O titular poderá exigir cessação do uso, eliminação das cópias, interrupção de distribuição e preservação dos registros necessários à apuração, sem prejuízo das medidas legais cabíveis.")
add_body(doc, "Uma eventual tolerância não constitui renúncia, alteração da licença ou autorização para violações futuras.")

heading(doc, "12", "Garantias, responsabilidade e revisão jurídica")
add_body(doc, "As ferramentas são fornecidas no estado em que se encontram, sem promessa de disponibilidade contínua, adequação a finalidade específica ou ausência de erros, na extensão permitida pela legislação.")
add_body(doc, "Antes da adoção definitiva, a área jurídica e as instâncias institucionais competentes devem revisar autoria, titularidade patrimonial, uso das marcas, foro, responsabilidades, exceções de serviço e compatibilidade com contribuições e dependências de terceiros.")

heading(doc, "13", "Natureza da licença")
add_body(doc, "Esta é uma licença de código-fonte disponível para consulta e uso autorizado. Ela não deve ser apresentada como licença de código aberto segundo a definição da Open Source Initiative, porque proíbe modificações, redistribuição e uso comercial.")

heading(doc, "14", "Checklist de adoção")
checklist = [
    "Confirmar a cadeia de autoria e titularidade de cada repositório.",
    "Inventariar dependências de terceiros e suas licenças.",
    "Obter aprovação jurídica e institucional do texto definitivo.",
    "Adicionar LICENSE, NOTICE, AUTHORS e TRADEMARKS a cada repositório.",
    "Exibir a versão da licença e os créditos obrigatórios em cada aplicativo.",
    "Separar chaves privadas e recursos sensíveis em infraestrutura hospedada.",
    "Definir emissão, suspensão, revogação e suporte do ClassClavis.",
    "Publicar política de privacidade, retenção e atendimento aos titulares.",
    "Registrar toda mudança por Versionamento Semântico e em CHANGELOG."
]
add_bullets(doc, checklist)

heading(doc, "15", "Texto mínimo de atribuição")
box = doc.add_table(rows=1, cols=1)
cell = box.cell(0, 0)
shade(cell, LIGHT)
set_cell_margins(cell, 180, 220, 180, 220)
p = cell.paragraphs[0]
p.add_run("Ecossistema Digital de Aprendizagem Class\n").bold = True
p.add_run("Desenvolvido pelo Prof. Rogério Bittencourt, INOVALAB - IFSC. Uso autorizado nos termos da Licença Class v1.0. É proibido vender ou cobrar pelo código, modificar qualquer componente, redistribuir cópias ou remover créditos sem autorização prévia e escrita do titular.")

heading(doc, "16", "Fontes institucionais e normativas consultadas")
refs = [
    ("Open Source Definition", "https://opensource.org/osd", "A definição exige redistribuição livre e não admite restrição a campos de atividade."),
    ("Open Source Initiative - FAQ", "https://opensource.org/faq", "A OSI esclarece que software de código aberto pode ser usado comercialmente; por isso esta licença não deve ser chamada de open source."),
    ("GNU Affero General Public License, versão 3", "https://www.gnu.org/licenses/agpl-3.0.html", "A seção 7 exemplifica a preservação de avisos legais razoáveis e a proibição de falsa atribuição, mas a AGPL não atende à proibição de venda pretendida."),
    ("Lei Geral de Proteção de Dados Pessoais", "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm", "Referência para tratamento de dados pessoais e registros de licenciamento."),
    ("Lei de Direitos Autorais", "https://www.planalto.gov.br/ccivil_03/leis/l9610.htm", "Referência geral brasileira sobre direitos autorais."),
    ("Lei do Software", "https://www.planalto.gov.br/ccivil_03/leis/l9609.htm", "Referência brasileira para proteção de programas de computador.")
]
for label, url, note in refs:
    p = doc.add_paragraph()
    add_hyperlink(p, label, url)
    p.add_run(". " + note)

heading(doc, "17", "Aprovação institucional")
add_body(doc, "Os campos abaixo devem ser preenchidos após a revisão jurídica. Até então, este documento permanece uma minuta de trabalho.")
sig = doc.add_table(rows=2, cols=2)
sig.alignment = WD_TABLE_ALIGNMENT.CENTER
for row in sig.rows:
    for cell in row.cells:
        set_cell_margins(cell, 500, 180, 100, 180)
labels = [
    "________________________________\nProf. Rogério Bittencourt\nTitular e responsável pelo desenvolvimento\nData: ____/____/________",
    "________________________________\nResponsável institucional\nCargo: __________________________\nData: ____/____/________",
    "________________________________\nAssessoria jurídica\nParecer nº: _____________________\nData: ____/____/________",
    "________________________________\nResponsável por privacidade/LGPD\nCargo: __________________________\nData: ____/____/________"
]
for cell, label in zip([c for row in sig.rows for c in row.cells], labels):
    cell.paragraphs[0].add_run(label)

# Keep tables readable and borders subtle.
for table in doc.tables:
    for row in table.rows:
        for cell in row.cells:
            for p in cell.paragraphs:
                for run in p.runs:
                    if run.font.size is None:
                        run.font.size = Pt(9)

output = OUT / "Licenca-Ecossistema-Class-v1.0.docx"
doc.save(output)
print(output)
