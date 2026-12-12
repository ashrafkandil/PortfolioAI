# Ashraf_Kandil_Direct_Resume — extracted content

- Source PDF: `C:\Users\a_kan\Documents\Resume and Site\New Resume\Final\Ashraf_Kandil_Direct_Resume.pdf`
- **Page count: 3** (from PDF document object; page furniture also prints "N of 3")
- Extraction: `C:\Users\a_kan\AppData\Local\Temp\resume-extract\extract.js` (pdf.js v1.10.100 bundled with pdf-parse), plain + y-sorted layout modes; raw dumps in `Ashraf_Kandil_Direct_Resume.plain.txt` / `.layout.txt` (same folder).

## Extraction reliability notes
- **Multi-column layout (IMPORTANT reading-order caveat):** each page has a wide main column (left) and a narrow sidebar column (right). The y-sorted layout dump interleaves the two columns and is unreliable for reading order. The plain-mode dump follows the PDF content stream, which emits the **main column first, then the sidebar, per page** — that order is used below and matches the visual layout.
- Bullets extract as Symbol-font glyph U+F0B7 (renders blank/marker); treated as bullet starts.
- In the raw layout dump two sidebar/main lines merged at column edges (`...CrazyCakesAndroidServer and Oracle.` and `CrazyCakesAppleLead / Senior .NET Developer – AVP`); these are y-sort interleave artifacts only — the plain dump separates them correctly.
- Line-wrap hyphenation joined without added space (e.g. `service-oriented`, `high-volume`); raw plain mode shows some as `service- oriented`.
- Running header furniture: `ASHRAF KANDIL  /  N  of  3` plus `ASHRAF KANDIL / Lead Software Engineer | AI Engineer` repeated in-page; recorded but not resume content.

## Section inventory (in document order)
Main column then sidebar, per page:
1. (Header / contact block — no heading) [page 1, main]
2. `PROFESSIONAL SUMMARY` [page 1, main]
3. `PROFESSIONAL EXPERIENCE` [page 1 main; continues pages 2–3 main]
4. `TECHNICAL EXPERTISE` [page 1, sidebar]
5. `PUBLIC GITHUB PROJECTS` [page 2, sidebar]
6. `EDUCATION` [page 3, sidebar]
7. `PROFESSIONAL DEVELOPMENT` [page 3, sidebar]
8. `DOMAIN EXPERTISE` [page 3, sidebar]

---

## Page 1

Header furniture: `ASHRAF KANDIL  /  1  of  3` (in-page repeated: `ASHRAF KANDIL / Lead Software Engineer | AI Engineer`)

**Header block (verbatim):**
```
ASHRAF KANDIL
Lead Software Engineer | AI Engineer
Toronto, ON, Canada  |  +1 (416) 275-5441  |  ashraf.kandil@gmail.com
Portfolio:  ashrafkandil.online    |   GitHub:  github.com/ashrafkandil
```
(Note: unlike the ATS and Full resumes, the portfolio/GitHub links here are **bare domains without `https://` or trailing slashes**.)

### PROFESSIONAL SUMMARY
Lead Software Engineer and AI Engineer with 30+ years of experience architecting, modernizing and delivering mission-critical enterprise systems across capital markets, financial services, insurance and trade compliance. Combines hands-on engineering and technical leadership with deep expertise in C#, .NET, full-stack development, data integration and service-oriented architectures. Drives legacy transformation and AI-assisted software delivery while building AI-powered personal projects using modern web technologies and generative AI. Experienced in leading development teams, mentoring engineers and partnering with business stakeholders to deliver scalable, secure and maintainable solutions.

### PROFESSIONAL EXPERIENCE

