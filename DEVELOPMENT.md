# How2 development

Python 3.12, Flask, SQLite, and vanilla JavaScript. No external database or account provider is required for local development.

## Install and run

```sh
cd How2   # cd into your clone of the How2 repo
python -m venv .venv
.venv/bin/python -m pip install -r requirements.lock
.venv/bin/python app.py init
.venv/bin/python -m gunicorn --bind 0.0.0.0:3000 --workers 2 wsgi:app
```

Initialization is idempotent. The SQLite database and generated session signing key are in ignored `instance/`. Back up both securely; never commit them. Live processes must be started again after restoring the environment. Use the existing checkout: cloud tasks are isolated, so no worktree is needed.

## Create two individual administrators

Run twice, with each administrator's own email and password. Password prompts do not echo. No default credentials exist.

```sh
.venv/bin/python app.py create-admin --role owner
.venv/bin/python app.py create-admin --role content
```

Open `/admin/login`. The owner can change account roles under Users. Content administrators can manage lessons, categories, paths, feedback, and the homepage but cannot manage users. Reset a password through the trusted operator terminal:

```sh
.venv/bin/python app.py reset-password
```

Email delivery, self-service email verification, and email password recovery are not configured. Do not claim email recovery is available. Configure and test a provider before public deployment. Google sign-in and MFA are optional and not implemented.

## Validation

```sh
.venv/bin/python -m unittest discover -s tests -v
for f in $(find static/js -name "*.js"); do node --check "$f"; done
node tests/grade.test.mjs
node tests/finance.test.mjs
curl --fail http://127.0.0.1:3000/api/catalog
```

Tests use temporary databases and verify draft visibility, publish/archive, dynamic categories, permission boundaries for owner/content/learner, per-user progress isolation, deletion, feedback, settings, paths, CSRF, quiz validation, login throttling, password-change session revocation, and recipe review visibility. `tests/test_lessons.py` covers lesson steps: schema validation for every block type, hidden drafts, per-user answers, checklists and private reflections, server grading and scores, old single-page lessons, and running `init` on an old database without losing data. `tests/grade.test.mjs` checks that browser grading matches the server rules. `tests/finance.test.mjs` covers the money math (amortization, compounding, debt-payoff order, rounding to cents, zero and edge inputs), and `tests/test_tools.py` covers saved tools (per user, at most 20, deleted with the account) and re-running `init` on an older database.

## Front-end layout

The single-page app is plain ES modules loaded by `<script type="module" src="/static/js/main.js">`, with no build step:

- `static/js/core.js`: shared state `S`, `api()`, `esc()`, `safeURL()`, `go()`, `toast()`, `modal()` and form helpers.
- `static/js/router.js`: `render()`, which maps the URL to a page. `layout.js` draws the header and footer.
- `static/js/events.js`: the document-wide click, input, change and submit handlers.
- `static/js/pages/`, `lessons/`, `tools/`, `admin/`: page renderers and their helpers.
- `static/js/lessons/player.js`: the step-by-step lesson player. `lessons/grade.js` grades guests in the browser with the same rules as `blocks.py`.
- `static/js/admin/blocks-editor.js`: the form-based lesson step editor, preview, and JSON import/export.

## Interactive lessons

A lesson's `blocks` column holds an ordered JSON list of steps. If it is empty, the lesson shows its single-page `content`, `example` and `quiz` as before. `blocks.py` defines and validates the 13 step types (text, callout, multiple_choice, true_false, ordering, matching, fill_blank, scenario, checklist, flashcards, calculator, reflection, video) and grades answers. Each step has a stable `id`, so saved answers stay attached when steps are reordered. Lessons also have `objectives`, `vocabulary` and `audience`.

Signed-in learners are graded on the server (`POST /api/lesson/<id>/answer`), and their place, answers, checklists and reflections are stored in `lesson_progress`. The score is the share of graded steps answered correctly on the first try, and the best score is kept. Finishing a lesson also sets the existing `progress.completed` flag. Guests are graded in the browser, and their place is kept in `localStorage` only. Reflections are stored only for signed-in users, are never included in admin data, and can be deleted by the learner.

Admins build steps with forms in the lesson editor, with an advanced raw-JSON view, a learner-view preview of unsaved drafts, and JSON export and import. Import is validated by the server (`validate_only`) before it fills the editor; nothing is saved until the admin saves.

## Seed lessons

