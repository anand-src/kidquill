# Question import format

Use the templates in Studio or [sample-question.json](samples/sample-question.json) and [sample-question.csv](samples/sample-question.csv). Both samples describe the same stable ID; import either format.

## JSON v1

Root: `{"version":1,"documents":[...]}`. Each document has `kind`, `id`, `title`, `provenance` and `data`. IDs use lowercase letters, digits and hyphens (up to 128 characters). A question uses `data.question` for its student-facing fields and `data.objective` for the topic objective ID. It may include references, misconceptions and verification evidence. For authors, provenance is `{"source":"manual"}` or `{"source":"import","reference":"..."}`. The server allocates version numbers when it saves a draft.

## CSV v1

The v1 format is identified by the header. Required columns: `id,language,topic,question,option_a,option_b,correct,explanation`. The optional columns are `objective,difficulty,type,code,option_c,option_d,option_e,option_f,hint,tags`. Use `a|c` for multiple answers and `tag-1|tag-2` for tags. The CSV parser supports quoted commas, line breaks and doubled quotes. If omitted, difficulty is `beginner`, type is `single_choice`, and the topic's first objective is used.

- Up to **512,000 bytes** and **100 records** per upload; code is limited to 20,000 characters. Quiz documents also have their own question and payload limits.
- Preview checks IDs, options, answers, known references, duplicate wording and repeated rows. Review flagged rows before confirming. Confirmed drafts commit as a single batch or roll back together. Imports do not publish any content.
- CSV exports quote delimiters and prefix spreadsheet-formula cells with an apostrophe. Prefer JSON for lossless interchange: CSV exports re-label options `a`–`f` and omit revision metadata and verification evidence.
- Import text is rendered through React. Snippets are displayed as code and are never executed by the app.
