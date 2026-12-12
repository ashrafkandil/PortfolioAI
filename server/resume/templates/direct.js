/**
 * Direct template: two independent columns (340 pt main + 18 pt gutter +
 * 168 pt sidebar), teal rules, and live links only for allowlisted hosts.
 */
import {
  Flow,
  bulletBlock,
  fontName,
  measureRuns,
  normalizeRuns,
  ruleBlock,
  safeLink,
  spacerBlock,
  stampPages,
  textBlock,
  drawRuns,
} from '../layout.js';

function bareUrl(url) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/\/+$/, '');
    return parsed.hostname + path;
  } catch {
    return url;
  }
}

/**
 * A single line made of segments, some of which become hyperlink annotations.
 * Kept on one line deliberately: the header and project rows are short.
 */
function linkLineBlock(segments, { size = 9.5, color = '#000', linkColor = '#000', allowlist = [] } = {}) {
  const runs = normalizeRuns(
    segments.map((segment) => ({ text: segment.text, color: segment.url ? linkColor : color })),
    { size }
  );
  return {
    height(doc, width) {
      return measureRuns(doc, runs, width, 0);
    },
    draw(doc, x, y, width) {
      doc.font(fontName('body')).fontSize(size);
      const boxes = [];
      let cursor = x;
      for (const segment of segments) {
        const segmentWidth = doc.widthOfString(segment.text);
        if (segment.url) {
          const url = safeLink(segment.url, allowlist);
          if (url) boxes.push({ x: cursor, width: segmentWidth, url });
        }
        cursor += segmentWidth;
      }
      drawRuns(doc, runs, x, y, width, { lineGap: 0 });
      for (const box of boxes) {
        doc.link(box.x, y, box.width, size * 1.25, box.url);
      }
    },
  };
}

function mainHeading(text, settings) {
  const heading = textBlock(text, {
    size: settings.sizes.section,
    bold: true,
    color: settings.colors.heading,
    spaceBefore: 8,
    spaceAfter: 1,
  });
  const rule = ruleBlock({ color: settings.colors.rule, lineWidth: 0.8, spaceAfter: 8 });
  heading.keepWithNext = true;
  return [heading, rule];
}

function sidebarHeading(text, settings) {
  const heading = textBlock(text, {
    size: settings.sizes.sidebarSection,
    bold: true,
    color: settings.colors.heading,
    spaceBefore: 9,
    spaceAfter: 1,
  });
  const rule = ruleBlock({ color: settings.colors.rule, lineWidth: 0.8, spaceAfter: 5 });
  heading.keepWithNext = true;
  return [heading, rule];
}

function summaryBlocks(section, settings, mainWidth) {
  return [
    textBlock(section.text, {
      size: settings.sizes.summary,
      color: settings.colors.body,
      lineGap: settings.lineGap,
      spaceAfter: 3,
    }),
  ];
}

function experienceGroups(section, settings) {
  return section.items.map((item, index) => {
    const blocks = [];
    blocks.push(
      textBlock(item.title, {
        size: settings.sizes.jobTitle,
        bold: true,
        color: settings.colors.body,
        spaceBefore: 0,
        spaceAfter: 1,
        keepWithNext: true,
      })
    );
    blocks.push(
      textBlock(item.location ? `${item.company} \u2014 ${item.location}` : item.company, {
        size: settings.sizes.meta,
        color: settings.colors.secondary,
        spaceAfter: 0,
        keepWithNext: true,
      })
    );
    blocks.push(
      textBlock(item.period, {
        size: 9,
        color: settings.colors.secondary,
        spaceAfter: 4,
        keepWithNext: true,
      })
    );
    item.bullets.forEach((bullet) => {
      if (bullet.style === 'paragraph') {
        blocks.push(
          textBlock(bullet.text, {
            size: settings.sizes.bullet,
            color: settings.colors.body,
            lineGap: settings.lineGap,
            spaceAfter: 0,
          })
        );
      } else {
        blocks.push(
          bulletBlock(bullet.text, {
            indent: settings.bullets.indent,
            textIndent: settings.bullets.textIndent,
            size: settings.sizes.bullet,
            color: settings.colors.body,
            lineGap: settings.lineGap,
            spaceAfter: 0,
          })
        );
      }
    });
    if (index < section.items.length - 1) blocks.push(spacerBlock(7));
    return blocks;
  });
}

