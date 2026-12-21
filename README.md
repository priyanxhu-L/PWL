# PWL

Use your existing private bookmark to open the current site. Keep the full bookmark outside this repository. The source package contains neither your PIN nor your records. It cannot recover a lost bookmark.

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

This folder can be the root of your private student GitHub repository. Use main as the default branch. Do not add production backups, tokens, passwords or your private bookmark. Check the collaborator username before granting write access.

For a future development environment with Node 24, run node build.mjs followed by node tests/check.mjs. Tests use a temporary key and an in-memory database. No live user data is accessed.

The included GitHub workflow checks pushes to main and pull requests. Deployment is off by default. No external service is configured by unzipping. Do not run deploy.cmd until you intend to deploy independently. For future deployment choose a unique Worker name if pwl already exists in your account, keep the database ID generated on first deployment, and retain the complete private URL fragment after #. A fresh database requires its own PIN setup and restore of your saved ZIP. For optional automatic updates, configure a protected production environment, the existing D1 database ID in wrangler.jsonc as valid JSON, restricted CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN secrets and the PWL_DEPLOY variable set to enabled only after review.
