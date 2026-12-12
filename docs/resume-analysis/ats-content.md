# Ashraf_Kandil_ATS_Resume — extracted content

- Source PDF: `C:\Users\a_kan\Documents\Resume and Site\New Resume\Final\Ashraf_Kandil_ATS_Resume.pdf`
- **Page count: 3** (from PDF document object)
- Extraction: `C:\Users\a_kan\AppData\Local\Temp\resume-extract\extract.js` (pdf.js v1.10.100 bundled with pdf-parse), plain + y-sorted layout modes; raw dumps in `Ashraf_Kandil_ATS_Resume.plain.txt` / `.layout.txt` (same folder).

## Extraction reliability notes
- **Bullet glyphs do not extract at all in this PDF** — neither `•` nor any marker character appears in the text stream. Bullet boundaries were reconstructed from line-start structure and cross-verified against the Direct resume (identical wording, whose bullet markers do extract as U+F0B7 Symbol-font glyphs). Confidence in bullet text: high.
- Running header/footer furniture: `Ashraf Kandil  ·  N` appears at top of pages 1–3 and bottom of pages 2–3 in the text stream (page 1 shows it leading the stream). It is recorded below but is not resume content.
- Line-wrap hyphenation from the PDF (e.g. `full-`↵`stack`, `AI-`↵`assisted`) is joined without an added space; the raw plain-mode dump renders some of these as `full- stack` (extra space artifact of that mode) — no content was otherwise altered.
- Single-column, logical reading order; no multi-column issues.

## Section inventory (in document order)
1. (Header / contact block — no heading)
2. `PROFESSIONAL SUMMARY`
3. `TECHNICAL SKILLS`
4. `PROFESSIONAL EXPERIENCE` (pages 2–3 repeat the heading as `PROFESSIONAL EXPERIENCE (CONTINUED)`)
5. `SELECTED AI & FULL-STACK PERSONAL PROJECTS`
6. `EDUCATION & PROFESSIONAL DEVELOPMENT`

---

## Page 1

Running header: `Ashraf Kandil  ·  1`

**Header block (verbatim):**
```
ASHRAF KANDIL
Lead Software Engineer | AI Engineer
Toronto, ON, Canada  |  +1 (416) 275-5441  |  ashraf.kandil@gmail.com
Portfolio: https://ashrafkandil.online/  |  GitHub: https://github.com/ashrafkandil/
```

### PROFESSIONAL SUMMARY
Lead Software Engineer and AI Engineer with 30+ years of experience architecting, modernizing and delivering mission-critical enterprise systems across capital markets, financial services, insurance and trade compliance. Combines hands-on engineering and technical leadership with deep expertise in C#, .NET, full-stack development, data integration and service-oriented architectures. Drives legacy transformation and AI-assisted software delivery while building AI-powered personal projects using modern web technologies and generative AI. Experienced in leading development teams, mentoring engineers and partnering with business stakeholders to deliver scalable, secure and maintainable solutions.

### TECHNICAL SKILLS
- **Languages & frameworks:** C#, .NET 10, ASP.NET Core, Python, TypeScript, JavaScript, React, Next.js, Node.js, Express, Angular, Java, WPF, WCF, VB.NET, React Native, Expo, DevExpress, Telerik
- **AI & engineering tools:** Claude Code, GitHub Copilot, Devin, Windsurf, Google Gemini, agentic AI development workflows, AI-assisted refactoring, code migration, Docker, Git, NuGet
- **Architecture & delivery:** Enterprise software architecture, full-stack development, service-oriented architecture (SOA), API design, microservices, MVVM, MVP, MVC, PRISM, asynchronous programming, multithreading, parallel processing, Agile/Scrum, code reviews, automated testing
- **Data & integration:** SQL Server, Oracle, SQLite, Sybase, T-SQL, Entity Framework, LINQ, Rx.NET, SSIS, data pipelines, data validation, fault tolerance, role-based access control
- **Domain expertise:** Commodities trading, market data, pricing, portfolio positions, P&L, risk management, trade execution and clearing, operations automation, insurance and brokerage

