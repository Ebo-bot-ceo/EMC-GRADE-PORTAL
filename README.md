# Excel-Montessori-Grading-system

## Importing scores

Open **Scores**, select the class and subject, then upload a CSV, Excel `.xlsx`,
text-based PDF, or Word `.docx` document with columns headed **Student Name**,
**SBA**, and **Exam**. **Student ID** or **Admission Number** is optional and,
when present, is used as the primary match key. SBA marks must be between 0 and
30; exam marks must be between 0 and 100. For Excel workbooks with
subject-specific worksheets, name the worksheet after its subject. Review the
preview, resolve possible name matches, and confirm before importing. Valid
students not already in the selected class are added automatically, corrected
names and scores are saved to the app's local database, and each upload is
recorded in the activity log. PDF and Word text rows may include a leading row
number, marks written as fractions (for example `25/30`) or percentages, and
trailing grade text. Files are processed in the browser and are not uploaded;
scanned/image-only PDFs are not supported.

The document readers are bundled in `vendor/` so importing works without
loading code from a third-party CDN. Their license notices are included there.
