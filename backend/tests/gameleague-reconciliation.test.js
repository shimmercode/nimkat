// NGL reward and wallet reconciliation (Stage 6.1; Stage 6.2 policy: cash rewards disabled, walletToman stays 0). Same in-memory fixture pattern as tests/gameleague.test.js.
// Checks double-entry conservation of the real ledger, exactly-once wallet/coin credit under concurrent claims,
// and conservation when reward claims interleave with payment-side journals.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const express=require('express');
const {settingsStore}=require('../src/modules/settings/store');
const {paymentModule}=require('../src/modules/payments');
const {clubModule}=require('../src/modules/club');
const {gameLeagueModule}=require('../src/modules/gameleague');

async function fixture(t){
 const db=new Database(':memory:');let time=Date.UTC(2026,9,20,12);
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT,mobile TEXT,created_at TEXT);
 INSERT INTO users VALUES(1,'شاگرد یک','student','09120000001','2026-10-20 11:00:00'),(2,'شاگرد دو','student','09120000002','2026-10-20 11:00:00'),(3,'مدیر','admin','09120000000','2026-10-20 11:00:00');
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
 const base=`http://127.0.0.1:${server.address().port}/api`;
 const req=async(path,body,uid=1,method=body?'POST':'GET')=>{const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json','test-user':String(uid)},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json().catch(()=>null)};};
 const gupdate=fn=>{const c=games.configuration();fn(c);return games.validateAndSave(c.version,c,3);};
 // Two closed seasons: user1 ranks first in the older one, user2 ranks first in the newer one, so rank-1 prize is claimable.
 db.prepare('INSERT INTO game_seasons(key,name,first_at,closed_at) VALUES(?,?,?,?)').run('1405-05','شهریور',time-40*86400000,time-10*86400000);
 db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('c-1',1,'1405-05',900,0,0,time-30*86400000);
 db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('c-2',2,'1405-05',400,0,0,time-30*86400000);
 // Stage 6.2: a non-zero walletToman can no longer be saved through validateAndSave. To prove the SERVER suppresses a
 // cash prize even if one is present in stored configuration (legacy or tampered row), write it directly.
 {const cfg=games.configuration();cfg.season.rewards[0].walletToman=50;db.prepare('UPDATE game_config SET body=? WHERE id=1').run(JSON.stringify(cfg));}
 db.prepare('INSERT INTO game_seasons(key,name,first_at,closed_at) VALUES(?,?,?,?)').run('1405-06','مرداد',time-70*86400000,time-40*86400000);
 db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('c-3',1,'1405-06',800,0,0,time-60*86400000);
 db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)').run('c-4',2,'1405-06',300,0,0,time-60*86400000);
 return {db,club,finance,games,req,now:()=>time};
}

// Double-entry conservation: every journal balances and the whole ledger sums to zero.
function assertBalanced(db){
 const unbalanced=db.prepare('SELECT journal_id,SUM(amount_rial) s FROM ledger_entries GROUP BY journal_id HAVING s<>0').all();
 assert.deepEqual(unbalanced,[],'every journal balances to zero');
 assert.equal(db.prepare('SELECT COALESCE(SUM(amount_rial),0) s FROM ledger_entries').get().s,0,'whole ledger sums to zero');
}

test('reconciliation: a stored cash prize is suppressed (no wallet journal, wallet_rial 0), coins credited once, ledger conserved',async t=>{
 const f=await fixture(t);
 const claim=await f.req('/games/season/reward/claim',{idempotencyKey:'recon-key-000000000001'});
 assert.equal(claim.status,200);
 assert.equal(claim.data.claim.wallet_rial,0,'no cash credited');
 assert.equal(claim.data.claim.coins,300,'coins still awarded');
 // a second claim with a different key returns the same row and must not post a second journal
 const again=await f.req('/games/season/reward/claim',{idempotencyKey:'recon-key-000000000002'});
 assert.equal(again.data.claim.id,claim.data.claim.id);
 const journals=f.db.prepare("SELECT COUNT(*) n FROM ledger_journals WHERE reference=?").get('game:season:1405-06:1').n;
 assert.equal(journals,0,'no wallet journal for a cash prize');
 const wallet=f.db.prepare("SELECT COALESCE(SUM(amount_rial),0) s FROM ledger_entries WHERE account='user:1'").get().s;
 assert.equal(wallet,0,'user wallet untouched');
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM ledger_entries WHERE account='platform:game-expense'").get().n,0,'no platform expense');
 assertBalanced(f.db);
});

