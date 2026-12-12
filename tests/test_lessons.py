import unittest, tempfile, json, sqlite3, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import app, init, run, rows
from blocks import grade, validate_blocks, BlockError
from werkzeug.security import generate_password_hash

MC = {'id': 'mc', 'type': 'multiple_choice', 'question': 'Pick the needs', 'options': [
    {'text': 'Rent', 'correct': True, 'explanation': 'Housing is a need.'},
    {'text': 'Concert', 'correct': False, 'explanation': 'Fun, but a want.'},
    {'text': 'Groceries', 'correct': True, 'explanation': 'Food is a need.'}]}
TF = {'id': 'tf', 'type': 'true_false', 'statement': 'Net pay is before taxes.', 'answer': False, 'explanation': 'Net pay is after deductions.'}
ORDER = {'id': 'ord', 'type': 'ordering', 'prompt': 'Order the steps', 'items': ['Find pay', 'List costs', 'Save'], 'explanation': 'Start with income.'}
MATCH = {'id': 'mat', 'type': 'matching', 'prompt': 'Match', 'pairs': [{'term': 'Gross', 'definition': 'Before deductions'}, {'term': 'Net', 'definition': 'After deductions'}]}
FILL = {'id': 'fill', 'type': 'fill_blank', 'prompt': '$1,800 minus $1,300 is?', 'kind': 'number', 'answer': 500, 'tolerance': 0.5, 'explanation': 'Subtract.'}
ALL_TYPES = [
    {'type': 'text', 'body': '## Hello\n\nSome **text**.'},
    {'type': 'callout', 'style': 'safety', 'title': 'Safety first', 'body': 'Turn off the power.'},
    MC, TF, ORDER, MATCH, FILL,
    {'type': 'fill_blank', 'prompt': 'Short word for money in?', 'kind': 'text', 'accepted': ['income', 'Pay']},
    {'type': 'scenario', 'title': 'Short paycheck', 'nodes': [
        {'text': 'Your paycheck is $40 short.', 'choices': [{'label': 'Check the pay stub', 'feedback': 'Good start.', 'next': 1}, {'label': 'Ignore it', 'feedback': 'It may happen again.', 'next': None}]},
        {'text': 'You found a missing hour.', 'choices': []}]},
    {'type': 'checklist', 'title': 'Try it', 'items': ['Find your pay stub', 'Circle net pay']},
    {'type': 'flashcards', 'title': 'Key words'},
    {'type': 'calculator', 'tool': 'budget', 'values': {'income': 1800, 'housing': 900}},
    {'id': 'ref', 'type': 'reflection', 'prompt': 'What surprised you?'},
    {'type': 'video', 'url': 'https://www.youtube-nocookie.com/embed/abc_123', 'title': 'Budget basics'},
]
VOCAB = [{'term': 'Net pay', 'definition': 'Pay after deductions.'}]


class LessonEngineTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        app.config.update(TESTING=True, DATABASE=str(Path(self.temp.name) / 'test.sqlite'))
        self.client = app.test_client()
        with app.app_context():
            init()
            run('INSERT INTO users(email,password,name,role) VALUES(?,?,?,?)', ('owner@example.com', generate_password_hash('unique-owner-password'), 'Owner', 'owner'))
        self.token = self.client.get('/api/session').json['csrf']

    def tearDown(self): self.temp.cleanup()

    def post(self, url, body, method='POST'):
        return self.client.open('/api/' + url, method=method, json=body, headers={'X-CSRF-Token': self.token})

    def as_user(self, email, password='owner-password-long!'):
        self.post('logout', {}); self.token = self.client.get('/api/session').json['csrf']
        r = self.post('auth/login', dict(email=email, password=password))
        if r.status_code == 401: r = self.post('auth/signup', dict(email=email, password=password, name=email.split('@')[0]))
        self.assertEqual(r.status_code, 200, r.json); self.token = r.json['csrf']

    def owner(self): self.as_user('owner@example.com', 'unique-owner-password')

    def lesson(self, blocks, status='published', **extra):
        return dict(title='Block lesson', category_id=1, description='Steps', minutes=5, difficulty='Beginner', content='', example='', quiz='[]',
                    keywords='', status=status, review_date='2026-12-01', sources='', needs_review=1, blocks=json.dumps(blocks),
                    objectives=json.dumps(['Read a pay stub']), vocabulary=json.dumps(VOCAB), audience='Teens', **extra)

    def create(self, blocks, status='published'):
        self.owner()
        r = self.post('admin/lessons', self.lesson(blocks, status)); self.assertEqual(r.status_code, 200, r.json)
        return r.json['id']

    def test_valid_lesson_with_every_block_type(self):
        lid = self.create(ALL_TYPES)
        lesson = next(l for l in self.client.get('/api/catalog').json['lessons'] if l['id'] == lid)
        blocks = json.loads(lesson['blocks'])
        self.assertEqual([b['type'] for b in blocks], [b['type'] for b in ALL_TYPES])
        self.assertTrue(all(b['id'] for b in blocks))
        self.assertEqual(len({b['id'] for b in blocks}), len(blocks))
        self.assertEqual(json.loads(lesson['objectives']), ['Read a pay stub'])
        self.assertEqual(lesson['audience'], 'Teens')

    def test_schema_rejects_bad_blocks_for_each_type(self):
        bad = [
            ({'type': 'nope'}, 'unknown block type'),
            ({'type': 'text', 'body': ''}, '"body"'),
            ({'type': 'callout', 'style': 'loud', 'body': 'x'}, '"style"'),
            (dict(MC, options=[dict(o, correct=False) for o in MC['options']]), 'at least one option correct'),
            (dict(MC, options=MC['options'][:1]), '"options" needs 2 to 6'),
            (dict(TF, answer='false'), '"answer" must be true or false'),
            (dict(ORDER, items=['only one']), '"items" needs 2 to 8'),
            (dict(MATCH, pairs=[{'term': 'a', 'definition': 'same'}, {'term': 'b', 'definition': 'Same'}]), 'definitions must all be different'),
            (dict(FILL, tolerance=-1), 'cannot be negative'),
            (dict(FILL, kind='date'), '"kind" must be number or text'),
            ({'type': 'fill_blank', 'prompt': 'x', 'kind': 'text', 'accepted': []}, '"accepted" needs 1 to 10'),
            ({'type': 'scenario', 'nodes': [{'text': 'Start', 'choices': [{'label': 'Loop', 'next': 0}]}]}, 'later node'),
            ({'type': 'checklist', 'items': []}, '"items" needs 1 to 20'),
            ({'type': 'calculator', 'tool': 'budget', 'values': {'rent': 5}}, 'values must use'),
            ({'type': 'calculator', 'tool': 'mortgage'}, '"tool" must be one of'),
            ({'type': 'reflection', 'prompt': ''}, '"prompt"'),
            ({'type': 'video', 'url': 'https://www.youtube.com/watch?v=abc', 'title': 'x'}, 'youtube-nocookie'),
            ([{'id': 'same', 'type': 'text', 'body': 'a'}, {'id': 'same', 'type': 'text', 'body': 'b'}], '"id" must be unique'),
        ]
        self.owner()
        for block, message in bad:
            blocks = block if isinstance(block, list) else [block]
            r = self.post('admin/lessons', self.lesson(blocks))
            self.assertEqual(r.status_code, 400, block)
            self.assertIn(message, r.json['error'], block)
        r = self.post('admin/lessons', self.lesson([{'type': 'flashcards'}]) | {'vocabulary': '[]'})
        self.assertIn('add lesson vocabulary first', r.json['error'])
        self.assertEqual(self.post('admin/lessons', self.lesson('not a list')).status_code, 400)

    def test_validate_only_does_not_save(self):
        self.owner(); before = len(self.client.get('/api/admin').json['lessons'])
        self.assertEqual(self.post('admin/lessons', self.lesson([MC], validate_only=True)).status_code, 200)
        self.assertEqual(len(self.client.get('/api/admin').json['lessons']), before)

    def test_drafts_stay_hidden(self):
        lid = self.create([MC], status='draft')
        self.assertNotIn(lid, [l['id'] for l in self.client.get('/api/catalog').json['lessons']])
        self.as_user('learner@example.com')
        self.assertEqual(self.client.get(f'/api/lesson/{lid}/state').status_code, 404)
        self.assertEqual(self.post(f'lesson/{lid}/answer', dict(block_id='mc', response=[0, 2])).status_code, 404)

    def test_server_grading_and_scores(self):
        lid = self.create([{'type': 'text', 'body': 'Intro'}, MC, TF, ORDER, MATCH, FILL])
        self.assertEqual(self.client.get(f'/api/lesson/{lid}/state').status_code, 200)
        self.as_user('learner@example.com')
        answer = lambda bid, resp: self.post(f'lesson/{lid}/answer', dict(block_id=bid, response=resp)).json
        self.assertEqual(answer('mc', [0, 2]), {'ok': True, 'correct': True, 'first': True})
        self.assertFalse(answer('tf', True)['correct'])
        self.assertEqual(answer('tf', False), {'ok': True, 'correct': True, 'first': False})  # retry allowed, first try kept
        self.assertTrue(answer('ord', [0, 1, 2])['correct'])
        self.assertFalse(answer('mat', [1, 0])['correct'])
        # FILL left unanswered
        r = self.post(f'lesson/{lid}/complete', {}).json
        self.assertEqual(r['score'], 0.4)  # 2 of 5 graded blocks right on the first try
        self.assertEqual(r['best_score'], 0.4)
        self.assertEqual(self.client.get('/api/library').json['progress'][0]['completed'], 1)
        self.assertTrue(answer('mat', [0, 1])['correct'])
        self.assertTrue(answer('fill', '$500.25')['correct'])
        r = self.post(f'lesson/{lid}/complete', {}).json
        self.assertEqual(r['score'], 0.6); self.assertEqual(r['best_score'], 0.6)
        # malformed answers and ungraded steps are refused
        self.assertEqual(self.post(f'lesson/{lid}/answer', dict(block_id='ord', response=[0, 0, 1])).status_code, 400)
        self.assertEqual(self.post(f'lesson/{lid}/answer', dict(block_id='mc', response='0')).status_code, 400)
        text_id = json.loads(next(l for l in self.client.get('/api/catalog').json['lessons'] if l['id'] == lid)['blocks'])[0]['id']
        self.assertEqual(self.post(f'lesson/{lid}/answer', dict(block_id=text_id, response=1)).status_code, 400)
        self.assertEqual(self.post(f'lesson/{lid}/answer', dict(block_id='missing', response=1)).status_code, 404)

    def test_grade_rules(self):
        self.assertFalse(grade(MC, [0]))  # must select every correct option
        self.assertFalse(grade(MC, [0, 1, 2]))
        self.assertTrue(grade(FILL, '500'))
        self.assertTrue(grade(FILL, '1,000') is False)
        self.assertFalse(grade(FILL, 'five hundred'))
        text = validate_blocks([{'type': 'fill_blank', 'prompt': 'x', 'kind': 'text', 'accepted': ['Net  Pay']}])[0]
        self.assertTrue(grade(text, '  net pay '))
        with self.assertRaises(BlockError): grade(MATCH, [0, 5])

    def test_answers_reflections_and_checklists_are_per_user(self):
        lid = self.create(ALL_TYPES)
        blocks = json.loads(next(l for l in self.client.get('/api/catalog').json['lessons'] if l['id'] == lid)['blocks'])
        checklist = next(b['id'] for b in blocks if b['type'] == 'checklist')
        self.as_user('alex@example.com')
        self.post(f'lesson/{lid}/answer', dict(block_id='mc', response=[1]))
        self.assertEqual(self.post(f'lesson/{lid}/checklist', dict(block_id=checklist, checked=[1, 0, 1])).status_code, 200)
        self.assertEqual(self.post(f'lesson/{lid}/reflection', dict(block_id='ref', text='My private note')).status_code, 200)
        self.assertEqual(self.post(f'lesson/{lid}/step', dict(step_index=4)).status_code, 200)
        state = self.client.get(f'/api/lesson/{lid}/state').json
        self.assertEqual(state['step_index'], 4)
        self.assertEqual(state['answers'][checklist], {'checked': [0, 1]})
        self.assertEqual(state['answers']['ref'], {'text': 'My private note'})
        self.assertEqual(self.post(f'lesson/{lid}/checklist', dict(block_id=checklist, checked=[9])).status_code, 400)
        self.as_user('sam@example.com')
        state = self.client.get(f'/api/lesson/{lid}/state').json
        self.assertEqual((state['answers'], state['step_index']), ({}, 0))
        self.owner()
        self.assertNotIn('My private note', self.client.get('/api/admin').get_data(as_text=True))
        self.as_user('alex@example.com')
        self.post(f'lesson/{lid}/reflection', dict(block_id='ref', text=''))
        self.assertNotIn('ref', self.client.get(f'/api/lesson/{lid}/state').json['answers'])
        self.assertEqual(self.post('profile', dict(current_password='owner-password-long!'), method='DELETE').status_code, 200)
        with app.app_context(): self.assertEqual(rows('SELECT * FROM lesson_progress WHERE user_id NOT IN (SELECT id FROM users)'), [])

    def test_old_lessons_keep_working_and_blocks_survive_partial_updates(self):
        self.owner()
        # A single-page lesson saved by an older editor that knows nothing about steps.
        legacy = dict(title='Legacy', category_id=1, description='Old style', minutes=5, difficulty='Beginner', content='## Old\n\nText', example='',
                      quiz='[]', keywords='', status='published', review_date='2026-10-24', sources='', needs_review=1)
        r = self.post('admin/lessons', legacy); self.assertEqual(r.status_code, 200)
        old = next(l for l in self.client.get('/api/catalog').json['lessons'] if l['id'] == r.json['id'])
        self.assertEqual((old['blocks'], old['content']), ('[]', '## Old\n\nText'))
        self.assertEqual(self.post('admin/lessons', dict(legacy, id=old['id'], title='Legacy 2')).status_code, 200)
        lid = self.create([MC])
        update = self.lesson([MC]); [update.pop(k) for k in ('blocks', 'objectives', 'vocabulary', 'audience')]
        self.assertEqual(self.post('admin/lessons', dict(update, id=lid, title='Renamed')).status_code, 200)
        lesson = next(l for l in self.client.get('/api/catalog').json['lessons'] if l['id'] == lid)
        self.assertEqual((lesson['title'], json.loads(lesson['blocks'])[0]['id']), ('Renamed', 'mc'))
        self.assertEqual(lesson['audience'], 'Teens')


