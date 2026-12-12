import unittest, tempfile, json, sys
from pathlib import Path
from urllib.parse import urlparse
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import app, init, run, rows
from blocks import validate_blocks, validate_lesson_extras, GRADED
from seed import SEED_DIR, LESSONS

FILES = sorted(SEED_DIR.glob('*.json'))
# Official and nonprofit sources the content plan allows (plus subdomains).
APPROVED = ('consumerfinance.gov', 'irs.gov', 'fdic.gov', 'ncua.gov', 'ftc.gov', 'identitytheft.gov', 'investor.gov', 'studentaid.gov',
            'annualcreditreport.com', 'healthcare.gov', 'foodsafety.gov', 'usda.gov', 'fda.gov', 'nhtsa.gov', 'nfpa.org', 'ready.gov',
            'hud.gov', 'dol.gov', 'youthrules.gov', 'careeronestop.org', 'naic.org', 'vote.gov', 'usa.gov', 'myplate.gov', 'cdc.gov', 'energy.gov', 'epa.gov', 'fema.gov', 'ca.gov', 'michigan.gov', 'floodsmart.gov', 'uscis.gov', 'eeoc.gov')


class SeedContentTests(unittest.TestCase):
    def test_every_seed_lesson_follows_the_lesson_plan(self):
        self.assertTrue(FILES)
        for f in FILES:
            with self.subTest(f.name):
                x = json.loads(f.read_text())
                self.assertEqual(x['slug'], f.stem)
                self.assertTrue(x['title'].startswith('How2 '))
                objectives, vocab, _ = validate_lesson_extras(x['objectives'], x['vocabulary'], x['audience'])
                blocks = validate_blocks(x['blocks'], vocab)
                self.assertTrue(2 <= len(objectives) <= 4 and 3 <= len(vocab) <= 8)
                self.assertGreaterEqual(sum(b['type'] in GRADED for b in blocks), 5, 'needs 2+ checks plus a 3+ question knowledge check')
                self.assertTrue(any(b['type'] == 'callout' and b['style'] == 'mistakes' for b in blocks))
                self.assertTrue(any(b['type'] in ('checklist', 'calculator') for b in blocks), 'needs a hands-on activity')
                self.assertTrue(all(b.get('explanation') or b['type'] != 'true_false' for b in blocks))
                self.assertTrue(all(o['explanation'] for b in blocks if b['type'] == 'multiple_choice' for o in b['options']))
                self.assertTrue(x['sources'] and x['review_date'] and x['difficulty'] in ('Beginner', 'Intermediate', 'Advanced'))
                for s in x['sources']:
                    host = urlparse(s).hostname or ''
                    self.assertTrue(s.startswith('https://') and any(host == d or host.endswith('.' + d) for d in APPROVED), s)
                if 'replaces' in x: self.assertIn(x['replaces'], [l[1] for l in LESSONS])


class SeedLoaderTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        app.config.update(TESTING=True, DATABASE=str(Path(self.temp.name) / 'test.sqlite'))
        self.ctx = app.app_context(); self.ctx.push()

    def tearDown(self):
        self.ctx.pop(); self.temp.cleanup()

    def test_fresh_install_loads_everything_once_and_converts_originals(self):
        init()
        new = sum('replaces' not in json.loads(f.read_text()) for f in FILES)
        converted = [json.loads(f.read_text()) for f in FILES if 'replaces' in json.loads(f.read_text())]
        self.assertEqual(len(rows('SELECT id FROM lessons')), len(LESSONS) + new)
        for x in converted:
            l = rows('SELECT id,slug,blocks,needs_review FROM lessons WHERE title=?', (x['replaces'],))[0]
            self.assertLessEqual(l['id'], len(LESSONS))  # same row, so paths and progress keep working
            self.assertEqual((l['slug'], l['needs_review']), (x['slug'], 1)); self.assertNotEqual(l['blocks'], '[]')
        before = rows('SELECT id,slug,title,blocks FROM lessons ORDER BY id')
        init()
        self.assertEqual(rows('SELECT id,slug,title,blocks FROM lessons ORDER BY id'), before)

    def test_admin_edits_are_never_overwritten(self):
        init()
        run("UPDATE lessons SET title='Edited by admin', blocks='[]', status='draft' WHERE slug=?", (FILES[0].stem,))
        init()
        self.assertEqual(rows('SELECT title,blocks,status FROM lessons WHERE slug=?', (FILES[0].stem,)), [dict(title='Edited by admin', blocks='[]', status='draft')])

    def test_edited_original_lesson_is_not_converted(self):
        # Build the database without the loader, edit an original lesson, then run init.
        import seed as seed_module
        original = seed_module.load_seed_lessons
        seed_module.load_seed_lessons = lambda db: None
        try: init()
        finally: seed_module.load_seed_lessons = original
        run("UPDATE lessons SET content='My own words' WHERE title='How2 Understand Credit'")
        init()
        l = rows("SELECT slug,blocks,content FROM lessons WHERE title='How2 Understand Credit'")
        self.assertEqual(l, [dict(slug=None, blocks='[]', content='My own words')])
        self.assertEqual(len(rows("SELECT id FROM lessons WHERE slug='understand-credit'")), 0)


    def test_seed_paths_load_once_and_keep_admin_edits(self):
        paths = json.loads((SEED_DIR.parent / 'seed_paths.json').read_text())
        slugs = {f.stem for f in FILES}
        for p in paths: self.assertTrue(set(p['lessons']) <= slugs, p['name'])
        init()
        got = {r['name']: json.loads(r['lessons']) for r in rows("SELECT name,lessons FROM paths WHERE status='published'")}
        for p in paths:
            ids = [rows('SELECT id FROM lessons WHERE slug=?', (s,))[0]['id'] for s in p['lessons']]
            self.assertEqual(got[p['name']], ids)  # original paths are upgraded, new ones added
        self.assertEqual(len(got), len(paths))
        run("UPDATE paths SET lessons='[1]' WHERE name='First Car'")
        run("UPDATE paths SET lessons='[2,1]' WHERE name='Financial Foundations'")
        init()
        self.assertEqual(rows("SELECT lessons FROM paths WHERE name IN ('First Car','Financial Foundations') ORDER BY name"),
                         [dict(lessons='[2,1]'), dict(lessons='[1]')])
        self.assertEqual(len(rows('SELECT id FROM paths')), len(paths))


if __name__ == '__main__': unittest.main()