### PROFESSIONAL EXPERIENCE

**Lead Software Engineer | AI Engineer**
RBC Capital Markets — Toronto, Canada | Jan 2025 – Present
- Lead AI-assisted engineering and modernization across mission-critical commodities platforms, leveraging Claude Code, GitHub Copilot, Windsurf and Devin for codebase analysis, architectural redesign, refactoring and migration with human oversight.
- Spearhead modernization of Commodities Desktop, PDB and eDataFeed, migrating legacy VB.NET components to C# and upgrading applications to .NET 10 to strengthen maintainability, scalability and performance.
- Architect and develop Commodities Desktop Web using React, TypeScript, Node.js, ASP.NET Core and C#; integrate trade management, portfolio positions, P&L, risk exposure, market analytics and physical commodity operations.
- Design and develop QTS Commodities Dashboard, replacing spreadsheet-driven workflows with secure, role-based operations, automated validation, recovery controls and comprehensive audit trails.
- Consolidate shared business logic, integration services and utilities into reusable, versioned NuGet packages; apply modular architecture, asynchronous programming and parallel processing to improve high-volume financial-data workflows.
- Collaborate with traders, quantitative analysts, risk managers, operations and global engineering teams to translate financial requirements into scalable full-stack solutions and champion AI-assisted engineering practices.

---

## Page 2

Running header: `PROFESSIONAL EXPERIENCE (CONTINUED)`; footer: `Ashraf Kandil  ·  2`

### PROFESSIONAL EXPERIENCE (CONTINUED)

**Lead Software Developer**
RBC Capital Markets — Toronto, Canada | Jul 2014 – Dec 2024
- Designed and evolved enterprise commodities platforms supporting trading, pricing, market data, portfolio and risk monitoring, and front-, middle- and back-office operations.
- Developed Commodities Desktop, an integrated workspace with trade and portfolio management, near-real-time positions, market analytics, valuation workflows and permission-controlled physical commodity operations.
- Engineered PDB and eDataFeed market-data solutions for automated acquisition, validation, transformation and distribution, including North American electricity-market data; implemented retry, recovery, operational monitoring and data-quality controls.
- Developed Market Data Steward to review, validate and approve price and volatility curves, enabling centralized issue tracking, auditability and market-data governance.
- Led architectural refactoring and VB.NET-to-C# migration; improved responsiveness and processing efficiency through multithreading, asynchronous programming and parallel processing.
- Built reusable applications and services using C#, .NET, WPF, ASP.NET, Python, WCF, SOA, MVVM, PRISM, Rx.NET, Entity Framework, SQL Server and Oracle.

**Lead / Senior .NET Developer – AVP**
Citi — Mississauga, Canada | Aug 2013 – Jul 2014
- Provided hands-on technical leadership for FUSION, an enterprise .NET platform automating real-time futures execution, trade processing, client allocations and clearing handoff (FIX protocol) in an Agile/Scrum environment.
- Delivered operational dashboards, management summaries and trade reporting using C#, WPF, SQL Server and DevExpress; architected an asynchronous, multithreaded export module for Excel, CSV and XML.
- Refactored the UI architecture to PRISM 4 and MVVM; established development standards, conducted code reviews, mentored developers and collaborated with business and IT teams.

**Lead Software Developer**
Livingston International — Toronto, Canada | Oct 2011 – Jul 2013
- Led hands-on development of BOSS and LOCUS.NET, enterprise U.S. and Canadian customs brokerage platforms supporting shipment processing, customs-entry validation, trade compliance and operational workflows.
- Designed modular components using C#, WPF, WCF, Entity Framework, SQL Server, MVP and MVVM; translated requirements into technical designs, mentored developers and supported technical hiring and production stability.

