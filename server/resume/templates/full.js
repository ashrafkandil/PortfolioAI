/**
 * Full template: single column, teal section rules, detailed experience,
 * enterprise project write-ups and a multi-page personal portfolio.
 */
import { Flow, bulletBlock, fontName, paginate, ruleBlock, spacerBlock, stampPages, textBlock } from '../layout.js';

function labelBlock(text, settings) {
  return textBlock(text, {
    size: 9,
    bold: true,
    color: settings.colors.accent,
    spaceAfter: 2,
  });
}

function headingBlocks(title, settings, { spaceBefore = 10 } = {}) {
  const heading = textBlock(title, {
    size: settings.sizes.section,
    bold: true,
    color: settings.colors.heading,
    spaceBefore,
    spaceAfter: 1,
  });
  const rule = ruleBlock({ color: settings.colors.rule, lineWidth: 0.8, spaceAfter: 5 });
  heading.keepWithNext = true;
  return [heading, rule];
}

function continuationBlocks(section, settings, domainLabel = '') {
  const blocks = [];
  if (domainLabel) blocks.push(labelBlock(domainLabel, settings));
  else if (section.options?.pageLabel) blocks.push(labelBlock(section.options.pageLabel, settings));
  blocks.push(
    textBlock(section.continuationTitle || section.title, {
      size: settings.sizes.section,
      bold: true,
      color: settings.colors.heading,
      spaceAfter: 1,
    })
  );
  blocks.push(ruleBlock({ color: settings.colors.rule, lineWidth: 0.8, spaceAfter: 5 }));
  return blocks;
}

function summaryBlocks(section, settings) {
  return [
    textBlock(section.text, {
      size: settings.sizes.summary,
      color: settings.colors.body,
      lineGap: settings.lineGap,
      spaceAfter: 4,
    }),
  ];
}

function skillsGridBlock(section, settings) {
  const gutter = 12;
  const indent = 4.5;
  const columns = () => {
    const middle = Math.ceil(section.groups.length / 2);
    return [section.groups.slice(0, middle), section.groups.slice(middle)];
  };
  const blockFor = (group) => [
    textBlock(group.title, {
      size: 10,
      bold: true,
      color: settings.colors.secondary,
      spaceAfter: 1,
    }),
    textBlock(group.items.join(', '), {
      size: settings.sizes.small,
      color: settings.colors.body,
      lineGap: settings.lineGap,
      spaceAfter: 5,
    }),
  ];
  return {
    height(doc, width) {
      const columnWidth = (width - indent * 2 - gutter) / 2;
      const heights = columns().map((groups) =>
        groups.reduce(
          (total, group) =>
            total + blockFor(group).reduce((sum, block) => sum + block.height(doc, columnWidth), 0),
          0
        )
      );
      return Math.max(...heights, 0) + 4;
    },
    draw(doc, x, y, width) {
      const columnWidth = (width - indent * 2 - gutter) / 2;
      const columnX = [x + indent, x + indent + columnWidth + gutter];
      columns().forEach((groups, columnIndex) => {
        let top = y;
        for (const group of groups) {
          for (const block of blockFor(group)) {
            const height = block.height(doc, columnWidth);
            block.draw(doc, columnX[columnIndex], top, columnWidth);
            top += height;
          }
        }
      });
    },
  };
}

