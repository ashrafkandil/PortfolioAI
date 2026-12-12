/**
 * Small layout layer over pdfkit.
 *
 * Blocks are measured before they are placed, so a heading is never left at the
 * bottom of a page and a bullet never dangles from its entry. A Flow owns one
 * column; the Direct template paginates two flows independently and then draws
 * them side by side.
 *
 * All text uses the bundled LiberationSans TTFs (metric-compatible with Arial)
 * so PDFs contain real, selectable, Unicode text with embedded fonts. No images
 * and no HTML pipeline are involved.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.join(__dirname, '..', 'fonts');

const FONT_FILES = {
  Body: 'LiberationSans-Regular.ttf',
  'Body-Bold': 'LiberationSans-Bold.ttf',
  'Body-Italic': 'LiberationSans-Italic.ttf',
  'Body-BoldItalic': 'LiberationSans-BoldItalic.ttf',
};

const STANDARD_FALLBACK = {
  Body: 'Helvetica',
  'Body-Bold': 'Helvetica-Bold',
  'Body-Italic': 'Helvetica-Oblique',
  'Body-BoldItalic': 'Helvetica-BoldOblique',
};

const registered = new WeakSet();

export function registerFonts(doc) {
  if (registered.has(doc)) return;
  for (const [name, file] of Object.entries(FONT_FILES)) {
    const fullPath = path.join(FONT_DIR, file);
    if (fs.existsSync(fullPath)) doc.registerFont(name, fullPath);
  }
  registered.add(doc);
}

export function fontName(style = 'body') {
  const hasBundled = fs.existsSync(path.join(FONT_DIR, FONT_FILES.Body));
  if (!hasBundled) return STANDARD_FALLBACK[style] ?? STANDARD_FALLBACK.Body;
  const map = {
    body: 'Body',
    bold: 'Body-Bold',
    italic: 'Body-Italic',
    bolditalic: 'Body-BoldItalic',
  };
  return map[style] ?? style;
}

export function normalizeRuns(content, defaults = {}) {
  const list = typeof content === 'string' ? [{ text: content }] : content;
  return list
    .filter((run) => run && run.text !== undefined && run.text !== '')
    .map((run) => ({
      text: String(run.text),
      font: run.font ?? fontName(run.italic ? 'italic' : defaults.bold ? 'bold' : 'body'),
      size: run.size ?? defaults.size ?? 10,
      color: run.color ?? defaults.color ?? '#000000',
      link: run.link,
    }));
}

function runText(runs) {
  return runs.map((run) => run.text).join('');
}

export function measureRuns(doc, runs, width, lineGap) {
  if (runs.length === 0) return 0;
  const probe = runs.reduce((best, run) => (run.size > best.size ? run : best), runs[0]);
  doc.font(probe.font).fontSize(probe.size);
  return doc.heightOfString(runText(runs), { width, lineGap });
}

export function drawRuns(doc, runs, x, y, width, { align = 'left', lineGap = 0, continued = false } = {}) {
  if (runs.length === 0) return;
  runs.forEach((run, index) => {
    doc.font(run.font).fontSize(run.size).fillColor(run.color);
    const isLast = index === runs.length - 1;
    if (index === 0) {
      doc.text(run.text, x, y, {
        width,
        align,
        lineGap,
        continued: continued || !isLast,
      });
    } else {
      doc.text(run.text, {
        align,
        lineGap,
        continued: continued || !isLast,
      });
    }
  });
}

/**
 * A wrapped paragraph, optionally made of styled runs (bold lead-in + normal
 * text). `spaceBefore`/`spaceAfter` participate in pagination.
 */
export function textBlock(content, options = {}) {
  const {
    size = 10,
    color = '#000000',
    bold = false,
    italic = false,
    align = 'left',
    lineGap = 0,
    spaceBefore = 0,
    spaceAfter = 0,
    indent = 0,
    keepWithNext = false,
  } = options;
  const runs = normalizeRuns(content, { size, color, bold, italic });
  return {
    keepWithNext,
    height(doc, width) {
      return spaceBefore + measureRuns(doc, runs, width - indent, lineGap) + spaceAfter;
    },
    draw(doc, x, y, width) {
      drawRuns(doc, runs, x + indent, y + spaceBefore, width - indent, { align, lineGap });
    },
  };
}

/** A bullet. `glyph: null` renders a paragraph without a marker. */
export function bulletBlock(content, options = {}) {
  const {
    glyph = '\u2022',
    indent = 12,
    textIndent = 26,
    size = 10,
    color = '#000000',
    glyphColor = color,
    bold = false,
    italic = false,
    lineGap = 0,
    spaceAfter = 2,
    keepWithNext = false,
  } = options;
  const runs = normalizeRuns(content, { size, color, bold, italic });
  return {
    keepWithNext,
    height(doc, width) {
      const textHeight = measureRuns(doc, runs, width - textIndent, lineGap);
      const glyphHeight = glyph ? doc.font(fontName('body')).fontSize(size).heightOfString(glyph) : 0;
      return Math.max(textHeight, glyphHeight) + spaceAfter;
    },
    draw(doc, x, y, width) {
      if (glyph) {
        doc
          .font(fontName('body'))
          .fontSize(size)
          .fillColor(glyphColor)
          .text(glyph, x + indent, y, { width: textIndent - indent - 4, lineBreak: false });
      }
      drawRuns(doc, runs, x + textIndent, y, width - textIndent, { lineGap });
    },
  };
}

