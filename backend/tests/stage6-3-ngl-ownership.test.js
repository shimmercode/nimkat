// Stage 6.3 NGL ownership: one student cannot read or act on another student's session or history.
// Fixture copied from tests/gameleague.test.js (same in-memory schema and real module wiring).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const express=require('express');
const {settingsStore}=require('../src/modules/settings/store');
const {paymentModule}=require('../src/modules/payments');
const {clubModule}=require('../src/modules/club');
const {period}=require('../src/modules/club/engine');
const {gameLeagueModule}=require('../src/modules/gameleague');
async function fixture(t){
 const db=new Database(':memory:');let time=Date.UTC(2026,9,20,12);
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT,mobile TEXT,created_at TEXT);
 INSERT INTO users VALUES(1,'شاگرد یک','student','09120000001','2026-10-20 11:00:00'),(2,'شاگرد دو','student','09120000002','2026-10-20 11:00:00'),(3,'مدیر','admin','09120000000','2026-10-20 11:00:00'),(4,'مدرس','teacher','09120000004','2026-10-20 11:00:00'),(5,'شاگرد سه','student','09120000005','2026-10-20 11:00:00');
 CREATE TABLE classes(id INTEGER PRIMARY KEY,title TEXT,kind TEXT,teacher_id INTEGER,capacity INTEGER,taken INTEGER,price INTEGER);INSERT INTO classes VALUES(1,'درس','private',1,5,0,10000);
 CREATE TABLE bookings(id INTEGER PRIMARY KEY,user_id INTEGER,class_id INTEGER,sessions INTEGER,people INTEGER,status TEXT);INSERT INTO bookings VALUES(1,1,1,1,1,'confirmed'),(2,2,1,1,1,'confirmed');
 CREATE TABLE coupons(code TEXT,percent INTEGER);
 CREATE TABLE class_occurrences(id INTEGER PRIMARY KEY,class_id INTEGER,teacher_id INTEGER,starts_at INTEGER,ends_at INTEGER,status TEXT);CREATE TABLE booking_occurrences(booking_id INTEGER,occurrence_id INTEGER);
 CREATE TABLE teacher_accounts(user_id INTEGER,teacher_id INTEGER,status TEXT);INSERT INTO teacher_accounts VALUES(4,1,'approved');
 CREATE TABLE chat_posts(id INTEGER PRIMARY KEY,room_id TEXT,sender_id INTEGER,text TEXT,created_at INTEGER,deleted_at INTEGER);CREATE TABLE chat_members(room_id TEXT,user_id INTEGER);
 `);
 const settings=settingsStore(db,Buffer.alloc(32,1)),app=express();app.use(express.json());
 const auth=(req,res,next)=>{req.user=db.prepare('SELECT * FROM users WHERE id=?').get(Number(req.get('test-user')||1));if(!req.user)return res.status(401).json({error:'unauthorized'});next();};
 const requireRole=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({error:'forbidden'});
 const finance=paymentModule(app,{db,auth,settings,providers:{},now:()=>time});
 const club=clubModule(app,{db,auth,requireRole,settings,finance,now:()=>time});
 const games=gameLeagueModule(app,{db,auth,requireRole,settings,finance,events:null,club,now:()=>time});
 app.use((req,res)=>res.status(404).json({error:'not found'}));
 app.use((e,req,res,next)=>res.status(e.status||500).json({error:e.message}));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));db.close();});
 const req=async(path,body,uid=1,method=body?'POST':'GET')=>{const r=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{method,headers:{'Content-Type':'application/json','test-user':String(uid)},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
 const gupdate=fn=>{const c=games.configuration();fn(c);return games.validateAndSave(c.version,c,3);};
 const stateOf=sid=>JSON.parse(db.prepare('SELECT state FROM game_sessions WHERE id=?').get(sid).state);
 const advance=ms=>time+=ms;
 return {db,club,finance,games,req,gupdate,stateOf,advance,now:()=>time};
}


test('a student cannot read or act on another student\'s word session; the owner still can', async (t) => {
  const f = await fixture(t);
  const start = await f.req('/games/word/start', { difficulty: 'easy' }, 1);
  assert.equal(start.status, 200);
  const sid = start.data.session.sessionId;
  const leaks = (data) => JSON.stringify(data || {}).match(/"(state|answer|solution|word|targets?)"/);
  const read = await f.req(`/games/session/${sid}`, undefined, 2);
  assert.ok(read.status >= 400, `other student read refused (got ${read.status})`);
  assert.equal(leaks(read.data), null, 'no session content in the refusal');
  for (const [route, body] of [
    [`/games/session/${sid}/submit`, { guess: 'x' }],
    [`/games/session/${sid}/stage`, { stage: 1, answer: 'x' }],
    [`/games/session/${sid}/action`, { action: 'hint' }],
    [`/games/session/${sid}/exit`, {}],
  ]) {
    const r = await f.req(route, body, 2);
    assert.ok(r.status >= 400, `other student refused on ${route} (got ${r.status})`);
  }
  const mine = await f.req(`/games/session/${sid}`, undefined, 1);
  assert.equal(mine.status, 200, 'owner can still read the session after refused attempts');
});

test('history is private: a completed result of student 1 is visible to student 1 and never to student 2', async (t) => {
  const f = await fixture(t);
  // A real completed result row (the table the history route reads), owned by student 1.
  f.db.prepare("INSERT INTO game_results (session_id,user_id,game_id,difficulty,outcome,score,accuracy,duration_ms,detail,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run('owner-result-1', 1, 'word', 'easy', 'win', 10, 1, 1000, '', 1);
  const own = await f.req('/games/history', undefined, 1);
  assert.equal(own.status, 200);
  assert.ok(own.data.history.some((h) => h.session_id === 'owner-result-1'), 'owner sees own result');
  const other = await f.req('/games/history', undefined, 2);
  assert.equal(other.status, 200);
  assert.ok(!other.data.history.some((h) => h.session_id === 'owner-result-1'), 'student 2 does not see student 1 result');
});
