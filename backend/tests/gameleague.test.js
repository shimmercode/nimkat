// NGL — Game League backend tests: server-side validation, anti-cheat, idempotent
// awards, seasons/leaderboard, challenges, duels, admin config and tamper resistance.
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

test('NGL catalog exposes10 real games; roles are enforced; views never leak server truth',async t=>{
 const f=await fixture(t);
 const d=await f.req('/games');
 assert.equal(d.status,200);
 assert.equal(d.data.games.length,10);
 assert.deepEqual(d.data.games.map(g=>g.id).sort(),['adventure','duel','logic','math','maze','memory','pattern','puzzle','reaction','word']);
 assert.equal(d.data.my.coins,0);
 assert.ok(d.data.season.tiers.length===6,'six league tiers by default');
 assert.ok(d.data.challenges.length>=6);
 // teacher/admin cannot play
 assert.equal((await f.req('/games/memory/start',{difficulty:'easy'},4)).status,403);
 assert.equal((await f.req('/games/memory/start',{difficulty:'easy'},3)).status,403);
 // unknown game / difficulty
 assert.equal((await f.req('/games/pacman/start',{difficulty:'easy'})).status,404);
 assert.equal((await f.req('/games/memory/start',{difficulty:'impossible'})).status,404);
 // duel is not a session game
 assert.equal((await f.req('/games/duel/start',{difficulty:'normal'})).status,404);
 // word view must not contain the secret
 const w=await f.req('/games/word/start',{difficulty:'easy'});
 assert.equal(w.status,200);
 const word=f.stateOf(w.data.session.sessionId).word;
 const view=JSON.stringify(w.data.session.view);
 assert.ok(!view.includes(word),'secret word must not be in client view');
 assert.equal(w.data.session.view.deck,undefined);
 // memory deck not leaked (close the still-active word session first)
 f.db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE status='active'").run(f.now());
 const m=await f.req('/games/memory/start',{difficulty:'easy'});
 assert.equal(m.data.session.view.deck,undefined);
 assert.equal(m.data.session.view.cardCount,8);
});

test('NGL win cycle: server replay decides the result; reward lands in club ledger exactly once',async t=>{
 const f=await fixture(t);
 const m=await f.req('/games/memory/start',{difficulty:'easy'});
 const sid=m.data.session.sessionId;
 const st=f.stateOf(sid);
 // craft perfect moves from server truth (test acts as an omniscient client)
 const pairs=st.pairs,bySym={};
 st.deck.forEach((sym,i)=>{(bySym[sym]=bySym[sym]||[]).push(i);});
 const moves=Object.values(bySym).map(([a,b])=>[a,b]);
 f.advance(7000);
 const r=await f.req(`/games/session/${sid}/submit`,{moves});
 assert.equal(r.status,200);
 assert.equal(r.data.result.outcome,'won');
 assert.ok(r.data.result.score>0,'positive score for a win');
 assert.ok(r.data.result.reward.points>0&&r.data.result.reward.coins>0);
 // second submit → closed session
 assert.equal((await f.req(`/games/session/${sid}/submit`,{moves})).status,409);
 // exactly one award + one ledger entry
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM game_awards WHERE session_id=?').get(sid).n,1);
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM loyalty_ledger WHERE source=?").get(`game:${sid}`).n,1);
 // club balance reflects the reward
 const snap=await f.req('/club');
 assert.ok(snap.data.account.points>=r.data.result.reward.points);
 assert.ok(snap.data.account.coins>=r.data.result.reward.coins);
 // history shows the game
 const h=await f.req('/games/history');
 assert.equal(h.data.history[0].game_id,'memory');
 assert.equal(h.data.history[0].outcome,'won');
 // loyalty event recorded for missions/rules integration
 assert.ok(f.db.prepare("SELECT 1 FROM loyalty_events WHERE kind='game.won' AND source=?").get(`session:${sid}`));
 // repeated identical submit cannot double-pay (session closed →409 above); tamper is blocked by triggers
 assert.throws(()=>f.db.prepare('UPDATE game_awards SET points=9999').run(),/append-only/);
 assert.throws(()=>f.db.prepare('UPDATE game_results SET score=9999').run(),/append-only/);
 assert.throws(()=>f.db.prepare('DELETE FROM game_results').run(),/append-only/);
});

