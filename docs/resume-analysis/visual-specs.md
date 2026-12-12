# Visual specs — measured from the three reference PDFs

Method: `pdfplumber` geometry pass (`scripts/resume-visual-specs.py`) over the Final PDFs on 2026-12-12. All numbers below are measured from the PDF content streams, not eyeballed. Note: an earlier interim report (ATS "9 pt body, #425363") was wrong — corrected here: ATS body is 10.5 pt #20262d.

## Global (all three)

- **Page size: US Letter 612×792 pt, portrait, no rotation** — all pages of all three files. (The WIP `server/resume-pdf.js` uses A4; new resume templates must use Letter.)
- **Fonts: LiberationSans only** (embedded subsets, Regular + Bold; multiple subset copies per file is a LibreOffice artifact) plus **OpenSymbol** for bullet glyphs (•). LiberationSans is metric-compatible with Arial → pdfkit's built-in Helvetica family is a close-enough stand-in; embedding actual LiberationSans TTFs in `server/fonts/` is an optional exact-match refinement.
- No images in any file. No curves. Text is all real selectable text with fill colors.
- Color roles are consistent across the three files: near-black body, slate secondary, dark navy name/title block, teal accent for section headings and rules (Full/Direct only).

## ATS (`Ashraf_Kandil_ATS_Resume.pdf`, 3 pages)

Pure text — **zero rects, lines, curves, images, hyperlinks**. This is the template's hard constraint.

- Margins: text left edge x=48 pt (both margins ≈48; content width ≈516). Indent ladder from word-edge clusters: body 48 → bullet indent ≈60 → continuation/wrapped ≈108–128.
- Sizes (chars observed): name 26 Bold (13 ch) · section headings 13 Bold · job titles 12 Bold · dates/company 11 Bold · **body 10.5 Regular (dominant, 7726 ch)** · bold run-in 10.5 Bold · contact block 10.0 · minor 9.0 · bullets OpenSymbol 10.5.
- Colors: body/near-black **#20262d** (8311 ch) · secondary **#425363** (1038 ch) · headings **#16354C** (256 ch).

## Full (`Ashraf_Kandil_Full_Resume.pdf`, 8 pages)

Single column, rules, teal accents, no live links (URLs rendered as plain text — hyperlinks=0).

- Margins: x=49→563 (49 pt both sides; rules run the full 514 pt content width).
- **Section rules**: 49→563 at y≈160/286/445 on p1, y≈466/597 on p7, and **at y=88 on every page 2–8** — i.e. continuation pages repeat the section heading with its rule at the top. Color **#b7d4d2** (pale teal). rects=8 (minor, same palette).
- Sizes: name 14 Bold · **section headings 15 Bold (309 ch)** · 12 Bold (job/project titles) · 10 Bold · **body 10.5 Regular (16393 ch)** · 9.5/9.0 secondary · bullets OpenSymbol 10.5.
- Colors: body **#25323d** · secondary **#536777** · **accent teal #12776f** (section headings, 2037 ch) · navy name block **#18384d** (845 ch).

## Direct (`Ashraf_Kandil_Direct_Resume.pdf`, 3 pages)

**Two columns** (measured): main column x≈38.9→379 (width ≈340 pt), sidebar x≈397.7→565.5 (width ≈168 pt), gutter ≈18 pt. Page margins: left 38.9, right ≈46.5.

- **Top accent rule**: #0e766f full width (38.9→573) at y=40 on every page. **Bottom rule**: #b4d5d1 at y=762.9. **Section rules** #b4d5d1 drawn per column (main column rules stop at x=379.4; sidebar rules span 397.7→565.5).
- **6 hyperlinks** (only file with live links): website + GitHub in header; 4 GitHub links for personal projects at x=398 (sidebar side of their rows).
- Sizes: name 13.5 Bold (36 ch) · **main section headings 11 Bold** · 13 Bold (sidebar headings/titles) · 12 Bold · body main **10.0 Regular** (5862 ch) · sidebar body 9.5 (2073 ch, +9.5 Bold 363) · minor 9.0/8.5 · bullets OpenSymbol 10.
- Colors: body **#26333f** · accent teal **#0e766f** (headings, 763 ch) · navy name block **#17354d** (527 ch) · secondary **#526774** (459 ch).

## Consequences for templates (design inputs)

1. All templates: `size: 'Letter'`. pdfkit default margins → per-type: ATS 48; Full 49; Direct left 39, right 47, top 40 (header rule), bottom 29.
2. ATS template: no `doc.rect/line`, no `doc.link()` — assert geometry stays zero in tests. Bullets as text glyph "•" (reference uses OpenSymbol •) or plain "-" for max parser compatibility (unresolved micro-decision).
3. Direct template: pdfkit side-by-side via two fixed column frames (340 + 18 + 168); rules only, no background fills; live links only for `social_links`/`project_links` URLs (allowlist).
4. Full template: repeating section heading + rule on continuation pages (the y=88 pattern) — needs a header-on-continue hook in the layout layer.
5. Font plan: ship with pdfkit built-in **Helvetica / Helvetica-Bold** (metrics ≈ LiberationSans); optional task to drop LiberationSans-Regular/Bold.ttf into `server/fonts/` for exactness (fonts are Redistributable under SIL/OFL-style exception).
6. Palette (hex, from the files): ATS #20262d / #425363 / #16354c · Full #25323d / #536777 / #12776f / #18384d, rule #b7d4d2 · Direct #26333f / #526774 / #0e766f / #17354d, rules #b4d5d1 + top #0e766f. Store as `template_settings` per type (§3.9 of DESIGN.md).
