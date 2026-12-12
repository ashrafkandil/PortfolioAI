# Compact visual-spec extraction for the three reference resumes.
# Prints per-PDF: page geometry, font inventory, color inventory, rule/line geometry,
# column inference from text x-positions, links, images. stdout only.
import sys, collections
import pdfplumber

PDFS = {
    "ATS": r"C:\Users\a_kan\Documents\Resume and Site\New Resume\Final\Ashraf_Kandil_ATS_Resume.pdf",
    "FULL": r"C:\Users\a_kan\Documents\Resume and Site\New Resume\Final\Ashraf_Kandil_Full_Resume.pdf",
    "DIRECT": r"C:\Users\a_kan\Documents\Resume and Site\New Resume\Final\Ashraf_Kandil_Direct_Resume.pdf",
}

def hexcolor(c):
    if c is None: return "?"
    if isinstance(c, (tuple, list)):
        if len(c) == 3:
            return "#%02x%02x%02x" % tuple(int(round(v * 255)) for v in c)
        if len(c) == 1:
            return "#%02x" % int(round(c[0] * 255))
    return str(c)

for name, path in PDFS.items():
    print("=" * 20, name, "=" * 20)
    with pdfplumber.open(path) as pdf:
        print("pages:", len(pdf.pages))
        fonts = collections.Counter()
        colors = collections.Counter()
        sizes = collections.Counter()
        xs_hist = []
        rects = lines = curves = images = links_n = 0
        link_items = []
        page_meta = []
        for pno, p in enumerate(pdf.pages):
            page_meta.append((pno + 1, round(p.width, 1), round(p.height, 1),
                              getattr(p, "rotate", 0)))
            for ch in p.chars:
                fonts[(ch["fontname"],)] += 1
                sizes[(round(ch["size"], 2), ch["fontname"])] += 1
                colors[(ch.get("non_stroking_color"), ch.get("stroking_color"))] += 1
            rects += len(p.rects); lines += len(p.lines); curves += len(p.curves)
            images += len(p.images)
            for l in p.hyperlinks:
                links_n += 1
                link_items.append((pno + 1, l.get("uri", "")[:80], round(l.get("x0", 0))))
            for r in p.rects:
                if r["height"] <= 2 and r["width"] > 50:
                    print("  RULE p%d y=%.1f x=%.1f-%.1f w=%.1f fill=%s" %
                          (pno + 1, r["top"], r["x0"], r["x1"], r["width"], hexcolor(r.get("non_stroking_color"))))
            for ln in p.lines:
                if ln["width"] > 50 or abs(ln["x1"] - ln["x0"]) > 50:
                    print("  LINE p%d (%.1f,%.1f)-(%.1f,%.1f) c=%s" %
                          (pno + 1, ln["x0"], ln["top"], ln["x1"], ln["bottom"], hexcolor(ln.get("stroking_color"))))
            # left-edge x of every word, for column inference
            for w in p.extract_words():
                xs_hist.append(round(w["x0"]))
        print("page sizes (w,h,rot):", page_meta[:4], "..." if len(page_meta) > 4 else "")
        print("fonts:", [(k[0], v) for k, v in fonts.most_common(8)])
        print("sizes (size,font,count) top12:", sizes.most_common(12))
        print("text colors top8:")
        for (nc, sc), v in colors.most_common(8):
            print("   fill=%s stroke=%s n=%d" % (hexcolor(nc), hexcolor(sc), v))
        print("rects=%d lines=%d curves=%d images=%d hyperlinks=%d" % (rects, lines, curves, images, links_n))
        for li in link_items[:20]:
            print("  LINK p%d x=%s %s" % (li[0], li[2], li[1]))
        # column inference: histogram of word left edges bucketed to 4pt
        buckets = collections.Counter((x // 4) * 4 for x in xs_hist)
        cols = [(b, c) for b, c in sorted(buckets.items()) if c > 15]
        print("word-left-edge clusters (x,count>15):", cols[:14])