test('NGL anti-cheat: too-fast submit is rejected AND the fraud flag survives the rollback',async t=>{
 const f=await fixture(t);
 const m=await f.req('/games/memory/start',{difficulty:'easy'});
 const sid=m.data.session.sessionId;
 const st=f.stateOf(sid),bySym={};
 st.deck.forEach((sym,i)=>{(bySym[sym]=bySym[sym]||[]).push(i);});
 const moves=Object.values(bySym).map(([a,b])=>[a,b]);
 f.advance(500); // below minDurationMs=6000
 const r=await f.req(`/games/session/${sid}/submit`,{moves});
 assert.equal(r.status,422);
 // pre-transaction flag must persist (regression guard for tx-rollback bug)
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM game_fraud_flags WHERE kind='too-fast' AND session_id=?").get(sid).n,1);
 // session still active → after enough time the same answer is accepted
 f.advance(7000);
 const r2=await f.req(`/games/session/${sid}/submit`,{moves});
 assert.equal(r2.status,200);
 assert.equal(r2.data.result.outcome,'won');
});

test('NGL-04 exit: leaving a session lets the student start the next game',async t=>{
 const f=await fixture(t);
 // explicit exit closes the active session (no result/award) → same game can restart
 const a=await f.req('/games/memory/start',{difficulty:'easy'});
 assert.equal(a.status,200);
 const sid=a.data.session.sessionId;
 assert.equal((await f.req(`/games/session/${sid}/exit`,{})).status,200);
 assert.equal(f.db.prepare('SELECT status FROM game_sessions WHERE id=?').get(sid).status,'abandoned');
 assert.equal((await f.req('/games/memory/start',{difficulty:'easy'})).status,200);
 // same-game restart while active stays blocked (anti-farm)
 assert.equal((await f.req('/games/memory/start',{difficulty:'easy'})).status,409);
 // starting a DIFFERENT game abandons the unfinished previous one automatically
 const active=db => db;
 const cur=f.db.prepare("SELECT id FROM game_sessions WHERE status='active'").get();
 const sid2=cur.id;
 const c=await f.req('/games/math/start',{difficulty:'easy'});
 assert.equal(c.status,200);
 assert.equal(f.db.prepare('SELECT status FROM game_sessions WHERE id=?').get(sid2).status,'abandoned');
 // abandoned sessions never pay out
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM game_results WHERE session_id=?').get(sid2).n,0);
 // exit on a closed session is idempotent
 assert.equal((await f.req(`/games/session/${sid2}/exit`,{})).status,200);
});

test('NGL anti-cheat: expiry, invalid answers and rate limits',async t=>{
 const f=await fixture(t);
 // expiry
 const m=await f.req('/games/memory/start',{difficulty:'easy'});
 const sid=m.data.session.sessionId;
 f.advance(61000);
 assert.equal((await f.req(`/games/session/${sid}/submit`,{moves:[[0,1]]})).status,409);
 assert.equal(f.db.prepare('SELECT status FROM game_sessions WHERE id=?').get(sid).status,'expired');
 // invalid move shape →400, session stays active
 const m2=await f.req('/games/memory/start',{difficulty:'easy'});
 f.advance(7000);
 const bad=await f.req(`/games/session/${m2.data.session.sessionId}/submit`,{moves:'nope'});
 assert.equal(bad.status,400);
 // one active session at a time
 assert.equal((await f.req('/games/memory/start',{difficulty:'easy'})).status,409);
 // rate limit via config
 f.gupdate(c=>{c.fraud.maxStartsPerHour=2;});
 f.advance(62000); f.db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE status='active'").run(f.now());
 await f.req('/games/math/start',{difficulty:'easy'});
 f.advance(11000); f.db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE status='active'").run(f.now());
 await f.req('/games/math/start',{difficulty:'easy'});
 f.advance(11000); f.db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE status='active'").run(f.now());
 const third=await f.req('/games/math/start',{difficulty:'easy'});
 assert.equal(third.status,429,'per-game hourly start cap enforced');
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM game_fraud_flags WHERE kind='rate-limit'").get().n,1);
});

