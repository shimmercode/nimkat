# Design Reference Inventory

Source folder: `/tmp/arena-coding-uploads/` (10 PDF files, **10 pages total**, each file has 1 page; page counts from PyMuPDF).
Rendered PNGs (1600 px wide): `design-reference/`. Crops: `design-reference/sd-*.png`.
Note: PDF text extraction is unreliable for these files (broken font encoding for Persian text), so review was done on the rendered images, not on extracted text.

| # | PDF | Pages | Area | Type | Route(s) / components | Visually inspected |
|---|---|---|---|---|---|---|
| 1 | Home page.pdf | 1 | Public home | Public (out of scope) | `/` (public) | NO — reference only; not reviewed in this stage |
| 2 | CLASSES.pdf | 1 | Public class search | Public (out of scope) | `/classes` | NO |
| 3 | TEACHERS.pdf | 1 | Public teacher profile | Public (out of scope) | `/teachers/[id]` | NO |
| 4 | SINGLE CLASS.pdf | 1 | Public class detail + booking funnel (steps 1–3) | Public / booking | `/classes/[id]` (ClassDetail.jsx) | NO |
| 5 | STUDENT PANEL.pdf | 1 | Student dashboard | Authenticated | `/panel` (StudentHome.jsx) | **YES** |
| 6 | TEACHER PANEL.pdf | 1 | Teacher dashboard | Authenticated | `/teacher` (TeacherHome.jsx) | NO — NOT RUN |
| 7 | NIMCHAT.pdf | 1 | Group chat (student view) | Authenticated | `/panel/chat`, `/teacher/chat` (Chat.jsx) | NO — NOT RUN |
| 8 | NIMKAT CLUB.pdf | 1 | Club / loyalty | Authenticated | `/panel/club`, `/teacher/club` (PublishedPage→Club) | NO — NOT RUN |
| 9 | OTP AND SIGN UP OR LOGIN.pdf | 1 | Login / OTP | Authentication | `/login` | NO — NOT RUN |
| 10 | SYSTEM DESIGN.pdf | 1 | Design system reference | Reference | n/a (tokens, components) | **YES** (compared in previous stage; see DESIGN-SYSTEM-COMPLIANCE.md) |

Summary:
- PDFs inventoried: **10** (pages: **10**).
- Internal authenticated screens with a PDF: **4** (STUDENT PANEL, TEACHER PANEL, NIMCHAT, NIMKAT CLUB).
- Authentication screen: **1** (OTP/login).
- Public screens: **3 + 1** (Home, Classes, Teachers, Single class) — references only, not redesigned.
- Internal screen references fully inspected: **1 of 5** (STUDENT PANEL). Not inspected: TEACHER PANEL, NIMCHAT, NIMKAT CLUB, OTP/login. (SYSTEM DESIGN is inspected as a design reference, not a screen.)
- Public references inspected: **0 of 4**.
- The PDFs do not include parent, admin, or editor screens. Those roles have no PDF reference (documented as N/A, not invented).

---
## Stage 3 update
- TEACHER PANEL.pdf: inspected = YES (this stage).
- Still NOT inspected: NIMCHAT.pdf, NIMKAT CLUB.pdf, OTP AND SIGN UP OR LOGIN.pdf, and the 4 public PDFs.