function sidebarSkillsBlocks(section, settings) {
  const blocks = [];
  section.groups.forEach((group) => {
    blocks.push(
      textBlock(group.title, {
        size: 10,
        bold: true,
        color: settings.colors.secondary,
        spaceBefore: 3,
        spaceAfter: 1,
      })
    );
    blocks.push(
      textBlock(group.items.join(', '), {
        size: settings.sizes.sidebarBody,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 3,
      })
    );
  });
  return blocks;
}

function sidebarPersonalBlocks(section, settings, allowlist) {
  const blocks = [];
  section.items.forEach((item, index) => {
    blocks.push(
      textBlock(item.title, {
        size: settings.sizes.sidebarBody,
        bold: true,
        color: settings.colors.body,
        spaceBefore: index === 0 ? 0 : 5,
        spaceAfter: 1,
        keepWithNext: true,
      })
    );
    blocks.push(
      textBlock(item.shortText, {
        size: settings.sizes.sidebarBody,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 1,
      })
    );
    if (item.url) {
      blocks.push(
        linkLineBlock(
          [
            { text: 'GitHub repository   /  ' },
            { text: item.repo || item.title, url: item.url },
          ],
          {
            size: settings.sizes.small,
            color: settings.colors.secondary,
            linkColor: settings.colors.accent,
            allowlist,
          }
        )
      );
    }
  });
  return blocks;
}

function sidebarEducationBlocks(section, settings) {
  return section.items.map((item) =>
    bulletBlock(
      [
        { text: item.credential, bold: true },
        { text: ' \u2014 ' + item.school + (item.location ? ', ' + item.location : '') },
        ...(item.notes ? [{ text: ' \u2014 ' + item.notes }] : []),
      ],
      {
        indent: 8,
        textIndent: 16,
        size: settings.sizes.sidebarBody,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 2,
      }
    )
  );
}

function sidebarDevelopmentBlocks(section, settings) {
  if (section.certifications.length === 0) return [];
  return [
    textBlock(section.certifications.map((item) => item.name).join('; ') + '.', {
      size: settings.sizes.sidebarBody,
      color: settings.colors.body,
      lineGap: settings.lineGap,
      spaceAfter: 2,
    }),
  ];
}

function sidebarFor(section, settings, allowlist) {
  switch (section.kind) {
    case 'skills':
      return sidebarSkillsBlocks(section, settings);
    case 'personal_projects':
      return sidebarPersonalBlocks(section, settings, allowlist);
    case 'education':
      return sidebarEducationBlocks(section, settings);
    case 'development':
      return sidebarDevelopmentBlocks(section, settings);
    default:
      return [];
  }
}

