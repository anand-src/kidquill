# Kidquill Studio

Sign in at **Account** with a verified email and open `/#/admin`. The owner must explicitly provision the account using the [first-admin runbook](STUDIO_SECURITY.md).

- **Overview** shows distinct active content identities together with bundled C content, quiz version states, validation issues, reports and recorded activity.
- **Curriculum** supports courses and topics. Use distinct, stable topic IDs across courses. Publish the course and topic before dependent lessons or quizzes. The student library displays courses with a lesson or quiz. The existing bundled C course stays available.
- **Question bank** supports search, course/topic/difficulty/type/state filters, selection and export, version archive and restore, duplication, and preview. Use unique option IDs; correct answers refer to those IDs. For C output, document controlled C17 compiler evidence before review. The structural check does not judge educational accuracy.
- **Lessons** support objectives, worked code, expected output, references, optional Markdown and versions. Markdown supports paragraphs, headings, bullet lists, inline code, bold and fenced code. Raw HTML and Markdown links are rendered as text. Link a published quiz to a lesson using the quiz's **Associated lesson ID**.
- **Quizzes** and **Daily quizzes** are described in the [publishing guide](QUIZ_PUBLISHING_GUIDE.md).
- **Import and export** previews versioned JSON or question CSV, flags rejected and duplicate rows, and asks for explicit confirmation. See the [format and templates](QUESTION_IMPORT_SCHEMA.md).
- **Version history** shows previous revisions. **Audit log** shows the most recent server records. The import summary displayed on this device supplements the permanent audit log.

When leaving an edited form with a Studio link or choosing a different item, confirm whether to discard changes. Closing or reloading the tab invokes the browser's unsaved-change prompt where supported.
