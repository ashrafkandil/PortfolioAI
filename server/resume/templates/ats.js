/**
 * ATS template: one column, no rules, no hyperlinks, no images.
 *
 * The reference PDF is pure text; the template keeps that constraint so PDF
 * parsers see a single, logical reading order.
 */
import { Flow, bulletBlock, fontName, paginate, spacerBlock, stampPages, textBlock } from '../layout.js';

function sectionContinuation(section) {
  const title = section.continuationTitle || section.title;
  return [textBlock(title, { size: 13, bold: true, color: '#16354c', spaceAfter: 4 })];
}

function summaryBlocks(section, settings) {
  return [textBlock(section.text, { size: settings.sizes.summary, color: settings.colors.body, lineGap: settings.lineGap, spaceAfter: 4 })];
}

function skillsBlocks(section, settings) {
  return section.groups.map((group) =>
    textBlock(
      [
        { text: group.title + ': ', bold: true },
        { text: group.items.join(', ') },
      ],
      {
        size: settings.sizes.body,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 3,
      }
    )
  );
}

function experienceGroups(section, settings) {
  return section.items.map((item, index) => {
    const blocks = [];
    const title = textBlock(item.title, {
      size: settings.sizes.jobTitle,
      bold: true,
      color: settings.colors.heading,
      spaceBefore: 0,
      spaceAfter: 0,
      keepWithNext: true,
    });
    const meta = textBlock(
      [
        { text: item.company, bold: true },
        { text: ' \u2014 ' },
        { text: item.location },
        { text: ' | ' },
        { text: item.period, bold: true },
      ],
      {
        size: settings.sizes.meta,
        color: settings.colors.secondary,
        lineGap: 1,
        spaceAfter: 2,
        keepWithNext: true,
      }
    );
    blocks.push(title, meta);
    item.bullets.forEach((bullet) => {
      blocks.push(
        bulletBlock(bullet.text, {
          glyph: bullet.style === 'paragraph' ? null : settings.bullets.glyph,
          indent: settings.bullets.indent,
          textIndent: bullet.style === 'paragraph' ? 0 : settings.bullets.textIndent,
          size: settings.sizes.bullet,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 0,
        })
      );
    });
    if (index < section.items.length - 1) blocks.push(spacerBlock(5));
    return blocks;
  });
}

function personalBlocks(section, settings) {
  const blocks = [];
  section.items.forEach((item, index) => {
    blocks.push(
      textBlock(
        [
          { text: item.title, bold: true },
          { text: ' \u2014 ' + item.shortText },
        ],
        {
          size: settings.sizes.body,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceBefore: index === 0 ? 0 : 3,
          spaceAfter: 1,
        }
      )
    );
    if (item.url) {
      blocks.push(
        textBlock(`GitHub: ${item.url}`, {
          size: settings.sizes.small,
          color: settings.colors.secondary,
          spaceAfter: 2,
        })
      );
    }
  });
  return blocks;
}

function educationDevelopmentBlocks(section, settings) {
  const blocks = [];
  for (const item of section.education) {
    const runs = [
      { text: item.credential, bold: true },
      { text: ' \u2014 ' + item.school + (item.location ? ', ' + item.location : '') },
    ];
    if (item.notes) runs.push({ text: ' \u2014 ' + item.notes });
    blocks.push(
      bulletBlock(runs, {
        indent: settings.bullets.indent,
        textIndent: settings.bullets.textIndent,
        size: settings.sizes.body,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 2,
      })
    );
  }
  if (section.certifications.length > 0) {
    const label = section.options?.developmentLabel ?? 'Professional development';
    blocks.push(
      bulletBlock(
        [
          { text: label, bold: true },
          { text: ' \u2014 ' + section.certifications.map((item) => item.name).join('; ') + '.' },
        ],
        {
          indent: settings.bullets.indent,
          textIndent: settings.bullets.textIndent,
          size: settings.sizes.body,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 0,
        }
      )
    );
  }
  return blocks;
}

function blocksFor(section, settings) {
  switch (section.kind) {
    case 'summary':
      return summaryBlocks(section, settings);
    case 'skills':
      return skillsBlocks(section, settings);
    case 'experience':
      return null;
    case 'personal_projects':
      return personalBlocks(section, settings);
    case 'education_development':
      return educationDevelopmentBlocks(section, settings);
    default:
      return [];
  }
}

export function render(doc, resume, settings) {
  const margins = settings.page.margins;
  const width = doc.page.width - margins.left - margins.right;
  const flow = new Flow({
    doc,
    x: margins.left,
    width,
    top: margins.top,
    bottom: doc.page.height - margins.bottom,
  });

  flow.add(
    textBlock(resume.profile.name.toUpperCase(), {
      size: settings.sizes.name,
      bold: true,
      color: settings.colors.name,
      spaceAfter: 1,
    })
  );
  flow.add(
    textBlock(resume.profile.title, {
      size: settings.sizes.title ?? 12,
      bold: true,
      color: settings.colors.heading,
      spaceAfter: 4,
    })
  );
  const contact = [resume.profile.location, resume.profile.phone, resume.profile.email].filter(Boolean);
  flow.add(
    textBlock(contact.join('  |  '), {
      size: settings.sizes.contact,
      color: settings.colors.secondary,
      lineGap: 1,
      spaceAfter: 2,
    })
  );
  const links = [];
  if (resume.profile.website) links.push(`Portfolio: ${resume.profile.website}`);
  if (resume.profile.github) links.push(`GitHub: ${resume.profile.github}`);
  if (links.length > 0) {
    flow.add(
      textBlock(links.join('  |  '), {
        size: settings.sizes.contact,
        color: settings.colors.secondary,
        spaceAfter: 1,
      })
    );
  }

  resume.sections.forEach((section) => {
    const blocks = blocksFor(section, settings);
    const groups = section.kind === 'experience' ? experienceGroups(section, settings) : null;
    const heading = textBlock(section.title, {
      size: settings.sizes.section,
      bold: true,
      color: settings.colors.heading,
      spaceBefore: 8,
      spaceAfter: 4,
    });
    const continuation = sectionContinuation(section);
    const firstBlock = groups ? groups[0]?.[0] ?? null : blocks[0] ?? null;
    flow.add(heading, { keepWithNext: firstBlock });
    if (groups) {
      groups.forEach((group) => flow.addGroup(group, { continuation }));
    } else {
      flow.addMany(blocks, { continuation });
    }
  });

  paginate(doc, flow);

  stampPages(doc, (pageDoc, index, total) => {
    const footer = settings.furniture.footer
      .replace('{page}', String(index + 1))
      .replace('{pages}', String(total));
    pageDoc
      .font(fontName('body'))
      .fontSize(9)
      .fillColor(settings.colors.secondary)
      .text(footer, margins.left, pageDoc.page.height - 30, {
        width,
        align: 'center',
        lineBreak: false,
      });
  });
}