**Lead Software Engineer | AI Engineer**
RBC Capital Markets — Toronto, Canada
Jan 2025 – Present
- Lead AI-assisted engineering and modernization across mission-critical commodities platforms, leveraging Claude Code, GitHub Copilot, Windsurf and Devin for codebase analysis, architectural redesign, refactoring and migration with human oversight.
- Spearhead modernization of Commodities Desktop, PDB and eDataFeed, migrating legacy VB.NET components to C# and upgrading applications to .NET 10 to strengthen maintainability, scalability and performance.
- Architect and develop Commodities Desktop Web using React, TypeScript, Node.js, ASP.NET Core and C#; integrate trade management, portfolio positions, P&L, risk exposure, market analytics and physical commodity operations.
- Design and develop QTS Commodities Dashboard, replacing spreadsheet-driven workflows with secure, role-based operations, automated validation, recovery controls and comprehensive audit trails.
- Consolidate shared business logic, integration services and utilities into reusable, versioned NuGet packages; apply modular architecture, asynchronous programming and parallel processing to improve high-volume financial-data workflows.
- Collaborate with traders, quantitative analysts, risk managers, operations and global engineering teams to translate financial requirements into scalable full-stack solutions and champion AI-assisted engineering practices.

### TECHNICAL EXPERTISE  *(sidebar; sub-blocks in sidebar order)*

**Languages & frameworks**
C#, .NET 10, ASP.NET Core, Python, TypeScript, JavaScript, React, Next.js, Node.js, Express, Angular, Java, WPF, WCF, VB.NET, React Native, Expo, DevExpress, Telerik

**AI & engineering tools**
Claude Code, GitHub Copilot, Devin, Windsurf, Google Gemini, agentic AI development workflows, AI-assisted refactoring, code migration, Docker, Git, NuGet

**Architecture & delivery**
Enterprise software architecture, full-stack development, service-oriented architecture (SOA), API design, microservices, MVVM, MVP, MVC, PRISM, asynchronous programming, multithreading, parallel processing, Agile/Scrum, code reviews, automated testing

**Data & integration**
SQL Server, Oracle, SQLite, Sybase, T-SQL, Entity Framework, LINQ, Rx.NET, SSIS, data pipelines, data validation, fault tolerance, role-based access control

---

## Page 2

Header furniture: `ASHRAF KANDIL  /  2  of  3`

### PROFESSIONAL EXPERIENCE (main column, continued)

**Lead Software Developer**
RBC Capital Markets — Toronto, Canada
Jul 2014 – Dec 2024
- Designed and evolved enterprise commodities platforms supporting trading, pricing, market data, portfolio and risk monitoring, and front-, middle- and back-office operations.
- Developed Commodities Desktop, an integrated workspace with trade and portfolio management, near-real-time positions, market analytics, valuation workflows and permission-controlled physical commodity operations.
- Engineered PDB and eDataFeed market-data solutions for automated acquisition, validation, transformation and distribution, including North American electricity-market data; implemented retry, recovery, operational monitoring and data-quality controls.
- Developed Market Data Steward to review, validate and approve price and volatility curves, enabling centralized issue tracking, auditability and market-data governance.
- Led architectural refactoring and VB.NET-to-C# migration; improved responsiveness and processing efficiency through multithreading, asynchronous programming and parallel processing.
- Built reusable applications and services using C#, .NET, WPF, ASP.NET, Python, WCF, SOA, MVVM, PRISM, Rx.NET, Entity Framework, SQL Server and Oracle.

**Lead / Senior .NET Developer – AVP**
Citi — Mississauga, Canada
Aug 2013 – Jul 2014
- Provided hands-on technical leadership for FUSION, an enterprise .NET platform automating real-time futures execution, trade processing, client allocations and clearing handoff (FIX protocol) in an Agile/Scrum environment.
- Delivered operational dashboards, management summaries and trade reporting using C#, WPF, SQL Server and DevExpress; architected an asynchronous, multithreaded export module for Excel, CSV and XML.
- Refactored the UI architecture to PRISM 4 and MVVM; established development standards, conducted code reviews, mentored developers and collaborated with business and IT teams.

**Lead Software Developer**
Livingston International — Toronto, Canada
Oct 2011 – Jul 2013
- Led hands-on development of BOSS and LOCUS.NET, enterprise U.S. and Canadian customs brokerage platforms supporting shipment processing, customs-entry validation, trade compliance and operational workflows.
- Designed modular components using C#, WPF, WCF, Entity Framework, SQL Server, MVP and MVVM; translated requirements into technical designs, mentored developers and supported technical hiring and production stability.

### PUBLIC GITHUB PROJECTS  *(sidebar)*

