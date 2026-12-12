# Cross-resume content diff

Sources: `ats-content.md`, `direct-content.md`, `full-content.md` (verbatim extracts of the three PDFs in `C:\Users\a_kan\Documents\Resume and Site\New Resume\Final\`).

**Headline:** ATS and Direct are near-identical in content (same summary, same job entries and bullet wording, same skills, same one-line project blurbs); they differ mainly in layout, link rendering and section placement. The Full resume is a substantially longer, differently-worded 8-page variant with a dedicated enterprise-project section, per-job `Technologies:` lines, extra training/affiliation content, and more detailed personal projects.

## Page counts
| Resume | Pages |
|---|---|
| ATS | 3 |
| Direct | 3 |
| Full | 8 |

## Section ORDER per resume

**ATS (single column, ALL-CAPS headings):**
1. (contact header) → 2. `PROFESSIONAL SUMMARY` → 3. `TECHNICAL SKILLS` → 4. `PROFESSIONAL EXPERIENCE` (3 pages) → 5. `SELECTED AI & FULL-STACK PERSONAL PROJECTS` → 6. `EDUCATION & PROFESSIONAL DEVELOPMENT`

**Direct (two-column: main + right sidebar):**
Main: (contact header) → `PROFESSIONAL SUMMARY` → `PROFESSIONAL EXPERIENCE` (3 pages)
Sidebar (physically parallel): `TECHNICAL EXPERTISE` (p1) → `PUBLIC GITHUB PROJECTS` (p2) → `EDUCATION` → `PROFESSIONAL DEVELOPMENT` → `DOMAIN EXPERTISE` (p3)

**Full (single column, title-case headings):**
1. (contact header) → 2. `Professional profile` → 3. `Core technical expertise` → 4. `Professional experience` (pp1–4, page label `CAREER HISTORY`) → 5. `Featured enterprise projects` (pp5–7, domain-labelled pages) → 6. `Education` → 7. `Professional development & earlier technologies` → 8. `Personal portfolio` / `Personal AI & full-stack projects` (p8)

## Sections present / absent
| Section | ATS | Direct | Full |
|---|---|---|---|
| Summary | `PROFESSIONAL SUMMARY` | `PROFESSIONAL SUMMARY` | `Professional profile` (different wording) |
| Skills | `TECHNICAL SKILLS` (incl. `Domain expertise`) | `TECHNICAL EXPERTISE` (4 groups) + separate `DOMAIN EXPERTISE` | `Core technical expertise` (different group names/content) |
| Experience | yes (10 entries) | yes (same 10 entries) | yes (11 entries — Citi split in two) + `Technologies:` line per job |
| Enterprise project showcase | absent | absent | `Featured enterprise projects` (11 write-ups, pp5–7) |
| Personal projects | `SELECTED AI & FULL-STACK PERSONAL PROJECTS` (1 line each) | `PUBLIC GITHUB PROJECTS` (same 1-line blurbs) | `Personal AI & full-stack projects` (subtitle + desc + 2 bullets + Technologies each) |
| Education | combined `EDUCATION & PROFESSIONAL DEVELOPMENT` | separate `EDUCATION` / `PROFESSIONAL DEVELOPMENT` | separate `Education` / `Professional development & earlier technologies` |
| Domain expertise | inside skills block | sidebar section `DOMAIN EXPERTISE` | not a section (embedded in profile text) |
| Professional affiliations | absent | absent | `Earlier professional affiliations:` (unique) |
| Additional engineering experience list | absent | absent | `Additional engineering experience:` (unique) |

## Shared verbatim (ATS = Direct)
Contact line, summary paragraph, all 10 job entries with dates/titles/bullets, all four skill-group lists, domain-expertise list, four project blurbs (PortfolioAI/CrazyCakesAI/CrazyCakesAndroid/CrazyCakesApple wording), education and professional-development text are **word-for-word identical** between ATS and Direct. Only the link *display* differs (see below).

## Wording / data differences for the same item (both variants quoted)

### Contact header
- ATS: `Toronto, ON, Canada  |  +1 (416) 275-5441  |  ashraf.kandil@gmail.com` / `Portfolio: https://ashrafkandil.online/  |  GitHub: https://github.com/ashrafkandil/`
- Full: `Toronto, Ontario, Canada   •   +1 (416) 275-5441   •   ashraf.kandil@gmail.com` / `Portfolio: https://ashrafkandil.online/   •   GitHub: https://github.com/ashrafkandil/`
- Direct: same as ATS but bare domains: `Portfolio:  ashrafkandil.online    |   GitHub:  github.com/ashrafkandil`

### Summary (ATS = Direct identical; Full differs)
- ATS/Direct: "Lead Software Engineer and AI Engineer with 30+ years of experience **architecting, modernizing and delivering mission-critical enterprise systems** across capital markets, financial services, insurance and **trade compliance**. Combines hands-on engineering and technical leadership with deep expertise in C#, .NET, full-stack development, data integration and service-oriented architectures. Drives legacy transformation and AI-assisted software delivery while building AI-powered personal projects using modern web technologies and generative AI. Experienced in leading development teams, mentoring engineers and partnering with business stakeholders to deliver scalable, secure and maintainable solutions."
- Full: "Lead Software Engineer and AI Engineer with 30+ years of experience **designing, architecting and delivering mission-critical enterprise platforms** across capital markets, financial services, insurance and **customs brokerage**. Combines architectural rigor with hands-on development, technical leadership and mentoring, transforming complex legacy estates into scalable, maintainable applications. Experienced in trading and risk platforms, market-data integration and modernization using C#, .NET, React, Angular, Node.js and Python. Applies agentic AI development workflows to enterprise engineering and builds AI-powered products using generative AI and modern full-stack technologies."

### Citi entry (structural + date difference)
- ATS/Direct (one entry): `Lead / Senior .NET Developer – AVP — Citi — Mississauga, Canada | Aug 2013 – Jul 2014` + 3 bullets.
- Full (two entries): `Citi — Lead .NET Developer – AVP | Jan 2014 – Jul 2014 | Mississauga, Canada` + 6 bullets, then `Citi — Senior .NET Developer – AVP — Aug 2013 – Dec 2013 | Mississauga, Canada` with "Contributed hands-on to the development and enhancement of FUSION, including application modules, GUI architecture, trade workflows and operational reporting; progressed into the lead developer role."

### RBC Capital Markets, Jan 2025 – Present (6 bullets vs 8)
- ATS/Direct bullet 1: "Lead AI-assisted engineering and modernization across mission-critical commodities platforms, leveraging Claude Code, GitHub Copilot, Windsurf and Devin for codebase analysis, architectural redesign, refactoring and migration with human oversight."
- Full bullets 1–2: "Lead AI-assisted software engineering and enterprise modernization initiatives across mission-critical commodities platforms using Claude Code, GitHub Copilot, Windsurf and Devin." / "Apply agentic engineering workflows for codebase analysis, legacy-code understanding, code generation, automated refactoring and architectural redesign while maintaining human oversight and technical quality."
- Full adds two more bullets (NuGet redesign phrased "Redesign shared infrastructure into…"; separate "Optimize high-volume financial and market-data processing…" bullet) and a `Technologies:` line (ATS/Direct fold tech into the bullets).

### RBC Capital Markets, Jul 2014 – Dec 2024 (6 bullets vs 7, all reworded)
- ATS/Direct bullet 1: "Designed and evolved enterprise commodities platforms supporting trading, pricing, market data, portfolio and risk monitoring, and front-, middle- and back-office operations."
- Full bullet 1: "Played a key role in the design, development and evolution of enterprise applications supporting commodities trading, market data, pricing, risk management and front-, middle- and back-office operations."
- ATS/Direct list Commodities Desktop / PDB-eDataFeed / Market Data Steward as separate bullets; Full merges: "Designed and developed Commodities Desktop, PDB, eDataFeed and Market Data Steward, delivering trade management, portfolio and risk monitoring, market-data integration, validation, reporting and automated distribution."

### Livingston International (2 bullets vs 4)
- ATS/Direct: "Led hands-on development of BOSS and LOCUS.NET, enterprise U.S. and Canadian customs brokerage platforms supporting shipment processing, customs-entry validation, trade compliance and operational workflows."
- Full: "Played a senior development and technical leadership role in BOSS and LOCUS.NET, enterprise platforms for U.S. and Canadian customs brokerage, import shipment processing and trade compliance." (plus 3 more bullets incl. mentoring/hiring and issue investigation)

### Questrade (1 bullet vs 4), SunGard (2 vs 5), RBC Life (3 vs 5), Optik (1 vs 2), Ministry of Education (1 vs 3), Technical Air Conditioning (1 vs 2)
Full consistently expands each early role and adds `Technologies:` lines. Notable name difference at SunGard:
- ATS/Direct: "…client implementations and conversions for **EIM/FASAT**, an enterprise insurance distribution, incentive and commission management platform."
- Full: "…senior technical and lead development roles for **iWorks EIM/FASAT**, an enterprise insurance distribution and incentive-management platform covering commissions and compensation across multiple product lines."

### RBC Life contract dates
- ATS/Direct: `May 2001 – Mar 2007; contract: Mar 2007 – Jun 2007`
- Full: `May 2001 – Mar 2007; contract: Mar – Jun 2007`

### Skills grouping (same items, different buckets)
- ATS `Domain expertise:` group = Direct `DOMAIN EXPERTISE` sidebar = same list verbatim ("Commodities trading, market data, pricing, portfolio positions, P&L, risk management, trade execution and clearing, operations automation, insurance and brokerage").
- Full renames buckets: `Enterprise architecture & delivery`, `Full-stack & mobile development`, `AI-assisted software engineering`, `Data, integration & performance`; adds items not in ATS/Direct (SDLC, TDD, HTML, CSS, VBA-style depth) and drops some (`API design`, `data pipelines`, `data validation`, `fault tolerance`, `role-based access control` as literal entries — though `fault-tolerant data pipelines` appears in an RBC bullet).

### Postgraduate coursework
- ATS/Direct: "…artificial intelligence, database design, parallel processing, computer networks and compiler design."
- Full: "Artificial intelligence, database design, parallel processing, computer networks, compiler design, **computer graphics and digital computers**." (Full also orders institution as "Faculty of Engineering, Cairo University" vs "Cairo University, Faculty of Engineering")

### Professional development
- ATS/Direct: "LOMA Level 1: Fundamentals of Life and Health Insurance; Agile Project Management with Scrum; Fundamentals of Project Management."
- Full: same three, **plus**: "application mining (CAST); XML schema design; SDLC for technical analysts; AML awareness training; Canadian Life Insurance Standards Association data-model training; Compuware File-AID/CS; communication skills for IT professionals; advanced MKS."

### Personal projects (same 4 repos, different depth)
- PortfolioAI blurb — ATS/Direct: "AI-enabled portfolio with voice assistant, local answer fallback, live SQLite content and automated tests. React 19, TypeScript, Express, Node.js, Google Gemini, Vitest." vs Full: "AI-enabled professional portfolio with talking avatar / Full-stack portfolio backed by an Express API and live SQLite content store." + 2 bullets; Full's tech line adds **LibreTranslate**.
- CrazyCakesAI — ATS/Direct: "AI bakery website with bilingual voice assistant, gallery navigation and quote prefilling." vs Full: "Marwa Crazy Cakes — AI-powered marketing website / Next.js App Router site for custom cakes and edible art…" + "Sprinkles" assistant detail, "Tailwind CSS **4**, shadcn/ui, GitHub Actions".
- CrazyCakesAndroid/Apple — one-liners identical between ATS/Direct; Full expands with "Marwa Crazy Cakes" branding, SHA-256/integrity details, Android Studio/Gradle/Coil, Xcode/URLSession.
- Link rendering: ATS & Full print full URLs (`https://github.com/ashrafkandil/PortfolioAI`); Direct renders anchor text `GitHub repository   /  PortfolioAI` (URL target in hyperlink, not text stream).

## Content unique to one resume
- **Full only:** `Featured enterprise projects` section (Commodities Desktop, Commodities Desktop Web, PDB, eDataFeed, Market Data Steward, QTS Commodities Dashboard, FUSION, BOSS & LOCUS.NET, Questrade CRM, EIM/FASAT, BEDROCK, BRAINS — each with tagline, description, `Key capabilities:`, `Technologies:`); per-job `Technologies:` lines; `Earlier professional affiliations` (Toronto .NET User Group, Toronto Delphi User Group, LinkedIn C# groups, Egyptian Engineering Syndicate); `Additional engineering experience` (C++, VB6, WinForms, SSRS, TFS, Subversion, Jira, IIS…); SunGard product name "iWorks"; extended postgraduate list; extended professional-development list; page-label furniture `CAREER HISTORY` / domain labels.
- **ATS only:** nothing content-unique vs Direct — only the combined `EDUCATION & PROFESSIONAL DEVELOPMENT` heading and full-URL links in the projects list.
- **Direct only:** nothing content-unique vs ATS — sidebar placement, bare-domain links, `PUBLIC GITHUB PROJECTS` heading name.

## Extraction reliability caveats (cross-file)
- ATS and Direct professional bullets are byte-identical in wording, cross-validated via Direct's bullet glyphs; ATS bullet glyphs never extract (boundaries inferred, but corroborated).
- Direct sidebar/main column order taken from content-stream (plain) mode; y-sorted layout interleave shows two known merge artifacts there — both resolved in plain mode.
- All dates, phone, e-mail, URLs verified present and plausible in both extraction modes; no scrambled text found in any of the three PDFs.