test('cash policy: the admin API refuses any non-zero walletToman, and the refusal persists nothing',async t=>{
 const f=await fixture(t);
 {const c0=f.games.configuration();c0.season.rewards[0].walletToman=0;f.db.prepare('UPDATE game_config SET body=? WHERE id=1').run(JSON.stringify(c0));}
 const cfg=f.games.configuration();
 cfg.season.rewards[0].walletToman=1;
 const r=await f.req('/admin/games/config',{version:cfg.version,config:cfg},3,'PUT');
 assert.equal(r.status,400);
 assert.match(r.data.error,/جایزهٔ نقدی/);
 assert.equal(f.games.configuration().season.rewards[0].walletToman,0);
});

test('concurrency: identical concurrent claims credit the coins once and return the same claim',async t=>{
 const f=await fixture(t);
 const before=f.club.account(1).coins;
 const key='recon-key-000000000003';
 const results=await Promise.all([1,2,3,4,5].map(()=>f.req('/games/season/reward/claim',{idempotencyKey:key})));
 assert.ok(results.every(r=>r.status===200),'all concurrent claims succeed idempotently');
 assert.equal(new Set(results.map(r=>r.data.claim.id)).size,1,'one claim row');
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM game_claims WHERE user_id=1 AND kind='season'").get().n,1);
 assert.equal(f.club.account(1).coins-before,300,'coins credited exactly once (rank-1 prize)');
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM ledger_journals WHERE reference='game:season:1405-06:1'").get().n,0,'no cash journal');
 assertBalanced(f.db);
});

test('concurrency: concurrent claims with DIFFERENT keys for one player still produce one prize',async t=>{
 const f=await fixture(t);
 const results=await Promise.all(['recon-key-0000000000a1','recon-key-0000000000a2','recon-key-0000000000a3'].map(k=>f.req('/games/season/reward/claim',{idempotencyKey:k})));
 assert.ok(results.every(r=>r.status===200));
 assert.equal(new Set(results.map(r=>r.data.claim.id)).size,1);
 assert.equal(f.db.prepare("SELECT COUNT(*) n FROM game_claims WHERE user_id=1 AND kind='season'").get().n,1,'one prize row per player per season');
});

test('concurrency: reward claims interleaved with payment-side journals keep the ledger conserved',async t=>{
 const f=await fixture(t);
 const tasks=[];
 for(let i=0;i<6;i++){
  tasks.push(f.req('/games/season/reward/claim',{idempotencyKey:`recon-key-0000000000b${i}`},i%2?2:1));
  tasks.push(Promise.resolve().then(()=>f.finance.journal(`recon:payment:${i}`,'booking',[
    {account:'user:9',amount:-10000},{account:'platform:escrow',amount:10000}])));
 }
 const settled=await Promise.allSettled(tasks);
 const rejected=settled.filter(s=>s.status==='rejected');
 assert.equal(rejected.length,0,'no task threw');
 const paymentJournals=f.db.prepare("SELECT COUNT(*) n FROM ledger_journals WHERE reference LIKE 'recon:payment:%'").get().n;
 assert.equal(paymentJournals,6,'every payment journal was posted once');
 assertBalanced(f.db);
 // Player 2 won the newer closed season's rank-1 prize only if ranked first there; the ledger must reflect exactly the claims made.
 const claims=f.db.prepare("SELECT user_id,COUNT(*) n FROM game_claims WHERE kind='season' GROUP BY user_id").all();
 for(const c of claims) assert.equal(c.n,1,`user ${c.user_id} has one prize row`);
});
