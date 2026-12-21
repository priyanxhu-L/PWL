# PWL

Open https://pwl.priyanxhu.workers.dev on a trusted browser. Pair it once using the private device code from Cloudflare D1 (pwl-study → pwl_setup), then unlock with the PIN. Clearing browser storage requires pairing again. Never commit codes, PINs or backups.

## Daily use

1. Add theory or lab subjects under Subjects. Add syllabus topics there or from Syllabus.
2. Use Quick upload from Overview for unsorted files. Upload from a subject to assign it immediately. Library supports Notes, Assignments, Question Banks and Miscellaneous. Units are optional. Office previews extract text for DOCX, PPTX and XLSX. Download legacy formats for viewing. For files over 20 MB, add a Drive link. Linked items remain subject to their original sharing permissions.
3. Add study blocks in Calendar. Start a timer from a block or log time and choose its matching plan. A timer continues while the screen locks. Stop and save to record it. Day, week and month views share one plan.
4. Calendar understands common phrases such as “kal holiday hai” and “aaj 2 hours outing”. Adjust hours manually for partial days. It uses a 31-day planning window with 4 hours on weekdays and 9 hours on weekends or holidays. Each upcoming exam reserves up to 3 hours before its date. The planner moves unfinished work without moving exams. Review imported dates before saving. Use manual entry for scans.
5. Exam Focus Mode starts seven days before an exam. The local plan runs without an AI key. Gemini Nano depends on browser and device support. Other assistant links open separately.
6. Quick add includes pending lab work. Completed labs disappear from Overview and remain in Settings. Count a double-period lab as one attendance entry.
7. Use Settings to complete a semester, unlock through a given semester, or relock. Confirm with your PIN. Earlier records remain available. Settings also contains sync and backups. Wait for Cloud synced before switching devices. Export a ZIP before restoring. A restore replaces all records. ZIP files are unencrypted and include attachments but not the PIN, access settings or contents of external links. Keep backups outside Git.

## Source guide

- dist/app.js contains navigation, subjects, attendance forms and semester access.
- dist/files.js handles upload, duplicate detection, preview and backups.
- dist/planner.js contains the calendar, study timer, reports and assistant.
- dist/exams.js handles PDF text extraction, exam review, attendance calculations and date helpers.
- dist/sync.js manages encrypted local cache, sync and locking. dist/gate.js handles sign-in.
- worker.mjs handles authenticated requests. This portable build uses a DB binding with a D1 adapter. The current hosted site uses separate storage. Do not point the package at the existing live site.
- PDF.js and fflate are included with licenses.

## Private development

Use Node 24. Run node build.mjs and node tests/check.mjs. Tests use synthetic data and an in-memory database. Production uses the existing pwl-study database. Never use production for tests. Keep deployments disabled until production access is configured. Drive backups are scheduled separately in ChatGPT and depend on its Cloudflare and Drive connections.
