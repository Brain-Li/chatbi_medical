from zipfile import ZipFile
from lxml import etree as E
from copy import deepcopy
from pathlib import Path
src=Path('C:/Users/Li/Desktop/智能问数产品介绍1123.pptx')
root=Path('D:/chatbi_medical/ppt-faq-final')
ns={'p':'http://schemas.openxmlformats.org/presentationml/2006/main','a':'http://schemas.openxmlformats.org/drawingml/2006/main','r':'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
with ZipFile(src) as original, ZipFile(root/'faq.pptx') as faq:
    # Resolve the actual slide part in displayed order.
    pres=E.fromstring(original.read('ppt/presentation.xml'))
    rid=pres.find('p:sldIdLst',ns)[10].get('{'+ns['r']+'}id')
    rels=E.fromstring(original.read('ppt/_rels/presentation.xml.rels'))
    target=next(x.get('Target') for x in rels if x.get('Id')==rid)
    part='ppt/'+target if not target.startswith('/') else target[1:]
    old=E.fromstring(original.read(part))
    new=E.fromstring(faq.read('ppt/slides/slide1.xml'))
    old_tree=old.find('p:cSld/p:spTree',ns)
    old_tree.getparent().replace(old_tree,deepcopy(new.find('p:cSld/p:spTree',ns)))
    data=E.tostring(old,xml_declaration=True,encoding='UTF-8',standalone=True)
    with ZipFile(root/'candidate.pptx','w') as out:
        for item in original.infolist():out.writestr(item,data if item.filename==part else original.read(item.filename))
with ZipFile(src) as a,ZipFile(root/'candidate.pptx') as b:
    changes=[n for n in a.namelist() if a.read(n)!=b.read(n)]
    assert changes==[part],changes
    print('Only changed package part:',part)
