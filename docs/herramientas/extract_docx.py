import sys
from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

doc = Document("/home/juanpablo/Descargas/CardioCare_Especificacion_Revisada_Module_Federation_IA.docx")

def iter_blocks(parent):
    for child in parent.element.body.iterchildren():
        if child.tag.endswith('}p'):
            yield Paragraph(child, parent)
        elif child.tag.endswith('}tbl'):
            yield Table(child, parent)

out = []
for block in iter_blocks(doc):
    if isinstance(block, Paragraph):
        txt = block.text.strip()
        if txt:
            style = block.style.name if block.style else ""
            prefix = f"[{style}] " if style and style.lower() not in ("normal","default paragraph font") else ""
            out.append(prefix + txt)
    else:
        for row in block.rows:
            cells = [c.text.strip().replace("\n"," / ") for c in row.cells]
            out.append("| " + " | ".join(cells) + " |")
print("\n".join(out))