export function render(doc, resume, settings) {
  const margins = settings.page.margins;
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;
  const columns = settings.columns;
  const mainX = margins.left;
  const sidebarX = mainX + columns.main + columns.gutter;
  const contentTop = settings.contentTop ?? margins.top;
  const contentBottom = pageHeight - 45;
  const allowlist = settings.links?.allowlist ?? [];

  const main = new Flow({
    doc,
    x: mainX,
    width: columns.main,
    top: contentTop,
    bottom: contentBottom,
    continuationTop: settings.mainContinuationTop ?? 78,
  });
  const sidebar = new Flow({
    doc,
    x: sidebarX,
    width: columns.sidebar,
    top: settings.sidebarTop ?? 120,
    bottom: contentBottom,
    continuationTop: settings.sidebarContinuationTop ?? 89,
  });

  // --- Main column: identity, summary, experience -------------------------
  main.add(
    textBlock(resume.profile.name.toUpperCase(), {
      size: settings.sizes.name,
      bold: true,
      color: settings.colors.name,
      spaceAfter: 1,
    })
  );
  main.add(
    textBlock(resume.profile.title, {
      size: settings.sizes.title ?? 13.5,
      bold: true,
      color: settings.colors.secondary,
      spaceAfter: 5,
    })
  );
  const contact = [resume.profile.location, resume.profile.phone, resume.profile.email].filter(Boolean);
  main.add(
    textBlock(contact.join('  |  '), {
      size: settings.sizes.contact,
      color: settings.colors.secondary,
      lineGap: 1,
      spaceAfter: 1,
    })
  );
  const linkSegments = [];
  if (resume.profile.website) {
    linkSegments.push({ text: 'Portfolio:  ' });
    linkSegments.push({ text: bareUrl(resume.profile.website), url: resume.profile.website });
  }
  if (resume.profile.github) {
    if (linkSegments.length > 0) linkSegments.push({ text: '    |   ' });
    linkSegments.push({ text: 'GitHub:  ' });
    linkSegments.push({ text: bareUrl(resume.profile.github), url: resume.profile.github });
  }
  if (linkSegments.length > 0) {
    main.add(
      linkLineBlock(linkSegments, {
        size: settings.sizes.contact,
        color: settings.colors.secondary,
        linkColor: settings.colors.accent,
        allowlist,
      })
    );
  }

  const mainSections = resume.sections.filter((section) => section.region === 'main');
  for (const section of mainSections) {
    const heading = mainHeading(section.title, settings);
    main.add(heading[0], { keepWithNext: heading[1] });
    main.add(heading[1]);
    if (section.kind === 'summary') {
      main.addMany(summaryBlocks(section, settings));
    } else if (section.kind === 'experience') {
      experienceGroups(section, settings).forEach((group) =>
        main.addGroup(group, { continuation: mainHeading(section.title, settings) })
      );
    }
  }

  // --- Sidebar column -----------------------------------------------------
  const sidebarSections = resume.sections.filter((section) => section.region === 'sidebar');
  for (const section of sidebarSections) {
    const heading = sidebarHeading(section.title, settings);
    const content = sidebarFor(section, settings, allowlist);
    const continuation = sidebarHeading(section.continuationTitle || section.title, settings);
    sidebar.add(heading[0], { keepWithNext: heading[1] });
    sidebar.add(heading[1]);
    sidebar.addMany(content, { continuation });
  }

  // --- Compose the physical pages -----------------------------------------
  const pageCount = Math.max(main.pages.length, sidebar.pages.length, 1);
  for (let index = 1; index < pageCount; index += 1) doc.addPage();
  for (let index = 0; index < pageCount; index += 1) {
    doc.switchToPage(index);
    main.draw(doc, index);
    sidebar.draw(doc, index);
  }

  stampPages(doc, (pageDoc, index, total) => {
    pageDoc
      .save()
      .strokeColor(settings.colors.topRule)
      .lineWidth(1)
      .moveTo(margins.left, margins.top)
      .lineTo(pageWidth - margins.right, margins.top)
      .stroke()
      .restore();
    if (index > 0) {
      pageDoc
        .font(fontName('bold'))
        .fontSize(19)
        .fillColor(settings.colors.name)
        .text(settings.furniture.headerName, mainX, 47, { width: columns.main, lineBreak: false });
      pageDoc
        .font(fontName('body'))
        .fontSize(9.5)
        .fillColor(settings.colors.secondary)
        .text(settings.furniture.headerRole, mainX, 68, { width: columns.main, lineBreak: false });
    }
    pageDoc
      .save()
      .strokeColor(settings.colors.rule)
      .lineWidth(0.8)
      .moveTo(margins.left, pageHeight - 29.1)
      .lineTo(pageWidth - margins.right, pageHeight - 29.1)
      .stroke()
      .restore();
    const footer = settings.furniture.footer
      .replace('{page}', String(index + 1))
      .replace('{pages}', String(total));
    pageDoc
      .font(fontName('body'))
      .fontSize(9)
      .fillColor(settings.colors.secondary)
      .text(footer, margins.left, pageHeight - 18, {
        width: pageWidth - margins.left - margins.right,
        align: 'center',
        lineBreak: false,
      });
  });
}
