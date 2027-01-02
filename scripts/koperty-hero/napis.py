"""Zamienia napis na krzywe SVG z pliku kroju, razem z kerningiem. Wynik: JSON na standardowe wyjście.

python3 scripts/koperty-hero/napis.py <kroj.ttf> <napis>     (wymaga pakietu fontTools)
"""
import json
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

kroj, napis = TTFont(sys.argv[1]), sys.argv[2]
glify, cmap = kroj.getGlyphSet(), kroj.getBestCmap()
nazwy = [cmap[ord(z)] for z in napis]


def kerning(lewy, prawy):
    gpos = kroj["GPOS"].table
    numery = {i for f in gpos.FeatureList.FeatureRecord if f.FeatureTag == "kern" for i in f.Feature.LookupListIndex}
    for i in sorted(numery):
        for tabela in gpos.LookupList.Lookup[i].SubTable:
            tabela = getattr(tabela, "ExtSubTable", tabela)
            if tabela.LookupType != 2 or lewy not in tabela.Coverage.glyphs:
                continue
            if tabela.Format == 1:
                for para in tabela.PairSet[tabela.Coverage.glyphs.index(lewy)].PairValueRecord:
                    if para.SecondGlyph == prawy:
                        return getattr(para.Value1, "XAdvance", 0) or 0
            else:
                a, b = tabela.ClassDef1.classDefs.get(lewy, 0), tabela.ClassDef2.classDefs.get(prawy, 0)
                wpis = tabela.Class1Record[a].Class2Record[b].Value1
                return getattr(wpis, "XAdvance", 0) or 0
    return 0


pioro, x = SVGPathPen(glify), 0
for i, nazwa in enumerate(nazwy):
    glify[nazwa].draw(TransformPen(pioro, (1, 0, 0, 1, x, 0)))
    x += glify[nazwa].width + (kerning(nazwa, nazwy[i + 1]) if i + 1 < len(nazwy) else 0)
print(json.dumps({"d": pioro.getCommands(), "szer": x, "wersaliki": kroj["OS/2"].sCapHeight}))