function experienceGroups(section, settings) {
  return section.items.map((item, index) => {
    const blocks = [];
    blocks.push(
      textBlock(item.company, {
        size: settings.sizes.jobTitle,
        bold: true,
        color: settings.colors.name,
        spaceBefore: 0,
        spaceAfter: 1,
        keepWithNext: true,
      })
    );
    blocks.push(
      textBlock(
        [
          { text: item.title, bold: true },
          { text: '  |  ' },
          { text: item.period },
          { text: '  |  ' },
          { text: item.location },
        ],
        {
          size: settings.sizes.meta,
          color: settings.colors.secondary,
          spaceAfter: 3,
          keepWithNext: true,
        }
      )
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
    if (item.techLine) {
      blocks.push(
        textBlock(
          [
            { text: 'Technologies:  ', bold: true },
            { text: item.techLine },
          ],
          {
            size: settings.sizes.small,
            color: settings.colors.secondary,
            lineGap: 1,
            spaceAfter: 3,
          }
        )
      );
    }
    if (index < section.items.length - 1) blocks.push(spacerBlock(7));
    return blocks;
  });
}

function enterpriseGroups(section, settings) {
  return section.items.map((item, index) => {
    const blocks = [];
    blocks.push(
      textBlock(item.title, {
        size: settings.sizes.jobTitle,
        bold: true,
        color: settings.colors.name,
        spaceBefore: 0,
        spaceAfter: 0,
        keepWithNext: true,
      })
    );
    if (item.tagline) {
      blocks.push(
        textBlock(item.tagline, {
          size: settings.sizes.meta,
          italic: true,
          color: settings.colors.secondary,
          spaceAfter: 2,
          keepWithNext: true,
        })
      );
    }
    blocks.push(
      textBlock(item.summary, {
        size: settings.sizes.body,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 2,
      })
    );
    blocks.push(
      textBlock(
        [
          { text: 'Key capabilities:  ', bold: true },
          { text: item.capabilities },
        ],
        {
          size: settings.sizes.body,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 2,
        }
      )
    );
    blocks.push(
      textBlock(
        [
          { text: 'Technologies:  ', bold: true },
          { text: item.tech.join(', ') + '.' },
        ],
        {
          size: settings.sizes.small,
          color: settings.colors.secondary,
          lineGap: 1,
          spaceAfter: 3,
        }
      )
    );
    if (index < section.items.length - 1) blocks.push(spacerBlock(7));
    return blocks;
  });
}

function educationBlocks(section, settings) {
  return section.items.map((item) =>
    bulletBlock(
      [
        { text: item.credential, bold: true },
        { text: ' \u2014 ' + item.school + (item.location ? ', ' + item.location : '') },
        ...(item.notes ? [{ text: ' \u2014 ' + item.notes }] : []),
      ],
      {
        indent: settings.bullets.indent,
        textIndent: settings.bullets.textIndent,
        size: settings.sizes.body,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 2,
      }
    )
  );
}

function developmentBlocks(section, settings) {
  const labels = section.options?.labels ?? {};
  const blocks = [];
  if (section.certifications.length > 0) {
    blocks.push(
      textBlock(
        [
          { text: (labels.certifications ?? 'Professional development') + ':', bold: true },
          { text: ' ' + section.certifications.map((item) => item.name).join('; ') + '.' },
        ],
        {
          size: settings.sizes.development ?? settings.sizes.body,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 2,
        }
      )
    );
  }
  if (section.custom.length > 0) {
    blocks.push(
      textBlock(
        [
          { text: (labels.custom ?? 'Additional engineering experience') + ':', bold: true },
          { text: ' ' + section.custom.map((item) => item.text).join(' ') },
        ],
        {
          size: settings.sizes.development ?? settings.sizes.body,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 2,
        }
      )
    );
  }
  if (section.affiliations.length > 0) {
    blocks.push(
      textBlock(
        [
          { text: (labels.affiliations ?? 'Earlier professional affiliations') + ':', bold: true },
          { text: ' ' + section.affiliations.map((item) => item.name).join(', ') + '.' },
        ],
        {
          size: settings.sizes.development ?? settings.sizes.body,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 2,
        }
      )
    );
  }
  return blocks;
}

function personalGroups(section, settings) {
  return section.items.map((item, index) => {
    const blocks = [];
    blocks.push(
      textBlock(item.title, {
        size: settings.sizes.jobTitle,
        bold: true,
        color: settings.colors.name,
        spaceBefore: 0,
        spaceAfter: 0,
        keepWithNext: true,
      })
    );
    blocks.push(
      textBlock(item.tagline, {
        size: settings.sizes.meta,
        italic: true,
        color: settings.colors.secondary,
        spaceAfter: 2,
        keepWithNext: true,
      })
    );
    blocks.push(
      textBlock(item.summary, {
        size: settings.sizes.body,
        color: settings.colors.body,
        lineGap: settings.lineGap,
        spaceAfter: 2,
      })
    );
    item.bullets.forEach((bullet) => {
      blocks.push(
        bulletBlock(bullet, {
          indent: settings.bullets.indent,
          textIndent: settings.bullets.textIndent,
          size: settings.sizes.bullet,
          color: settings.colors.body,
          lineGap: settings.lineGap,
          spaceAfter: 0,
        })
      );
    });
    blocks.push(
      textBlock(
        [
          { text: 'Technologies:  ', bold: true },
          { text: item.tech.join(', ') + '.' },
        ],
        {
          size: settings.sizes.small,
          color: settings.colors.secondary,
          lineGap: 1,
          spaceAfter: 1,
        }
      )
    );
    if (item.url) {
      blocks.push(
        textBlock(`GitHub: ${item.url}`, {
          size: settings.sizes.small,
          color: settings.colors.secondary,
          spaceAfter: 3,
        })
      );
    }
    if (index < section.items.length - 1) blocks.push(spacerBlock(7));
    return blocks;
  });
}

function blocksFor(section, settings) {
  switch (section.kind) {
    case 'summary':
      return summaryBlocks(section, settings);
    case 'skills':
      return [skillsGridBlock(section, settings)];
    case 'experience':
      return null;
    case 'enterprise_projects':
      return null;
    case 'education':
      return educationBlocks(section, settings);
    case 'development':
      return developmentBlocks(section, settings);
    case 'personal_projects':
      return null;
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
    continuationTop: settings.continuationTop ?? margins.top,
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
      size: settings.sizes.title ?? 14,
      bold: true,
      color: settings.colors.secondary,
      spaceAfter: 3,
    })
  );
  const contact = [resume.profile.location, resume.profile.phone, resume.profile.email].filter(Boolean);
  flow.add(
    textBlock(contact.join('   \u2022   '), {
      size: settings.sizes.contact,
      color: settings.colors.secondary,
      lineGap: 1,
      spaceAfter: 1,
    })
  );
  const links = [];
  if (resume.profile.website) links.push(`Portfolio: ${resume.profile.website}`);
  if (resume.profile.github) links.push(`GitHub: ${resume.profile.github}`);
  if (links.length > 0) {
    flow.add(
      textBlock(links.join('   \u2022   '), {
        size: settings.sizes.contact,
        color: settings.colors.secondary,
        spaceAfter: 0,
      })
    );
  }

  resume.sections.forEach((section) => {
    if (section.options?.pageBreakBefore) flow.pageBreak();
    const blocks = blocksFor(section, settings);
    const continuation = continuationBlocks(section, settings);

    if (section.kind === 'enterprise_projects') {
      const groups = enterpriseGroups(section, settings);
      let currentDomain = '';
      section.items.forEach((item, index) => {
        const domainContinuation = continuationBlocks(section, settings, item.domainLabel);
        if (item.domainLabel !== currentDomain) {
          if (index > 0) flow.pageBreak();
          currentDomain = item.domainLabel;
          const heading = headingBlocks(section.title, settings, { spaceBefore: 2 });
          flow.add(labelBlock(currentDomain, settings), { keepWithNext: heading[0] });
          flow.add(heading[0], { keepWithNext: heading[1] });
          flow.add(heading[1], { keepWithNext: groups[index]?.[0] ?? null });
          flow.addGroup(groups[index], { continuation: domainContinuation });
          return;
        }
        flow.addGroup(groups[index], { continuation: domainContinuation });
      });
      return;
    }

    if (section.kind === 'personal_projects') {
      flow.add(labelBlock(section.title.toUpperCase(), settings));
      const heading =
        section.subtitle || section.title
          ? headingBlocks(section.subtitle || section.title, settings, { spaceBefore: 2 })
          : null;
      const groups = personalGroups(section, settings);
      if (heading) {
        flow.add(heading[0], { keepWithNext: heading[1] });
        flow.add(heading[1], { keepWithNext: groups[0]?.[0] ?? null });
      }
      groups.forEach((group) => flow.addGroup(group, { continuation }));
      return;
    }

    if (section.kind === 'experience') {
      const groups = experienceGroups(section, settings);
      const heading = headingBlocks(section.title, settings);
      flow.add(heading[0], { keepWithNext: heading[1] });
      flow.add(heading[1], { keepWithNext: groups[0]?.[0] ?? null });
      groups.forEach((group) => flow.addGroup(group, { continuation }));
      return;
    }

    const heading = headingBlocks(section.title, settings);
    flow.add(heading[0], { keepWithNext: heading[1] });
    flow.add(heading[1], { keepWithNext: blocks[0] ?? null });
    flow.addMany(blocks, { continuation });
  });

  paginate(doc, flow);

  stampPages(doc, (pageDoc, index, total) => {
    const pageWidth = pageDoc.page.width;
    if (index > 0) {
      pageDoc
        .font(fontName('bold'))
        .fontSize(9)
        .fillColor(settings.colors.name)
        .text(settings.furniture.headerName, margins.left, 20, { width: 74, lineBreak: false });
      pageDoc
        .font(fontName('body'))
        .fontSize(9)
        .fillColor(settings.colors.secondary)
        .text(`/   ${settings.furniture.headerRole}`, margins.left + 74, 20, {
          width: width - 74,
          lineBreak: false,
        });
    }
    const footer = settings.furniture.footer
      .replace('{page}', String(index + 1))
      .replace('{pages}', String(total));
    pageDoc
      .font(fontName('body'))
      .fontSize(9)
      .fillColor(settings.colors.secondary)
      .text(footer, margins.left, pageDoc.page.height - 28, {
        width,
        align: 'center',
        lineBreak: false,
      });
    // Keep the running header away from the section rule at the top of a page.
    void pageWidth;
  });
}