Interactive lessons live in `seed_lessons/<slug>.json`, one lesson per file, in the same block format the editor uses. `python app.py init` (and every app start) loads them with `load_seed_lessons` in `seed.py`:

- A lesson whose `slug` is already in the database is skipped, so loading again never duplicates lessons or overwrites edits made in the app.
- A file with `"replaces": "<original title>"` converts one of the original seven single-page lessons in place, keeping its id so paths and progress still work. This happens only while that lesson still has its original seed text; if an admin has edited it, it is left alone.
- Lessons are published with `needs_review=1` and the file's content date.

`tests/test_seed_lessons.py` checks every file against the lesson plan (objectives, vocabulary, at least five graded checks, a "Common mistakes" callout, a hands-on activity, explanations, and HTTPS sources on approved official or nonprofit domains) and checks that the loader is idempotent.

Learning paths live in `seed_paths.json` (lessons listed by slug) and load with `load_seed_paths`. A missing path is added; one of the three original paths is upgraded only while it still holds its original lessons, so paths edited in the app are kept.

## Teach this

Every interactive lesson has a printable teacher guide at `/lesson/<id>/teach` (`static/js/pages/teach.js`), linked from the lesson page. It is built in the browser from the lesson's own blocks: objectives, a timing table scaled to the lesson's minutes, key words, discussion questions (from scenarios and reflections), the hands-on activity, an answer key and a black-and-white worksheet that starts on a new printed page. Print styles are at the end of `static/style.css`.

## Money tools

`/tools` lists the tools; each one lives at `/tools/<name>` (`budget`, `paycheck`, `savings`, `emergency`, `debt`, `card`, `loan`, `rent`, `apartment`, `hourly`, `compound`, `unit`, `tip`, plus `meals`). All math is in `static/js/tools/finance.js`, which has no DOM code. Each tool is a spec in `static/js/tools/calculators.js` (fields, repeatable rows, `run()`), drawn by one shared renderer with Reset, Print / Save as PDF and Export CSV. Charts are plain SVG strings from `static/js/tools/charts.js`.

Everything runs in the browser. Only a signed-in user pressing "Save to my account" sends entries to the server (`GET/POST /api/tools/saved`, `DELETE /api/tools/saved/<id>`; table `saved_tools`, at most 20 per user, removed with the account). Social Security and Medicare rates are in `PAYROLL` in `finance.js` with the year and the IRS source; update them together each year.

A lesson's calculator block can use any tool. `TOOL_FIELDS` in `blocks.py` lists the number fields a block may pre-fill and must match `prefill()` in `calculators.js`. The `budget` tool still accepts the old flat values (`income`, `housing`, `food`, ...).

## Current implementation and limits

- Lessons from `seed.py` (the original seven) and `seed_lessons/` (interactive lessons), six categories, searchable published content, optional form-authored quiz, explicit completion, saved lessons, progress, six learning paths, printable teacher guides, optional preferences.
- Admin lesson editor with safe headings, bold, lists, links, image URLs, and privacy-enhanced YouTube embeds, draft preview, publish/archive; category names/descriptions/icons/colors/order/visibility; lesson selection and ordering in paths; homepage text/announcement/featured lessons/color/image URL/recommended paths; feedback status and activity log.
- Budget, savings, and apartment calculators run locally in the browser, without transmitting financial entries.
- Sources and content dates are visible. Seed lessons are not expert-reviewed. Editorial review flags are shown honestly.
- Admin recipe library and meal planner support review-gated recipes, dietary preferences, meal count, and budget allowances without claiming current prices. No recipes are pre-labeled as reviewed. Administrators must supply and actually review recipes before the planner can suggest them. File uploads and a WYSIWYG editor remain future enhancements; the existing formatting toolbar and preview support safe rich content.
- No invented engagement, popularity, reviews, or testimonials.

## Public deployment prerequisites

Use HTTPS and set `HOW2_HTTPS=1` for Secure cookies. Set a stable high-entropy `HOW2_SECRET_KEY` through deployment secrets or retain the protected instance key. Optionally set `HOW2_DATABASE` to persistent storage. Terminate HTTPS at a trusted reverse proxy, configure canonical host restrictions, backups and retention, email verification/recovery, monitoring, and account-abuse controls. Review content and youth privacy/legal policies before public launch. Do not enable Flask debug mode. This is a development implementation, not a completed production launch.