test('NGL validators replay real mechanics for math/puzzle/word/logic/maze/reaction/pattern',async t=>{
 const f=await fixture(t);
 // math — read problems from server state, answer correctly
 let x=await f.req('/games/math/start',{difficulty:'easy'});
 let sid=x.data.session.sessionId,st=f.stateOf(sid);
 let answers=st.problems.map(p=>p.ans);
 f.advance(9000);
 let r=await f.req(`/games/session/${sid}/submit`,{answers});
 assert.equal(r.data.result.outcome,'won');
 // math — wrong answers lose
 x=await f.req('/games/math/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(9000);
 r=await f.req(`/games/session/${sid}/submit`,{answers:st.problems.map(()=>-9999)});
 assert.equal(r.data.result.outcome,'lost');
 assert.equal(r.data.result.score,0);
 assert.equal(r.data.result.reward,null);
 // puzzle — illegal move (off-board) rejected; legal replay to goal wins
 x=await f.req('/games/puzzle/start',{difficulty:'easy'});sid=x.data.session.sessionId;
 f.advance(9000);
 r=await f.req(`/games/session/${sid}/submit`,{moves:Array(30).fill(0)});
 assert.ok(r.status===400,'off-board moves rejected');
 // solve by reversing the scramble: compute from state (test-side solver)
 st=f.stateOf(sid);
 const n=st.n,goal=[...Array(n*n-1).keys()].map(i=>i+1).concat(0);
 // BFS over states to find solution (small n)
 const key=a=>a.join(',');
 const q=[[st.initial,[]]],seen=new Set([key(st.initial)]);let sol=null;
 while(q.length&&seen.size<300000){const [cur,path]=q.shift();
  if(cur.every((v,i)=>v===goal[i])){sol=path;break;}
  const z=cur.indexOf(0),r0=Math.floor(z/n),c0=z%n;
  for(const [dr,dc,d] of [[-1,0,0],[0,1,1],[1,0,2],[0,-1,3]]){
   const nr=r0+dr,nc=c0+dc;if(nr<0||nr>=n||nc<0||nc>=n)continue;
   const t2=[...cur];t2[z]=t2[nr*n+nc];t2[nr*n+nc]=0;
   if(!seen.has(key(t2))){seen.add(key(t2));q.push([t2,[...path,d]]);}
  }}
 // اگر scramble به‌طور تصادفی به هدف برگشته باشد، مسیر خالی هم پیروزی است
 assert.ok(sol,'solver found a path');
 f.advance(9000);
 r=await f.req(`/games/session/${sid}/submit`,{moves:sol});
 assert.equal(r.data.result.outcome,'won');
 // word — correct guesses win, wrong-only lose
 x=await f.req('/games/word/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(6000);
 r=await f.req(`/games/session/${sid}/submit`,{guesses:[...new Set([...st.word])]});
 assert.equal(r.data.result.outcome,'won');
 x=await f.req('/games/word/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(6000);
 const wrongLetters=[...'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی'].filter(ch=>!st.word.includes(ch)).slice(0,8);
 assert.ok(wrongLetters.length>0,'alphabet has enough wrong letters');
 r=await f.req(`/games/session/${sid}/submit`,{guesses:wrongLetters});
 assert.equal(r.data.result.outcome,'lost');
 // logic — secret try wins immediately
 x=await f.req('/games/logic/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(9000);
 r=await f.req(`/games/session/${sid}/submit`,{tries:[st.secret]});
 assert.equal(r.data.result.outcome,'won');
 // maze — valid BFS path wins; wall-crossing path rejected
 x=await f.req('/games/maze/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 const D=[[-1,0,1],[0,1,2],[1,0,4],[0,-1,8]];
 const dist=Array.from({length:st.size},()=>Array(st.size).fill(-1));dist[0][0]=0;
 const prev={},bq=[[0,0]];
 while(bq.length){const [r1,c1]=bq.shift();for(const [dr,dc,b] of D){if(!(st.open[r1][c1]&b))continue;const nr=r1+dr,nc=c1+dc;if(nr<0||nr>=st.size||nc<0||nc>=st.size||dist[nr][nc]>=0)continue;dist[nr][nc]=dist[r1][c1]+1;prev[nr+','+nc]=r1+','+c1;bq.push([nr,nc]);}}
 let path=[],cur=st.end.join(',');
 while(cur!=='0,0'){path.unshift(cur.split(',').map(Number));cur=prev[cur];}
 path.unshift([0,0]);
 assert.equal(path[0][0],0);
 f.advance(7000);
 r=await f.req(`/games/session/${sid}/submit`,{path});
 assert.equal(r.data.result.outcome,'won');
 assert.ok(r.data.result.accuracy<=1);
 // reaction — plausible fast reactions win, impossible rejected
 x=await f.req('/games/reaction/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(6000);
 r=await f.req(`/games/session/${sid}/submit`,{reactions:Array.from({length:st.rounds},()=>({rtMs:st.targetMs-50}))});
 assert.equal(r.data.result.outcome,'won');
 x=await f.req('/games/reaction/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(6000);
 r=await f.req(`/games/session/${sid}/submit`,{reactions:Array.from({length:st.rounds},()=>({rtMs:3}))});
 assert.equal(r.status,400,'implausible reaction rejected');
 // pattern — answer keys are server-side (close the invalid-reaction session first)
 f.db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE status='active'").run(f.now());
 x=await f.req('/games/pattern/start',{difficulty:'easy'});sid=x.data.session.sessionId;st=f.stateOf(sid);
 f.advance(9000);
 r=await f.req(`/games/session/${sid}/submit`,{answers:st.questions.map(q=>q.answer)});
 assert.equal(r.data.result.outcome,'won');
});

test('NGL adventure: staged flow, lives, partial loss and completion award',async t=>{
 const f=await fixture(t);
 const a=await f.req('/games/adventure/start',{difficulty:'easy'});
 const sid=a.data.session.sessionId;
 assert.equal(a.data.session.mode,'stages');
 assert.equal(a.data.session.view.stages.length,4);
 const answerStage=i=>{
  const st=f.stateOf(sid),s=st.stages[i];
  if(s.type==='math')return {answers:s.problems.map(p=>p.ans)};
  if(s.type==='pattern')return {answers:s.questions.map(q=>q.answer)};
  if(s.type==='word')return {guesses:[...new Set([...s.word])]};
  return {tries:[s.secret]};
 };
 // stage0 correct
 f.advance(31000);
 let r=await f.req(`/games/session/${sid}/stage`,{index:0,answer:answerStage(0)});
 assert.equal(r.data.result.stageResult,'correct');
 assert.equal(r.data.result.stage,1);
 // out-of-order rejected
 assert.equal((await f.req(`/games/session/${sid}/stage`,{index:3,answer:answerStage(0)})).status,409);
 // wrong answer on stage1 (pattern: full-length wrong picks) → lives2
 const stMid=f.stateOf(sid);
 const wrongAns=stMid.stages[1].type==='pattern'?{answers:stMid.stages[1].questions.map(()=>-1)}:{answers:[-1]};
 r=await f.req(`/games/session/${sid}/stage`,{index:1,answer:wrongAns});
 assert.equal(r.data.result.stageResult,'wrong');
 assert.equal(r.data.result.lives,2);
 // finish remaining stages correctly
 for(let i=1;i<4;i++){f.advance(1000);r=await f.req(`/games/session/${sid}/stage`,{index:i,answer:answerStage(i)});}
 assert.equal(r.data.result.outcome,'won');
 assert.ok(r.data.result.score>0);
 assert.ok(f.db.prepare('SELECT 1 FROM game_awards WHERE session_id=?').get(sid));
 // lives exhausted → loss with no award
 const b=await f.req('/games/adventure/start',{difficulty:'easy'});
 const sid2=b.data.session.sessionId;
 const st2=f.stateOf(sid2);
 const wrongOf=i=>{const s=st2.stages[i];
  if(s.type==='math')return {answers:s.problems.map(()=>-1)};
  if(s.type==='pattern')return {answers:s.questions.map(()=>-1)};
  if(s.type==='word')return {guesses:[...'ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی'].filter(ch=>!s.word.includes(ch)).slice(0,8)};
  return {tries:[(s.secret[0]+1)%s.colors,s.secret[1],s.secret[2],s.secret[3]]};};
 f.advance(31000);
 await f.req(`/games/session/${sid2}/stage`,{index:0,answer:wrongOf(0)});
 f.advance(1000);await f.req(`/games/session/${sid2}/stage`,{index:0,answer:wrongOf(0)});
 f.advance(1000);r=await f.req(`/games/session/${sid2}/stage`,{index:0,answer:wrongOf(0)});
 assert.equal(r.data.result.outcome,'lost');
 assert.equal(r.data.result.reward,null);
});

test('NGL challenges: live progress, idempotent claim, no double reward',async t=>{
 const f=await fixture(t);
 const loseMath=async()=>{
  const x=await f.req('/games/math/start',{difficulty:'easy'});
  const sid=x.data.session.sessionId;
  f.advance(9000);
  return f.req(`/games/session/${sid}/submit`,{answers:f.stateOf(sid).problems.map(()=>-1)});
 };
 for(let i=0;i<3;i++)assert.equal((await loseMath()).data.result.outcome,'lost');
 let c=await f.req('/games/challenges');
 const plays3=c.data.challenges.find(x=>x.id==='d-plays3');
 assert.equal(plays3.progress,3);
 assert.equal(plays3.done,true);
 assert.equal(plays3.claimed,false);
 const claim=await f.req('/games/challenges/d-plays3/claim',{idempotencyKey:'challenge-key-00000001'});
 assert.equal(claim.status,200);
 assert.equal(claim.data.claim.coins,5);
 // double claim →409
 assert.equal((await f.req('/games/challenges/d-plays3/claim',{idempotencyKey:'challenge-key-00000002'})).status,409);
 let c2=await f.req('/games/challenges');
 assert.equal(c2.data.challenges.find(x=>x.id==='d-plays3').claimed,true);
 // wins challenge needs a win
 const x=await f.req('/games/math/start',{difficulty:'easy'});
 const sid=x.data.session.sessionId;
 f.advance(9000);
 await f.req(`/games/session/${sid}/submit`,{answers:f.stateOf(sid).problems.map(p=>p.ans)});
 c2=await f.req('/games/challenges');
 assert.equal(c2.data.challenges.find(x=>x.id==='d-wins1').progress,1);
 // claiming an unfinished challenge →409
 assert.equal((await f.req('/games/challenges/w-plays10/claim',{idempotencyKey:'challenge-key-00000003'})).status,409);
});

test('NGL seasons: leaderboard from real awards, tiers, privacy, closed-season reward claim + wallet prize',async t=>{
 const f=await fixture(t);
 // one win for user1
 const x=await f.req('/games/math/start',{difficulty:'easy'});
 const sid=x.data.session.sessionId;
 f.advance(9000);
 const win=await f.req(`/games/session/${sid}/submit`,{answers:f.stateOf(sid).problems.map(p=>p.ans)});
 const pts=win.data.result.reward.points;
 // season view: real score, rank1, bronze tier, alias-only privacy
 let s=await f.req('/games/season');
 assert.equal(s.data.rank,1);
 assert.equal(s.data.myScore,pts);
 assert.equal(s.data.tier.id,'novice');
 assert.equal(s.data.top[0].isMe,true);
 assert.ok(s.data.endsInMs>0&&s.data.endsInMs<=32*86400000);
 // craft a CLOSED previous season where user1 ranks first
 const prev='1405-05';
 f.db.prepare('INSERT INTO game_seasons(key,name,first_at,closed_at) VALUES(?,?,?,?)').run(prev,'شهریور',f.now()-40*86400000,f.now()-10*86400000);
 f.db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('crafted-1',1,prev,900,0,0,f.now()-30*86400000);
 f.db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('crafted-2',2,prev,400,0,0,f.now()-30*86400000);
 // closeSeasons requires ≥2 keys with awards — current key already has one ✓
 // claim rank1 prize (coins300, wallet0 by default)
 const claim=await f.req('/games/season/reward/claim',{idempotencyKey:'season-key-0000000001'});
 assert.equal(claim.status,200);
 assert.equal(claim.data.claim.coins,300);
 assert.equal(claim.data.claim.rank,1);
 // idempotent: same ref returns the same claim row, no double coins
 const claim2=await f.req('/games/season/reward/claim',{idempotencyKey:'season-key-0000000002'});
 assert.equal(claim2.data.claim.id,claim.data.claim.id);
 const coinsAfter=f.club.account(1).coins;
 // Stage 6.2 cash policy: enabling walletToman through the admin validator is refused (no wallet credit possible).
 assert.throws(()=>f.gupdate(c=>{c.season.rewards[0].walletToman=50;}),/جایزهٔ نقدی/);
 // Even if a non-zero value is planted in stored configuration, the server suppresses the cash prize.
 {const cfg=f.games.configuration();cfg.season.rewards[0].walletToman=50;f.db.prepare('UPDATE game_config SET body=? WHERE id=1').run(JSON.stringify(cfg));}
 f.db.prepare('INSERT INTO game_seasons(key,name,first_at,closed_at) VALUES(?,?,?,?)').run('1405-06','مرداد',f.now()-70*86400000,f.now()-40*86400000);
 f.db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('crafted-3',1,'1405-06',800,0,0,f.now()-60*86400000);
 f.db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('crafted-4',2,'1405-06',300,0,0,f.now()-60*86400000);
 const wclaim=await f.req('/games/season/reward/claim',{idempotencyKey:'season-key-0000000003'});
 assert.equal(wclaim.status,200);
 assert.equal(wclaim.data.claim.wallet_rial,0,'cash prize suppressed');
 const wallet=await f.req('/wallet');
 assert.equal(wallet.data.balance,0,'wallet untouched');
 // second player claims their OWN rank prize (rank2), not rank1's
 const u2=await f.req('/games/season/reward/claim',{idempotencyKey:'season-key-0000000004'},2);
 assert.equal(u2.status,200);
 assert.equal(u2.data.claim.coins,200,'rank2 prize');
 // a player with no closed-season rank gets409
 const u5=await f.req('/games/season/reward/claim',{idempotencyKey:'season-key-0000000005'},5);
 assert.equal(u5.status,409);
});

test('NGL duels: queue match, ordered timed answers, server-decided winner and split awards',async t=>{
 const f=await fixture(t);
 const q1=await f.req('/games/duels/queue',{},1);
 assert.equal(q1.data.waiting,true);
 const q2=await f.req('/games/duels/queue',{},5);
 const did=q2.data.duelId;
 assert.ok(did&&!q2.data.waiting);
 const qs=f.db.prepare('SELECT questions FROM game_duels WHERE id=?').get(did).questions;
 const parsed=JSON.parse(qs);
 assert.equal(parsed.length,5);
 assert.ok(parsed.every(q=>q.q&&q.o.length===4&&Number.isInteger(q.a)),'questions carry server answers');
 // progress hides opponent answers and question keys
 let p=await f.req(`/games/duels/${did}`,null,1);
 assert.equal(p.data.questions.length,5);
 assert.ok(!('a' in p.data.questions[0]),'no answer keys to the client');
 assert.equal(p.data.opponent.answered,0);
 // answer with required pacing; user1 correct on all, user5 wrong on all
 for(let i=0;i<5;i++){
  f.advance(1600);
  assert.equal((await f.req(`/games/duels/${did}/answer`,{questionIndex:i,answer:parsed[i].a},1)).data.correct,true);
  f.advance(100);
  assert.equal((await f.req(`/games/duels/${did}/answer`,{questionIndex:i,answer:(parsed[i].a+1)%4},5)).data.correct,false);
 }
 p=await f.req(`/games/duels/${did}`,null,1);
 assert.equal(p.data.state,'finished');
 assert.equal(p.data.winnerId,1);
 assert.ok(p.data.mine.score>p.data.opponent.score);
 // awards exist for both, winner gets full, loser30%
 const w=f.db.prepare('SELECT points,coins FROM game_awards WHERE session_id=?').get(`duel:${did}:1`);
 const l=f.db.prepare('SELECT points,coins FROM game_awards WHERE session_id=?').get(`duel:${did}:5`);
 assert.ok(w.points>l.points&&l.points>0);
 assert.ok(w.coins>0&&l.coins===0);
 // out-of-order answer rejected
 const q3=await f.req('/games/duels/queue',{},1); // already finished → may queue again
 if(q3.data.duelId){
  const did2=q3.data.duelId;f.advance(1600);
  assert.equal((await f.req(`/games/duels/${did2}/answer`,{questionIndex:2,answer:0},1)).status,409);
 }
 // NGL-07: duel shows up in the student's history like every other game
 const hW=f.db.prepare('SELECT outcome,score,accuracy FROM game_results WHERE session_id=?').get(`duel:${did}:1`);
 const hL=f.db.prepare('SELECT outcome FROM game_results WHERE session_id=?').get(`duel:${did}:5`);
 assert.equal(hW.outcome,'won');
 assert.equal(hL.outcome,'lost');
 assert.equal(hW.score,p.data.mine.score);
 const histW=await f.req('/games/history',null,1);
 assert.equal(histW.data.history[0].game_id,'duel');
 assert.equal(histW.data.history[0].gameName,'دوئل دانشی');
 // NGL-07: daily cap applies to duel awards too (fresh duel with cap=0 → no payout,
 // but the history rows must still exist)
 f.gupdate(c=>{c.dailyPointsCap=0;});
 const qa=await f.req('/games/duels/queue',{},1);
 const qb=await f.req('/games/duels/queue',{},5);
 if(qa.data.duelId&&qb.data.duelId&&qa.data.duelId===qb.data.duelId){
  const did3=qa.data.duelId;
  const qs3=JSON.parse(f.db.prepare('SELECT questions FROM game_duels WHERE id=?').get(did3).questions);
  for(let i=0;i<qs3.length;i++){
   f.advance(1600);
   await f.req(`/games/duels/${did3}/answer`,{questionIndex:i,answer:qs3[i].a},1);
   f.advance(100);
   await f.req(`/games/duels/${did3}/answer`,{questionIndex:i,answer:qs3[i].a},5);
  }
  assert.equal(f.db.prepare('SELECT state FROM game_duels WHERE id=?').get(did3).state,'finished');
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM game_awards WHERE session_id LIKE ?').get(`duel:${did3}:%`).n,0,'capped duel pays nothing');
  assert.equal(f.db.prepare('SELECT COUNT(*) n FROM game_results WHERE session_id LIKE ?').get(`duel:${did3}:%`).n,2,'history rows exist even when capped');
 }
});

test('NGL admin: config lock, toggles, stats, suspects and audit',async t=>{
 const f=await fixture(t);
 // teacher cannot read admin API
 assert.equal((await f.req('/admin/games',null,4)).status,403);
 let a=await f.req('/admin/games',null,3);
 assert.equal(a.status,200);
 assert.ok(a.data.config.version>=1);
 assert.ok(a.data.stats.sessionsTotal>=0);
 // wrong version →409
 const c=a.data.config;
 assert.equal((await f.req('/admin/games/config',{version:999,config:c},3,'PUT')).status,409);
 // disable memory → start rejected
 const upd=await f.req('/admin/games/config',{version:c.version,config:{...c,games:{...c.games,memory:{...c.games.memory,enabled:false}}}},3,'PUT');
 assert.equal(upd.status,200);
 assert.equal((await f.req('/games/memory/start',{difficulty:'easy'})).status,403);
 // invalid config rejected
 const bad={...upd.data.config,season:{...upd.data.config.season,tiers:[{id:'a',name:'A',minScore:100},{id:'b',name:'B',minScore:50}]}};
 assert.equal((await f.req('/admin/games/config',{version:upd.data.config.version,config:bad},3,'PUT')).status,400);
 // generate a fraud flag and review suspects
 const x=await f.req('/games/math/start',{difficulty:'easy'});
 const sid=x.data.session.sessionId;
 f.advance(100);
 assert.equal((await f.req(`/games/session/${sid}/submit`,{answers:[1,2,3]})).status,422);
 const sus=await f.req('/admin/games/suspects',null,3);
 assert.ok(sus.data.flags.some(fl=>fl.kind==='too-fast'&&fl.mobile==='09120000001'));
 const aw=await f.req('/admin/games/awards',null,3);
 assert.ok(Array.isArray(aw.data.awards));
 const se=await f.req('/admin/games/seasons',null,3);
 assert.ok(Array.isArray(se.data.seasons));
 // config change is audited
 assert.ok(f.db.prepare("SELECT 1 FROM audit_events WHERE action='game.config'").get(),'config change audited');
});

test('NGL entry fee (default off) and daily points cap',async t=>{
 const f=await fixture(t);
 f.club.post(1,'seed:game-test','شارژ آزمایشی',100,0);
 // default: entry fee off → deterministic loss costs nothing
 let x=await f.req('/games/math/start',{difficulty:'easy'});
 let sid=x.data.session.sessionId;
 assert.equal(f.club.account(1).coins,100);
 f.advance(9000);
 await f.req(`/games/session/${sid}/submit`,{answers:f.stateOf(sid).problems.map(()=>-1)});
 assert.equal(f.club.account(1).coins,100,'no deduction when entry fee is off');
 // enable entry fee → deducted at start
 f.gupdate(c=>{c.entryFee.enabled=true;c.entryFee.coins=10;});
 x=await f.req('/games/memory/start',{difficulty:'easy'});
 sid=x.data.session.sessionId;
 assert.equal(f.club.account(1).coins,90,'entry fee deducted at start');
 assert.ok(f.db.prepare('SELECT 1 FROM loyalty_ledger WHERE source=?').get(`game-entry:${sid}`));
 // close that session without awarding (expire) so the day stays award-free
 f.advance(61000);
 f.db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE status='active'").run(f.now());
 // daily cap
 f.gupdate(c=>{c.entryFee.enabled=false;c.dailyPointsCap=10;});
 x=await f.req('/games/math/start',{difficulty:'easy'});
 sid=x.data.session.sessionId;
 f.advance(9000);
 const r=await f.req(`/games/session/${sid}/submit`,{answers:f.stateOf(sid).problems.map(p=>p.ans)});
 assert.equal(r.data.result.outcome,'won');
 assert.equal(r.data.result.reward.points,10,'points capped at daily limit');
 assert.ok(r.data.result.score>10,'uncapped score is larger than the cap');
});

test('NGL student profile alias feeds the leaderboard; other students see only aliases',async t=>{
 const f=await fixture(t);
 await f.req('/club/profile',{alias:'بازیکن شماره یک',city:'تهران',province:'تهران',country:'IR',goal:'یادگیری خوب و درست',leagueOptIn:true},1,'PUT');
 const x=await f.req('/games/math/start',{difficulty:'easy'});
 const sid=x.data.session.sessionId;
 f.advance(9000);
 const win=await f.req(`/games/session/${sid}/submit`,{answers:f.stateOf(sid).problems.map(p=>p.ans)});
 assert.equal(win.data.result.outcome,'won');
 const s=await f.req('/games/season',null,2); // viewed by another student
 assert.equal(s.data.top[0].alias,'بازیکن شماره یک');
 const raw=JSON.stringify(s.data);
 assert.ok(!raw.includes('09120000001'),'no phone numbers in leaderboard');
 assert.ok(!raw.includes('شاگرد یک'),'no real names in leaderboard');
});

test('NGL interactive actions: memory flips reveal progressively, word/logic give live feedback, recorded history decides the result',async(t)=>{
  const f=await fixture(t);
  const FA='ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی';

  /* ---- memory: flip endpoint cycle, no deck leak, server history decides ---- */
  const m=await f.req('/games/memory/start',{difficulty:'easy'});
  assert.equal(m.status,200);
  const msid=m.data.session.sessionId;
  const mst=f.stateOf(msid);
  const bySym={}; mst.deck.forEach((sym,i)=>{(bySym[sym]=bySym[sym]||[]).push(i);});
  assert.equal(Object.keys(bySym).length,mst.pairs);
  // first flip reveals exactly one face; deck itself never appears in any view
  let r=await f.req(`/games/session/${msid}/action`,{op:'flip',index:mst.deck.findIndex((_,i)=>i===0)});
  assert.equal(r.status,200);
  assert.equal(r.data.view.deck,undefined,'deck must never leak');
  assert.equal(r.data.flip.open.length,1);
  r=await f.req(`/games/session/${msid}/action`,{op:'close'});
  assert.equal(r.status,200);
  // mismatching pair: server records the attempt (hit:false) — no score inflation by hiding it
  const syms=Object.keys(bySym);
  const [a0,b0]=[bySym[syms[0]][0],bySym[syms[1]][0]];
  await f.req(`/games/session/${msid}/action`,{op:'flip',index:a0});
  r=await f.req(`/games/session/${msid}/action`,{op:'flip',index:b0});
  assert.equal(r.data.flip.hit,false,'mismatch recorded');
  assert.equal(r.data.flip.movesUsed,1);
  await f.req(`/games/session/${msid}/action`,{op:'close'});
  // solve everything through flips
  for(const sym of syms){
    for(const idx of bySym[sym]){
      if(r.data.flip?.matched?.includes(idx))continue;
      const fr=await f.req(`/games/session/${msid}/action`,{op:'flip',index:idx});
      if(fr.status===200&&fr.data.flip) r=fr;
    }
  }
  assert.equal(r.data.flip.allMatched,true,'all pairs matched via endpoint');
  // matched cards are visible (faces) but pair-ids/answers stay server-side
  const gv=await f.req(`/games/session/${msid}`);
  assert.equal(gv.data.view.deck,undefined);
  assert.equal(gv.data.view.matched.length,mst.deck.length);
  assert.ok(Object.keys(gv.data.view.faces).length===mst.deck.length);
  f.advance(9000);
  // submit with EMPTY moves → result must come from recorded flip history
  const ms=await f.req(`/games/session/${msid}/submit`,{moves:[]});
  assert.equal(ms.status,200);
  assert.equal(ms.data.result.outcome,'won','server replay of recorded moves wins');

  /* ---- word: per-guess feedback, then submit uses recorded guesses ---- */
  const w=await f.req('/games/word/start',{difficulty:'easy'});
  const wsid=w.data.session.sessionId;
  const wst=f.stateOf(wsid);
  const word=[...wst.word];
  const inWord=[...new Set(word)][0];
  const wrongCh=[...FA].find(ch=>!wst.word.includes(ch));
  r=await f.req(`/games/session/${wsid}/action`,{op:'guess',letter:inWord});
  assert.equal(r.status,200);
  assert.ok(r.data.guess.positions.length>0,'in-word letter reveals positions');
  assert.equal(r.data.guess.wrong,false);
  r=await f.req(`/games/session/${wsid}/action`,{op:'guess',letter:wrongCh});
  assert.equal(r.data.guess.wrong,true);
  assert.equal(r.data.guess.wrongCount,1);
  assert.equal(r.data.guess.solved,false);
  // duplicate guess rejected
  const dup=await f.req(`/games/session/${wsid}/action`,{op:'guess',letter:wrongCh});
  assert.equal(dup.status,409);
  // guess remaining letters until solved
  for(const ch of [...new Set(word)]){
    if(ch===inWord)continue;
    const gr=await f.req(`/games/session/${wsid}/action`,{op:'guess',letter:ch});
    if(gr.status!==200)fail('guess failed: '+JSON.stringify(gr.data));
    r=gr;
  }
  assert.equal(r.data.guess.solved,true,'word solved through feedback loop');
  f.advance(7000);
  const ws=await f.req(`/games/session/${wsid}/submit`,{});
  assert.equal(ws.status,200);
  assert.equal(ws.data.result.outcome,'won','submit without guesses uses recorded history');

  /* ---- logic: probe feedback, secret never exposed, submit uses tries ---- */
  const l=await f.req('/games/logic/start',{difficulty:'easy'});
  const lsid=l.data.session.sessionId;
  const lst=f.stateOf(lsid);
  const wrongCode=lst.secret.map((v,i)=>i===0?(v+1)%lst.colors:v);
  r=await f.req(`/games/session/${lsid}/action`,{op:'probe',code:wrongCode});
  assert.equal(r.status,200);
  assert.ok(r.data.probe.hits<lst.len||lst.len===1);
  const lv=await f.req(`/games/session/${lsid}`);
  assert.equal(lv.data.view.secret,undefined,'secret never in view');
  assert.equal(lv.data.view.tries.length,1);
  r=await f.req(`/games/session/${lsid}/action`,{op:'probe',code:lst.secret});
  assert.equal(r.data.probe.won,true);
  assert.equal(r.data.probe.hits,lst.len);
  f.advance(9000);
  const ls=await f.req(`/games/session/${lsid}/submit`,{});
  assert.equal(ls.status,200);
  assert.equal(ls.data.result.outcome,'won','submit without tries uses recorded probes');

  /* ---- action guards: unknown op + wrong game ---- */
  const bad=await f.req(`/games/session/${wsid}/action`,{op:'flip',index:0});
  assert.equal(bad.status,409,'closed session rejects actions');
});