export function ruleBlock({ color = '#b7d4d2', lineWidth = 0.8, spaceBefore = 0, spaceAfter = 0 } = {}) {
  return {
    height() {
      return spaceBefore + lineWidth + spaceAfter;
    },
    draw(doc, x, y, width) {
      doc
        .save()
        .strokeColor(color)
        .lineWidth(lineWidth)
        .moveTo(x, y + spaceBefore + lineWidth / 2)
        .lineTo(x + width, y + spaceBefore + lineWidth / 2)
        .stroke()
        .restore();
    },
  };
}

export function spacerBlock(height = 6) {
  return {
    height() {
      return height;
    },
    draw() {},
  };
}

/** A fixed-height block for headers that are laid out by hand. */
export function customBlock(height, draw) {
  return {
    height() {
      return height;
    },
    draw,
  };
}

/**
 * One column of blocks. `add` moves to a new page when the block (plus the
 * following block, when keepWithNext is set) does not fit. A page break inserts
 * the current section's continuation heading.
 */
export class Flow {
  constructor({ doc, x, width, top, bottom, continuationTop = top }) {
    this.doc = doc;
    this.x = x;
    this.width = width;
    this.top = top;
    this.bottom = bottom;
    this.continuationTop = continuationTop;
    this.pages = [{ y: top, ops: [] }];
    this.y = top;
  }

  get page() {
    return this.pages[this.pages.length - 1];
  }

  place(block) {
    const height = block.height(this.doc, this.width);
    this.page.ops.push({ block, y: this.y });
    this.y += height;
    return height;
  }

  newPage(continuation = []) {
    const start = continuation.length > 0 ? this.continuationTop : this.top;
    this.pages.push({ y: start, ops: [] });
    this.y = start;
    for (const block of continuation) this.place(block);
  }

  add(block, { continuation = [], keepWithNext = null } = {}) {
    const height = block.height(this.doc, this.width);
    const nextHeight = keepWithNext ? keepWithNext.height(this.doc, this.width) : 0;
    if (this.y + height + nextHeight > this.bottom && this.page.ops.length > 0) {
      this.newPage(continuation);
    }
    this.place(block);
  }

  /** Add blocks in order, honouring each block's keepWithNext flag. */
  addMany(blocks, { continuation = [] } = {}) {
    blocks.forEach((block, index) => {
      this.add(block, {
        continuation,
        keepWithNext: block.keepWithNext ? blocks[index + 1] ?? null : null,
      });
    });
  }

  /**
   * Keep a whole entry on one page when it fits on a fresh page, otherwise let
   * it split. This mirrors the reference PDFs, which never leave a job title or
   * a technologies line orphaned at the bottom of a page.
   */
  addGroup(blocks, { continuation = [] } = {}) {
    if (blocks.length === 0) return;
    const height = blocks.reduce((total, block) => total + block.height(this.doc, this.width), 0);
    const continuationHeight = continuation.reduce(
      (total, block) => total + block.height(this.doc, this.width),
      0
    );
    const available = this.bottom - this.y;
    const fitsFresh = height <= this.bottom - (this.continuationTop + continuationHeight);
    if (this.page.ops.length > 0 && height > available && fitsFresh) {
      this.newPage(continuation);
    }
    this.addMany(blocks, { continuation });
  }

  /** Force a new page only when the current one already has content. */
  pageBreak() {
    if (this.page.ops.length > 0) this.newPage([]);
  }

  draw(doc, pageIndex, x = this.x) {
    const page = this.pages[pageIndex];
    if (!page) return;
    for (const { block, y } of page.ops) block.draw(doc, x, y, this.width);
  }
}

/**
 * Create one physical page per flow page, then draw every flow page. Only call
 * this for a single-flow template; multi-column templates compose pages
 * themselves because the flows paginate independently.
 */
export function paginate(doc, flow) {
  for (let index = 1; index < flow.pages.length; index += 1) doc.addPage();
  for (let index = 0; index < flow.pages.length; index += 1) {
    doc.switchToPage(index);
    flow.draw(doc, index);
  }
}

/** Make a new pdfkit document with the bundled fonts registered. */
export function createDocument(settings, info) {
  // Imported lazily so the layout helpers can be unit-tested without pdfkit.
  const PDFDocument = settings.PDFDocument;
  const doc = new PDFDocument({
    size: settings.page?.size ?? 'Letter',
    margins: settings.page?.margins ?? { top: 48, bottom: 46, left: 48, right: 48 },
    bufferPages: true,
    info,
  });
  registerFonts(doc);
  return doc;
}

/** Validate a link URL against the template's host allowlist. */
export function safeLink(url, allowlist = []) {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();
    return allowlist.some((allowed) => host === allowed.toLowerCase()) ? url : null;
  } catch {
    return null;
  }
}

/** Stamp page furniture after all content exists. */
export function stampPages(doc, drawPage) {
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index += 1) {
    doc.switchToPage(index);
    // The footer is deliberately outside the content box; relax the margin so
    // pdfkit does not think it no longer fits and insert a blank page.
    doc.page.margins.bottom = 0;
    drawPage(doc, index, range.count);
  }
}
