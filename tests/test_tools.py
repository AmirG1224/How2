import unittest, tempfile, sqlite3, sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app import app, init, run, rows

class SavedToolsTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.path=str(Path(self.temp.name)/'test.sqlite')
        app.config.update(TESTING=True,DATABASE=self.path)
        self.client=app.test_client()
        with app.app_context(): init()
        self.token=self.client.get('/api/session').json['csrf']
    def tearDown(self): self.temp.cleanup()
    def call(self,url,body=None,method='POST'):
        return self.client.open('/api/'+url,method=method,json=body,headers={'X-CSRF-Token':self.token})
    def signup(self,email):
        self.call('logout',{});self.token=self.client.get('/api/session').json['csrf']
        r=self.call('auth/signup',dict(email=email,password='a-long-test-password',name='Learner'))
        self.assertEqual(r.status_code,200);self.token=r.json['csrf']

    def test_save_load_is_per_user_capped_and_deleted_with_account(self):
        self.assertEqual(self.call('tools/saved',dict(tool='tip',name='x',inputs={})).status_code,401)
        self.signup('a@example.com')
        entry=dict(tool='budget',name='March',inputs={'mode':'free','incomes':[{'label':'Job','amount':'1800'}]})
        sid=self.call('tools/saved',entry).json['id']
        self.assertEqual(self.client.get('/api/tools/saved').json['saved'][0]['inputs']['incomes'][0]['amount'],'1800')
        self.assertEqual(self.call('tools/saved',dict(entry,id=sid,name='April')).json['id'],sid)
        self.assertEqual([s['name'] for s in self.client.get('/api/tools/saved').json['saved']],['April'])
        for bad in (dict(entry,tool='mortgage'),dict(entry,name=''),dict(entry,name='x'*61),dict(entry,inputs=[1]),dict(entry,inputs={'a':'x'*201}),dict(entry,inputs={'a':[{'b':{'c':1}}]})):
            self.assertEqual(self.call('tools/saved',bad).status_code,400,bad)
        for i in range(19): self.assertEqual(self.call('tools/saved',dict(entry,name=f'n{i}')).status_code,200)
        r=self.call('tools/saved',dict(entry,name='one too many'))
        self.assertEqual(r.status_code,400);self.assertIn('20',r.json['error'])
        self.signup('b@example.com')
        self.assertEqual(self.client.get('/api/tools/saved').json['saved'],[])
        self.assertEqual(self.call('tools/saved',dict(entry,id=sid)).status_code,404)
        self.assertEqual(self.call(f'tools/saved/{sid}',method='DELETE').status_code,404)
        self.assertEqual(self.call('tools/saved',dict(tool='tip',name='Dinner',inputs={'bill':'40'})).status_code,200)
        self.call('logout',{});self.token=self.client.get('/api/session').json['csrf']
        self.assertEqual(self.call('auth/login',dict(email='a@example.com',password='a-long-test-password')).status_code,200)
        self.token=self.client.get('/api/session').json['csrf']
        self.assertEqual(len(self.client.get('/api/tools/saved').json['saved']),20)
        self.assertEqual(self.call(f'tools/saved/{sid}',method='DELETE').status_code,200)
        self.assertEqual(len(self.client.get('/api/tools/saved').json['saved']),19)
        self.assertEqual(self.call('profile',dict(current_password='a-long-test-password'),method='DELETE').status_code,200)
        with app.app_context():
            self.assertEqual(rows('SELECT COUNT(*) n FROM saved_tools')[0]['n'],1)

    def test_init_on_old_database_keeps_existing_data(self):
        with app.app_context():
            run("INSERT INTO users(email,password,name) VALUES('old@example.com','hash','Old')")
            run('INSERT INTO saved(user_id,lesson_id) VALUES(1,1)')
            run('INSERT INTO progress(user_id,lesson_id,completed) VALUES(1,2,1)')
            run("INSERT INTO feedback(type,message) VALUES('idea','keep me')")
        # Make it look like a database from before this phase.
        con=sqlite3.connect(self.path);con.execute('DROP TABLE saved_tools');con.commit()
        tables=('users','saved','progress','feedback','settings','paths','categories','lessons','recipes')
        snap=lambda c:{t:c.execute(f'SELECT * FROM {t} ORDER BY rowid').fetchall() for t in tables}
        before=snap(con);con.close()
        with app.app_context(): init()
        con=sqlite3.connect(self.path)
        self.assertEqual(snap(con),before)
        self.assertEqual(con.execute('SELECT COUNT(*) FROM saved_tools').fetchone()[0],0)
        con.close()

if __name__=='__main__': unittest.main()
