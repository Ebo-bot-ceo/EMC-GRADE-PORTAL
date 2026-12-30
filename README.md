# Excel Montessori Centre Grading System

The Excel Montessori Centre Grading System is a browser-based application for
recording student scores, calculating grades and positions, and producing
print-ready terminal report cards.

The application is self-contained in `index.html` and requires no backend,
database server, package installation, or build step. It is deployed as a
static site through GitHub Pages.

## Table of contents

- [Features](#features)
- [Quick start](#quick-start)
- [Using the application](#using-the-application)
- [Score and grading rules](#score-and-grading-rules)
- [Importing scores](#importing-scores)
- [Data storage and backup](#data-storage-and-backup)
- [Project structure](#project-structure)
- [Technical architecture](#technical-architecture)
- [Development and local preview](#development-and-local-preview)
- [Deployment](#deployment)
- [Printing report cards](#printing-report-cards)
- [Browser support](#browser-support)
- [Security considerations](#security-considerations)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [Third-party libraries](#third-party-libraries)

## Features

- First-launch staff password setup and sign-in
- Student and class management
- Subject creation and class-specific subject assignments
- Manual SBA and exam score entry
- Dashboard totals, missing scores, grade counts, subject averages, and top
  students
- Automatic class scores, exam scores, totals, WASSCE grades, subject
  positions, and overall class positions
- CSV, `.xlsx`, text-based PDF, and `.docx` score imports
- Browser-side document parsing with no file upload
- Import previews, duplicate detection, fuzzy name matching, and match
  confirmation
- Import audit history and activity logs
- Custom school, term, report, and signature information
- Individual or whole-class report cards
- Editable student report-card details
- A4 landscape printing or printing to PDF
- Light and dark theme support

## Ranking, partial results and WhatsApp

- Imports accept SBA, Exam, or both. Report cards update at once; grades appear
  when both parts are in.
- Class lists are ordered by performance. **School ranking** ranks all classes
  from Grade 1 to JHS 2 by total score or SBA only.
- Add a parent number to a student, then use **Report cards** to open WhatsApp
  with a message, and attach the report card PDF. The sender presses Send.
- **Settings** downloads and restores a backup of all records.

## Terms, PDF reports and reading colours

- Change the term or year under **Settings > School and term**. A new term starts
  with blank scores and report cards. Earlier terms are kept and can be reopened.
  **+ Add another term…** adds any term name.
- **Send to parent on WhatsApp** makes the report card as a PDF. On a phone, share
  it straight to WhatsApp. On a computer, download it and attach it in the
  parent's chat.
- **Scores background** on the report card changes the colours behind subjects and
  scores, including high-contrast choices.

## Shared records across devices

`npm start` runs `server.js`, which keeps records in Postgres when both
variables are set:

- `DATABASE_URL`: the Postgres connection string
- `ADMIN_PASSWORD`: the first sign-in password for `Exceladmin`

Devices send only what changed and fetch updates every 10 seconds. A change the
server has not confirmed (for example during a deploy) is kept on the device and
saved at the next sign-in. Without the
variables, or on GitHub Pages, records stay in the browser. The sections below
that describe browser storage and a static deployment apply to that mode.

## Quick start

### Run locally

No dependencies are required. From the repository root, start a static HTTP
server, for example:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/` in a browser.

Do not use `file://` for testing PDF imports. A local HTTP server is required
for browser module loading and consistent asset behavior.

### First sign-in

1. Open the application.
2. Enter `Exceladmin` in the username field.
3. Enter a password containing at least six characters.
4. Confirm the password and select **Set password and log in**.

The username is fixed. After setup, subsequent sign-ins use the configured
password.

## Using the application

### Dashboard

The Dashboard shows students in the selected class, complete and incomplete
score entries, the top three students, subject averages and pass/fail counts,
and grade counts.

### Students

Use **Students** to add a student, record a Student ID or admission number and
age, add one student at a time or paste multiple records, move a student to
another class, and delete a student with all related scores and report details.

Bulk paste format:

```text
Ama Mensah, 12, Grade 4
Kwame Addo, 13, Grade 4
```

Each line is interpreted as `Name, Age, Class`. Student IDs cannot be supplied
through the bulk-paste field.

### Scores

Use **Scores** to select a class and subject, then enter SBA (`0` to `30`) and
exam (`0` to `100`) values. Both values must be present for a complete subject
result.

### Report cards

Use **Report cards** to print all students or one selected student, include or
omit the anthem and cover spread, edit attendance and promotion details,
conduct, interest and remarks, and print through the browser or save as PDF.

### Settings

Use **Settings** to create subjects, choose subjects offered by each class,
set school and term information, upload signature images, and change the staff
password. The class-score addition is fixed at `20`.

### Activity log

The **Activity log** records sign-ins, sign-outs, navigation, student changes,
score changes, settings changes, report-card edits, print actions, and imports.
Entries include time, username, sign-in session, and action description.

The page also contains an upload audit table for every confirmed import,
including file name, class, subject, counts, invalid rows, and record changes.

## Score and grading rules

For a student's subject result:

```text
Class score = SBA + 20
Exam score  = Exam marks / 2
Total       = Class score + Exam score
```

| Component | Raw range | Report-card range |
|---|---:|---:|
| SBA | 0–30 | 20–50 |
| Exam | 0–100 | 0–50 |
| Total | 0–130 (combined raw scale) | 0–100 |

The application applies this WASSCE-style grade scale:

| Total | Grade | Remark |
|---:|---|---|
| 75–100 | A1 | Excellent |
| 70–74 | B2 | Very Good |
| 65–69 | B3 | Good |
| 60–64 | C4 | Credit |
| 55–59 | C5 | Credit |
| 50–54 | C6 | Credit |
| 45–49 | D7 | Pass |
| 40–44 | E8 | Pass |
| 0–39 | F9 | Fail |

A student's overall total is the sum of complete subject totals offered in
the student's class. Overall position is based on that summed total. Subject
position is based on complete totals within the selected class. Positions use
ordinals such as `1st`, `2nd`, and `3rd`.

## Importing scores

Open **Scores**, select the class and subject, and choose a CSV, modern Excel,
PDF, or Word file.

| Type | Limitations |
|---|---|
| CSV | `.csv`; comma-separated values and quoted fields are supported |
| Excel | Modern `.xlsx` workbooks only |
| PDF | Text-based PDFs only |
| Word | Modern `.docx` documents only |

### Required columns

The document should contain columns headed:

- `Student Name`
- `SBA`
- `Exam`

`Student ID`, `Admission Number`, or `Admission No` is optional. When supplied,
the ID is the primary match key. Names are used for matching and for correcting
an existing student's name.

Example CSV:

```csv
Student ID,Student Name,SBA,Exam
ADM-001,Ama Mensah,24,78
ADM-002,Kwame Addo,21,65
```

For Excel workbooks, the app scans worksheets for matching headers. If a
worksheet name matches the selected subject, it prefers that worksheet.
Otherwise, it uses the first worksheet containing the required headers.

PDF and Word text rows may include a leading row number, marks such as `25/30`
or percentages, and trailing grade text. Image-only or scanned PDFs are not
supported because the app only extracts text layers.

### Import process

1. Select the file.
2. Wait for the browser to parse it.
3. Review the preview.
4. Resolve possible name matches when prompted.
5. Confirm the import.

Valid rows must have a numeric SBA from `0` to `30`, numeric exam marks from
`0` to `100`, and a present student name. Duplicate student IDs or names within
the file are rejected. A student ID cannot duplicate a different student in
the selected class.

Unknown students are added to the selected class. Existing students matched by
ID or confirmed name are updated. Invalid, duplicate, and blank rows are
reported in the preview and excluded from the import.

Files are processed in the browser and are not sent to a server.

## Data storage and backup

Application data is stored in `localStorage` under:

```text
emc_grading_v1
```

The state includes school, term, subjects, class assignments, students,
scores, report-card fields, signatures, activity log, import audit, and the
staff password. The password is a non-cryptographic local hash, not a server
authentication mechanism.

Notable structures:

```text
students:
  { id, name, admissionNumber, age, cls }

scores:
  studentId -> subject -> { sba, exam, by, at }

rep:
  studentId -> { att, out, promo, conduct, interest, remarks }

log:
  { t, u, a, sid }
```

`localStorage` is origin-specific. Data is not shared between domains, ports,
or protocols. Clearing browser site data removes the database.

There is no server-side backup. Use **Settings > Download backup**. Before destructive
browser maintenance or migrating to another origin, preserve the JSON value
from `emc_grading_v1` using browser developer tools.

## Project structure

```text
.
├── index.html                       # UI, CSS, data model, and application JS
├── README.md                        # Project and developer documentation
├── excel-montessori-logo.png        # School logo
├── login-background.webp            # Sign-in background
├── logo.webp                        # Additional web asset
├── Gemini_Generated_Image.png       # Project image asset
├── vendor/
│   ├── fflate.browser.js            # ZIP handling for .xlsx parsing
│   ├── mammoth.browser.min.js       # .docx text and table extraction
│   ├── pdf.min.mjs                  # PDF.js main module
│   ├── pdf.worker.min.mjs           # PDF.js worker
│   └── LICENSE-*.txt                # Third-party license notices
├── .github/workflows/
│   └── jekyll-gh-pages.yml          # GitHub Pages deployment workflow
├── jekyll-docker.yml                # Optional Jekyll container CI example
└── static.yml                       # Optional static Pages workflow example
```

## Technical architecture

- The application is plain HTML, CSS, and JavaScript.
- There is no frontend framework or bundler.
- The HTML template and inline script are in `index.html`.
- User actions update the in-memory `S` state, render the active tab, and call
  `save()` for persistence.
- State is loaded once from `localStorage` and normalized before use.
- Screens are rendered as HTML strings with the `esc()` helper.
- PDF parsing uses PDF.js from `vendor/`.
- Word parsing uses Mammoth from `vendor/`.
- Excel parsing uses `fflate` and direct worksheet XML parsing.
- CSV parsing is implemented locally.
- Report-card layout and print scaling use CSS and JavaScript.

The main state variable is `S`. `tab`, `cur`, `subj`, and `rsel` track the
active view, class, subject, and report student.

## Development and local preview

Make application and style changes directly in `index.html`. Vendor changes
should be limited to upgrading or replacing bundled libraries and must retain
the license files in `vendor/`.

When changing code:

- Escape values inserted into generated HTML.
- Preserve `emc_grading_v1` compatibility unless adding a migration.
- Update defaults in `DEF()` when adding state fields.
- Guard optional arrays and objects for existing browser data.
- Test manual entry and imports for the same student.
- Test report printing at A4 landscape size.

There is no automated test suite or package script. Before a release, verify:

1. Initial password setup
2. Sign-in and sign-out
3. Student add, delete, and class move
4. Subject creation and class assignment
5. Valid and out-of-range scores
6. Totals, grades, and positions
7. CSV, Excel, PDF, and Word imports
8. Fuzzy-name and ID matching
9. Individual report editing
10. Whole-class and individual printing
11. Reload persistence
12. Light, dark, desktop, and mobile layouts

## Deployment

### GitHub Pages

`.github/workflows/jekyll-gh-pages.yml` builds the repository with Jekyll and
deploys it to GitHub Pages on pushes to `main` or manual workflow dispatch.

Before deployment:

1. Open **GitHub repository settings > Pages**.
2. Set **Source** to **GitHub Actions**.
3. Push changes to `main`.
4. Verify the Actions run and Pages environment.

The repository also contains `static.yml` and `jekyll-docker.yml` as workflow
examples. The active Pages deployment workflow is under
`.github/workflows/`.

### Manual static hosting

The project can be hosted by any static web server. Publish at least
`index.html`, the image assets, and `vendor/`. The host must serve `.mjs` files
with the JavaScript module MIME type. The PDF worker is loaded relative to
`document.baseURI`.

## Printing report cards

Report cards use an A4 landscape print layout.

1. Select the class and student scope.
2. Review the report card on the Report cards screen.
3. Use **Print selected cards**.
4. Select A4 and landscape in the browser print dialog.
5. Set margins to none or the site-appropriate minimum.
6. Enable background graphics.
7. Select **Save as PDF** if a PDF copy is required.

The printed view excludes headers, navigation, and report controls. It prints
the anthem and cover spread only when that option is enabled.

## Browser support

Use a current browser with support for `localStorage`, DOM APIs, `File`,
`FileReader`, `ArrayBuffer`, dynamic JavaScript modules, locale-aware sorting,
and A4/landscape printing.

PDF, Word, and Excel readers run entirely in the browser. Large files may
consume additional memory.

## Security considerations

This project is a static, single-device application. It does not provide
server-side authentication or encrypted storage.

- The username is fixed.
- The password is a small local hash used for basic local gating.
- Browser developer tools can inspect or modify state.
- Anyone with access to the browser profile may access or change data.
- There is no role system, remote access control, audit server, or cloud sync.

Do not treat this application as a secure multi-user system. A production
deployment requires an authenticated API, server-side database, and managed
backup strategy.

## Troubleshooting

### The login password has not been set

Enter a new password of at least six characters and confirm it.

### Login says the password is wrong

Use **Change password** after sign-in. If the password is unknown and no other
browser profile copy exists, there is no server-side reset. Clearing browser
site data will remove all application data.

### Data disappeared after a deployment or browser change

Check the app's same origin, protocol, and port. Local `localhost` storage is
separate from GitHub Pages storage and separate for different ports.

### Browser storage warning appears

The browser rejected or could not retain `localStorage`. Data will not be
reliable after the page closes. Use a browser with storage enabled and avoid
private/incognito contexts for ongoing use.

### PDF import returns no rows

Confirm that the PDF contains selectable text. OCR scanned PDFs before import.

### Excel import reports no valid worksheet

Verify the workbook is `.xlsx`, not `.xls`, and contains headers with
`Student Name`, `SBA`, and `Exam`. Name subject-specific worksheets after the
selected subject.

### Matches require confirmation

Review the candidate list and choose an existing student or add a new student.

### Report cards do not scale to one page

Use A4 landscape, print background graphics, and enable the layout to fit.
Long names or remarks may require shorter text.

## Contributing

1. Create a focused branch from `main`.
2. Preserve the project's no-build, static architecture.
3. Keep changes confined to `index.html` and related assets unless introducing
   a shared module or build process intentionally.
4. Add or update relevant README sections for user-visible behavior.
5. Run the manual smoke test before committing.
6. Open a pull request describing the behavior change and test evidence.

Do not commit browser state, passwords, student records, or private signatures.

## Third-party libraries

Third-party libraries are bundled in `vendor/`:

- `fflate` for reading `.xlsx` ZIP archives
- html2canvas and jsPDF for the report card PDF
- Mammoth.js for `.docx` parsing
- PDF.js for text-based PDF parsing

License notices:

- `vendor/LICENSE-fflate.txt`
- `vendor/LICENSE-mammoth.txt`
- `vendor/LICENSE-pdfjs.txt`