**Senior Software Developer**
Questrade Inc. — Toronto, Canada | May 2011 – Sep 2011
- Developed client-facing and internal CRM applications for trading accounts, customer profiles and service requests using C#, ASP.NET, WCF, JavaScript, jQuery, SQL Server and Sybase; improved performance, scalability and security.

**Senior Software Developer / Lead Developer**
SunGard — Mississauga, Canada | Mar 2007 – Apr 2011
- Led and delivered client implementations and conversions for EIM/FASAT, an enterprise insurance distribution, incentive and commission management platform.
- Designed and optimized multi-tier and web components using C#, VB.NET, ASP.NET, WCF, COM+, SQL Server, T-SQL and SSIS; improved performance and security, delivered technical designs and tests, and supported production deployments.

---

## Page 3

Running header: `PROFESSIONAL EXPERIENCE (CONTINUED)`; footer: `Ashraf Kandil  ·  3`

### PROFESSIONAL EXPERIENCE (CONTINUED)

**Senior Software Developer**
RBC Life Insurance — Mississauga, Canada | May 2001 – Mar 2007; contract: Mar 2007 – Jun 2007
- Led enhancements to BEDROCK, an enterprise life insurance administration platform, including new insurance-product functionality, database redesign, technical specifications, implementation and testing.
- Designed and implemented a credit-card transaction-processing utility to automate extraction, upload and download of payment data using C#, .NET, XML, T-SQL and SQL Server.
- Delivered solutions using C#, .NET, Delphi, COM+ and SQL Server; conducted code reviews, mentored developers and provided on-call production support and performance tuning.

**Senior Software Developer**
Optik K&R Inc. — Markham, Canada | Mar 2000 – Jan 2001
- Redesigned BRAINS, an integrated client-server system for sales, purchasing, manufacturing, quality control and accounting; developed Delphi 5 and SQL components and administered SQL Server.

**Software Developer**
Ministry of Education — Manama, Bahrain | Oct 1993 – Aug 1999
- Designed and supported student-records and human-resources systems using FoxPro, Delphi, SQL and Oracle, covering database design, development, testing, deployment and end-user training.

**Software Architect & Developer**
Technical Air Conditioning Est. — Manama, Bahrain | Oct 1996 – Jul 1999
- Designed and developed accounting and personnel-management systems, including relational database architecture, using Delphi 4, FoxPro and SQL Server.

### SELECTED AI & FULL-STACK PERSONAL PROJECTS

**PortfolioAI** — AI-enabled portfolio with voice assistant, local answer fallback, live SQLite content and automated tests. React 19, TypeScript, Express, Node.js, Google Gemini, Vitest.
GitHub: https://github.com/ashrafkandil/PortfolioAI

**CrazyCakesAI** — AI bakery website with bilingual voice assistant, gallery navigation and quote prefilling. Next.js, React, TypeScript, SQLite, Google Gemini, Tailwind CSS.
GitHub: https://github.com/ashrafkandil/CrazyCakesAI

**CrazyCakesAndroid** — Native Android app with adaptive navigation, Gemini voice/chat, offline SQLite content and validated remote updates. Kotlin, Jetpack Compose, AndroidX Media3.
GitHub: https://github.com/ashrafkandil/CrazyCakesAndroid

**CrazyCakesApple** — Native iOS/iPadOS app with adaptive UI, Gemini voice/chat, offline SQLite content and validated remote updates. Swift, SwiftUI, AVFoundation, CryptoKit.
GitHub: https://github.com/ashrafkandil/CrazyCakesApple

### EDUCATION & PROFESSIONAL DEVELOPMENT
- **Bachelor of Computer Science and Engineering** — Faculty of Electronic Engineering, Menoufia University, Egypt
- **Postgraduate coursework** — Cairo University, Faculty of Engineering, Egypt — artificial intelligence, database design, parallel processing, computer networks and compiler design.
- **Professional development** — LOMA Level 1: Fundamentals of Life and Health Insurance; Agile Project Management with Scrum; Fundamentals of Project Management.