**PortfolioAI**
AI-enabled portfolio with voice assistant, local answer fallback, live SQLite content and automated tests. React 19, TypeScript, Express, Node.js, Google Gemini, Vitest.
GitHub repository   /  PortfolioAI

**CrazyCakesAI**
AI bakery website with bilingual voice assistant, gallery navigation and quote prefilling. Next.js, React, TypeScript, SQLite, Google Gemini, Tailwind CSS.
GitHub repository   /  CrazyCakesAI

**CrazyCakesAndroid**
Native Android app with adaptive navigation, Gemini voice/chat, offline SQLite content and validated remote updates. Kotlin, Jetpack Compose, AndroidX Media3.
GitHub repository   /  CrazyCakesAndroid

**CrazyCakesApple**
Native iOS/iPadOS app with adaptive UI, Gemini voice/chat, offline SQLite content and validated remote updates. Swift, SwiftUI, AVFoundation, CryptoKit.
GitHub repository   /  CrazyCakesApple

(Links render as anchor text `GitHub repository   /  <repo>`; the underlying URL targets are hyperlinks not present in the text stream. Textually they differ from the ATS resume's full `https://github.com/ashrafkandil/<repo>` URLs.)

---

## Page 3

Header furniture: `ASHRAF KANDIL  /  3  of  3`

### PROFESSIONAL EXPERIENCE (main column, continued)

**Senior Software Developer**
Questrade Inc. — Toronto, Canada
May 2011 – Sep 2011
- Developed client-facing and internal CRM applications for trading accounts, customer profiles and service requests using C#, ASP.NET, WCF, JavaScript, jQuery, SQL Server and Sybase; improved performance, scalability and security.

**Senior Software Developer / Lead Developer**
SunGard — Mississauga, Canada
Mar 2007 – Apr 2011
- Led and delivered client implementations and conversions for EIM/FASAT, an enterprise insurance distribution, incentive and commission management platform.
- Designed and optimized multi-tier and web components using C#, VB.NET, ASP.NET, WCF, COM+, SQL Server, T-SQL and SSIS; improved performance and security, delivered technical designs and tests, and supported production deployments.

**Senior Software Developer**
RBC Life Insurance — Mississauga, Canada
May 2001 – Mar 2007; contract: Mar 2007 – Jun 2007
- Led enhancements to BEDROCK, an enterprise life insurance administration platform, including new insurance-product functionality, database redesign, technical specifications, implementation and testing.
- Designed and implemented a credit-card transaction-processing utility to automate extraction, upload and download of payment data using C#, .NET, XML, T-SQL and SQL Server.
- Delivered solutions using C#, .NET, Delphi, COM+ and SQL Server; conducted code reviews, mentored developers and provided on-call production support and performance tuning.

**Senior Software Developer**
Optik K&R Inc. — Markham, Canada
Mar 2000 – Jan 2001
- Redesigned BRAINS, an integrated client-server system for sales, purchasing, manufacturing, quality control and accounting; developed Delphi 5 and SQL components and administered SQL Server.

**Software Developer**
Ministry of Education — Manama, Bahrain
Oct 1993 – Aug 1999
- Designed and supported student-records and human-resources systems using FoxPro, Delphi, SQL and Oracle, covering database design, development, testing, deployment and end-user training.

**Software Architect & Developer**
Technical Air Conditioning Est. — Manama, Bahrain
Oct 1996 – Jul 1999
- Designed and developed accounting and personnel-management systems, including relational database architecture, using Delphi 4, FoxPro and SQL Server.

### EDUCATION  *(sidebar)*
- **Bachelor of Computer Science and Engineering** — Faculty of Electronic Engineering, Menoufia University, Egypt
- **Postgraduate coursework** — Cairo University, Faculty of Engineering, Egypt — artificial intelligence, database design, parallel processing, computer networks and compiler design.

### PROFESSIONAL DEVELOPMENT  *(sidebar)*
LOMA Level 1: Fundamentals of Life and Health Insurance; Agile Project Management with Scrum; Fundamentals of Project Management.

### DOMAIN EXPERTISE  *(sidebar)*
Commodities trading, market data, pricing, portfolio positions, P&L, risk management, trade execution and clearing, operations automation, insurance and brokerage