class OldDatabaseTests(unittest.TestCase):
    def test_init_on_old_database_keeps_data(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = str(Path(tmp) / 'old.sqlite')
            con = sqlite3.connect(path)
            # Schema as deployed before Phase 1.
            con.executescript('''
            CREATE TABLE users(id INTEGER PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,name TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',preferences TEXT DEFAULT '{}');
            CREATE TABLE categories(id INTEGER PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL,icon TEXT,color TEXT,position INTEGER DEFAULT 0,visible INTEGER DEFAULT 1);
            CREATE TABLE lessons(id INTEGER PRIMARY KEY,title TEXT NOT NULL,category_id INTEGER NOT NULL REFERENCES categories(id),description TEXT NOT NULL,minutes INTEGER DEFAULT 5,difficulty TEXT DEFAULT 'Beginner',content TEXT NOT NULL,example TEXT DEFAULT '',quiz TEXT DEFAULT '[]',keywords TEXT DEFAULT '',status TEXT DEFAULT 'draft',review_date TEXT DEFAULT '',sources TEXT DEFAULT '',needs_review INTEGER DEFAULT 1,updated TEXT DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE progress(user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,lesson_id INTEGER REFERENCES lessons(id),completed INTEGER DEFAULT 0,updated TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,lesson_id));
            CREATE TABLE settings(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT);
            INSERT INTO users(email,password,name) VALUES('kept@example.com','hash','Kept');
            INSERT INTO categories(name,description) VALUES('Money','Desc');
            INSERT INTO lessons(title,category_id,description,content,status) VALUES('Old lesson',1,'Old','Old content','published');
            INSERT INTO progress(user_id,lesson_id,completed) VALUES(1,1,1);
            INSERT INTO settings(id,data) VALUES(1,'{"headline":"Kept"}');
            ''')
            con.commit(); con.close()
            app.config.update(TESTING=True, DATABASE=path)
            with app.app_context():
                init(); init()  # idempotent
                self.assertEqual(rows('SELECT title,content,blocks,objectives,vocabulary,audience FROM lessons'), [dict(title='Old lesson', content='Old content', blocks='[]', objectives='[]', vocabulary='[]', audience='')])
                self.assertEqual(rows('SELECT email,auth_version FROM users'), [dict(email='kept@example.com', auth_version=0)])
                self.assertEqual(rows('SELECT completed FROM progress'), [dict(completed=1)])
                self.assertEqual(rows('SELECT data FROM settings'), [dict(data='{"headline":"Kept"}')])
                self.assertEqual(len(rows('SELECT name FROM categories')), 1)  # not re-seeded
                self.assertEqual(rows('SELECT * FROM lesson_progress'), [])


if __name__ == '__main__': unittest.main()
