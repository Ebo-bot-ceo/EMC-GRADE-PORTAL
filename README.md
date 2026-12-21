# Excel-Montessori-Grading-system

## Importing scores

Open **Scores**, select the class and subject, then upload a text-based PDF,
Word `.docx`, or Excel `.xlsx` document with columns headed **Student Name**,
**SBA**, and **Exam**. SBA marks must be between 0 and 30; exam marks must be
between 0 and 100. For Excel workbooks with subject-specific worksheets, name
the worksheet after its subject. Review the preview before importing. Students
not already in the selected class are added automatically. PDF and Word text
rows may include a leading row number, marks written as fractions (for example
`25/30`) or percentages, and trailing grade text. Files are processed in the
browser and are not uploaded; scanned/image-only PDFs are not supported.

The document readers are bundled in `vendor/` so importing works without
loading code from a third-party CDN. Their license notices are included there.
