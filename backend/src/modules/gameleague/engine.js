// NGL — Game League engine: server-authoritative sessions, scoring, awards,
// seasons/leagues, challenges, duels and fraud controls. Reuses the existing club
// loyalty ledger (points/coins) and payments journal (real wallet) — no new currency.
const crypto=require('node:crypto');
const {GAMES,GENERATE,VALIDATE,ADVENTURE_VALIDATE,clientView,valAdventureStage,DUEL_BANK,shuffle,clamp,FA_ALPHABET}=require('./games');
const {period,dateKey,fail}=require('../club/engine');

const dayMs=86400000;
const TIERS=[
 {id:'novice',name:'تازه‌کار',minScore:0},
 {id:'explorer',name:'کاوشگر',minScore:300},
 {id:'challenger',name:'چالشگر',minScore:800},
 {id:'master',name:'استاد بازی',minScore:1500},
 {id:'champion',name:'قهرمان لیگ',minScore:2500},
 {id:'legend',name:'اسطورهٔ نیمکت',minScore:4000}
];
const defaultGames=()=>Object.fromEntries(Object.keys(GAMES).map(id=>[id,{enabled:true,basePoints:60,coins:5}]));
const defaultChallenges=()=>[
 {id:'d-plays3',kind:'daily',title:'سه بازی امروز',goal:'plays',target:3,points:30,coins:5,enabled:true},
 {id:'d-wins1',kind:'daily',title:'یک برد امروز',goal:'wins',target:1,points:40,coins:5,enabled:true},
 {id:'w-plays10',kind:'weekly',title:'ده بازی این هفته',goal:'plays',target:10,points:150,coins:20,enabled:true},
 {id:'w-wins5',kind:'weekly',title:'پنج برد این هفته',goal:'wins',target:5,points:200,coins:25,enabled:true},
 {id:'w-distinct3',kind:'weekly',title:'سه بازی متفاوت',goal:'distinct',target:3,points:120,coins:15,enabled:true},
 {id:'w-record',kind:'weekly',title:'شکستن رکورد هفتگی',goal:'record',target:1,points:100,coins:10,enabled:true}
];
const DEFAULT_CONFIG=()=>({
 enabled:true,games:defaultGames(),
 entryFee:{enabled:false,coins:10},
 dailyPointsCap:1000,
 fraud:{maxActiveSessions:1,maxStartsPerHour:30},
 season:{tiers:TIERS.map(t=>({...t})),rewards:[{rank:1,coins:300,walletToman:0},{rank:2,coins:200,walletToman:0},{rank:3,coins:100,walletToman:0}]},
 challenges:defaultChallenges()
});

const num=(v,min,max)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail('عدد تنظیمات خارج از محدوده است.');return v;};
const bool=v=>{if(typeof v!=='boolean')fail('مقدار فعال/غیرفعال نامعتبر است.');return v;};
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max)fail('متن تنظیمات معتبر نیست.');return v.trim();};
// Stage 6.2 owner decision: no cash rewards. Any non-zero walletToman is refused at configuration time.
function zeroWalletToman(v){if(v!==undefined&&v!==null&&Number(v)!==0)fail('جایزهٔ نقدی در این نسخه فعال نیست.');return 0;}
const REAL_MONEY_REWARDS_ENABLED=false;
function validateConfig(v){
 if(typeof v!=='object'||v===null)fail('پیکربندی نامعتبر است.');
 const out={enabled:bool(v.enabled),dailyPointsCap:num(v.dailyPointsCap,0,100000)};
 if(!v.games||typeof v.games!=='object')fail('فهرست بازی‌ها لازم است.');
 out.games={};
 for(const id of Object.keys(GAMES)){
  const g=v.games[id];
  if(!g||typeof g!=='object')fail(`تنظیمات بازی ${id} لازم است.`);
  out.games[id]={enabled:bool(g.enabled),basePoints:num(g.basePoints,0,100000),coins:num(g.coins,0,100000)};
 }
 const ef=v.entryFee||{};
 out.entryFee={enabled:bool(ef.enabled),coins:num(ef.coins??0,0,1000000)};
 if(out.entryFee.enabled&&out.entryFee.coins<1)fail('هزینهٔ ورود فعال حداقل یک سکه لازم دارد.');
 const fr=v.fraud||{};
 out.fraud={maxActiveSessions:num(fr.maxActiveSessions??1,1,5),maxStartsPerHour:num(fr.maxStartsPerHour??30,1,600)};
 const se=v.season||{};
 if(!Array.isArray(se.tiers)||se.tiers.length<2||se.tiers.length>10)fail('بین ۲ تا۱۰ سطح لیگ لازم است.');
 let prev=-1;
 out.season={tiers:se.tiers.map(t=>{const min=num(t.minScore,0,10000000);if(min<=prev)fail('آستانهٔ سطوح باید صعودی باشد.');prev=min;return {id:text(t.id,40),name:text(t.name,60),minScore:min};}),
  rewards:(se.rewards||[]).map(r=>({rank:num(r.rank,1,100),coins:num(r.coins,0,1000000),walletToman:zeroWalletToman(r.walletToman)}))};
 if(!Array.isArray(v.challenges)||v.challenges.length>50||new Set(v.challenges.map(c=>c.id)).size!==v.challenges.length)fail('فهرست چالش‌ها نامعتبر است.');
 out.challenges=v.challenges.map(c=>({id:text(c.id,40),kind:['daily','weekly'].includes(c.kind)?c.kind:fail('نوع چالش نامعتبر است.'),title:text(c.title,120),
  goal:['plays','wins','distinct','record'].includes(c.goal)?c.goal:fail('شرط چالش نامعتبر است.'),target:num(c.target,1,10000),
  points:num(c.points,0,100000),coins:num(c.coins,0,100000),enabled:bool(c.enabled)}));
 return out;
}

function gameLeagueModule(app,dependencies){
 const {db,auth,requireRole,settings,finance,events,club,now=Date.now}=dependencies;
 const safe=fn=>(req,res,next)=>{try{fn(req,res);}catch(err){next(err);}};
 const admin=[auth,requireRole('admin')];
 // Stage 6.2 owner decision: player routes are for authenticated STUDENTS only (parent, teacher, editor, admin earn no rewards).
 const student=[auth,requireRole('student')];
 const audit=(actor,action,id,data={})=>settings.audit(actor,action,String(id),data);

 db.exec(`CREATE TABLE IF NOT EXISTS game_config(id INTEGER PRIMARY KEY CHECK(id=1),version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS game_sessions(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,game_id TEXT NOT NULL,difficulty TEXT NOT NULL,mode TEXT NOT NULL,state TEXT NOT NULL,started_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'active',stage_index INTEGER NOT NULL DEFAULT 0,lives INTEGER,final_score INTEGER,accuracy REAL,closed_at INTEGER,suspect INTEGER NOT NULL DEFAULT 0);
 CREATE INDEX IF NOT EXISTS game_sessions_user ON game_sessions(user_id,started_at);
 CREATE TABLE IF NOT EXISTS game_results(id INTEGER PRIMARY KEY,session_id TEXT NOT NULL UNIQUE,user_id INTEGER NOT NULL,game_id TEXT NOT NULL,difficulty TEXT NOT NULL,outcome TEXT NOT NULL,score INTEGER NOT NULL,accuracy REAL NOT NULL,duration_ms INTEGER NOT NULL,detail TEXT NOT NULL DEFAULT '',created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS game_awards(id INTEGER PRIMARY KEY,session_id TEXT NOT NULL UNIQUE,user_id INTEGER NOT NULL,season_key TEXT NOT NULL,points INTEGER NOT NULL,coins INTEGER NOT NULL,wallet_rial INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS game_seasons(key TEXT PRIMARY KEY,name TEXT NOT NULL,first_at INTEGER NOT NULL,closed_at INTEGER);
 CREATE TABLE IF NOT EXISTS game_claims(id TEXT PRIMARY KEY,user_id INTEGER NOT NULL,kind TEXT NOT NULL,ref TEXT NOT NULL,points INTEGER NOT NULL,coins INTEGER NOT NULL,wallet_rial INTEGER NOT NULL DEFAULT 0,idempotency_key TEXT NOT NULL,created_at INTEGER NOT NULL,UNIQUE(user_id,ref),UNIQUE(user_id,idempotency_key));
 CREATE TABLE IF NOT EXISTS game_duels(id TEXT PRIMARY KEY,challenger_id INTEGER NOT NULL,opponent_id INTEGER NOT NULL,state TEXT NOT NULL,questions TEXT NOT NULL,started_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,winner_id INTEGER,scores TEXT,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS game_duel_answers(duel_id TEXT NOT NULL,user_id INTEGER NOT NULL,question_index INTEGER NOT NULL,answer_idx INTEGER NOT NULL,correct INTEGER NOT NULL,answered_at INTEGER NOT NULL,PRIMARY KEY(duel_id,user_id,question_index));
 CREATE TABLE IF NOT EXISTS game_duel_queue(user_id INTEGER PRIMARY KEY,created_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS game_fraud_flags(id INTEGER PRIMARY KEY,user_id INTEGER NOT NULL,session_id TEXT,kind TEXT NOT NULL,detail TEXT NOT NULL,created_at INTEGER NOT NULL);`);
 for(const t of ['game_results','game_awards','game_claims'])db.exec(`CREATE TRIGGER IF NOT EXISTS ${t}_no_update BEFORE UPDATE ON ${t} BEGIN SELECT RAISE(ABORT,'append-only game record'); END;
 CREATE TRIGGER IF NOT EXISTS ${t}_no_delete BEFORE DELETE ON ${t} BEGIN SELECT RAISE(ABORT,'append-only game record'); END;`);
 db.prepare('INSERT OR IGNORE INTO game_config VALUES(1,1,?)').run(JSON.stringify(DEFAULT_CONFIG()));

 const configuration=()=>{const r=db.prepare('SELECT * FROM game_config WHERE id=1').get();return {...DEFAULT_CONFIG(),version:r.version,...JSON.parse(r.body)};};
 const seasonKey=()=>period(now(),'monthly');
 const seasonName=ts=>{try{return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long',year:'numeric',timeZone:'Asia/Tehran'}).format(ts);}catch{return dateKey(ts);}};
 const dayStart=ts=>Date.parse(`${dateKey(ts)}T00:00:00+03:30`);
 const studentOnly=uid=>{const r=db.prepare('SELECT role FROM users WHERE id=?').get(uid)?.role;if(r!=='student')fail('فقط دانش‌آموزان می‌توانند بازی کنند.',403);};
 const flag=(uid,sid,kind,detail)=>db.prepare('INSERT INTO game_fraud_flags(user_id,session_id,kind,detail,created_at) VALUES(?,?,?,?,?)').run(uid,sid||null,kind,String(detail).slice(0,300),now());
 const emit=uid=>{if(events)setImmediate(()=>events.emit([uid],'games.changed',{}));};

 // ── seasons ────────────────────────────────────────────────────────────────
 function ensureSeason(ts){const key=period(ts,'monthly');db.prepare('INSERT OR IGNORE INTO game_seasons(key,name,first_at) VALUES(?,?,?)').run(key,seasonName(ts),ts);return key;}
 function closeSeasons(){
  const keys=db.prepare('SELECT DISTINCT season_key key FROM game_awards').all().map(r=>r.key).sort();
  if(keys.length<2)return;
  const latest=keys[keys.length-1];
  for(const k of keys)if(k!==latest)db.prepare('UPDATE game_seasons SET closed_at=COALESCE(closed_at,?) WHERE key=?').run(now(),k);
 }
 function standings(key){
  const rows=db.prepare('SELECT user_id,SUM(points) p,COUNT(*) n FROM game_awards WHERE season_key=? GROUP BY user_id').all(key);
  return rows.sort((a,b)=>b.p-a.p||a.user_id-b.user_id).map((r,i)=>{
   const prof=db.prepare('SELECT profile FROM loyalty_accounts WHERE user_id=?').get(r.user_id)?.profile;
   let alias='بازیکن نیمکت';try{alias=(JSON.parse(prof||'{}').alias)||alias;}catch{}
   return {uid:r.user_id,alias,points:r.p,plays:r.n,rank:i+1};
  });
 }
 function tierOf(cfg,score){let t=cfg.season.tiers[0];for(const x of cfg.season.tiers)if(score>=x.minScore)t=x;return t;}
 function msToMonthEnd(ts){
  const d0=dateKey(ts);
  for(let i=1;i<=32;i++)if(dateKey(ts+i*dayMs)!==d0)return i*dayMs;
  return dayMs;
 }
 function seasonInfo(uid){
  const cfg=configuration(),key=seasonKey(),all=standings(key);
  const me=all.find(r=>r.uid===uid)||null;
  const myScore=me?me.points:0;
  closeSeasons();
  return {key,name:seasonName(now()),endsInMs:msToMonthEnd(now()),enabled:cfg.enabled,
   tiers:cfg.season.tiers.map(t=>({...t})),tier:tierOf(cfg,myScore),myScore,rank:me?me.rank:null,total:all.length,
   rewards:cfg.season.rewards,
   top:all.slice(0,50).map(r=>({rank:r.rank,alias:r.alias,points:r.points,isMe:r.uid===uid,tier:tierOf(cfg,r.points)})),
   closed:db.prepare('SELECT key,name,closed_at FROM game_seasons WHERE closed_at IS NOT NULL ORDER BY key DESC LIMIT 6').all()};
 }

 // ── challenge progress (derived live from append-only game_results) ────────
 function periodWindow(kind,ts){
  const key=kind==='daily'?dateKey(ts):period(ts,'weekly');
  const start=Date.parse(`${key}T00:00:00+03:30`);
  return {key,start,end:start+(kind==='daily'?dayMs:7*dayMs)};
 }
 function challengeState(uid,cfg,c){
  const w=periodWindow(c.kind,now());
  const inWin=db.prepare("SELECT game_id,outcome,score FROM game_results WHERE user_id=? AND created_at>=? AND created_at<?").all(uid,w.start,w.end);
  let progress=0;
  if(c.goal==='plays')progress=inWin.length;
  else if(c.goal==='wins')progress=inWin.filter(r=>r.outcome==='won').length;
  else if(c.goal==='distinct')progress=new Set(inWin.map(r=>r.game_id)).size;
  else if(c.goal==='record'){
   const prior=db.prepare('SELECT MAX(score) m FROM game_results WHERE user_id=? AND created_at<?').get(uid,w.start).m||0;
   progress=inWin.some(r=>r.score>prior)?1:0;
  }
  const claimed=!!db.prepare('SELECT 1 FROM game_claims WHERE user_id=? AND ref=?').get(uid,`challenge:${c.id}:${w.key}`);
  return {...c,periodKey:w.key,progress:Math.min(progress,c.target),target:c.target,done:progress>=c.target,claimed,
   remainingMs:Math.max(0,w.end-now())};
 }
 const challengesFor=uid=>{const cfg=configuration();return cfg.challenges.filter(c=>c.enabled).map(c=>challengeState(uid,cfg,c));};

 // ── sessions ───────────────────────────────────────────────────────────────
 function expireStale(uid){db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE user_id=? AND status='active' AND expires_at<?").run(now(),uid,now());}
 function start(uid,gameId,difficulty){
  studentOnly(uid);
  const cfg=configuration();
  if(!cfg.enabled)fail('بازی‌ها موقتاً غیرفعال‌اند.',403);
  const meta=GAMES[gameId];
  if(!meta||meta.mode==='duel')fail('بازی پیدا نشد.',404);
  const g=cfg.games[gameId];
  if(!g||!g.enabled)fail('این بازی فعلاً غیرفعال است.',403);
  const diff=meta.difficulties[difficulty];
  if(!diff)fail('درجهٔ دشواری نامعتبر است.',404);
  // prechecks run OUTSIDE the transaction so the rate-limit fraud flag persists on failure
  expireStale(uid);
  // شروع بازیِ جدید، بازیِ تمام‌نشدهٔ قبلیِ همین بازیکن را (در بازی دیگر) رها می‌کند
  // تا دانش‌آموز پس از خروج از یک بازی، پشت دیوار «یک بازی دیگر تمام کن» گیر نکند.
  // (شروع دوبارهٔ همان بازی همچنان 409 است — نگه‌داشته شدن یک نشست فعال برای همان بازی
  //  در تست ضدتقلب NGL تأیید شده و از دوباره‌کاری هم‌زمان جلوگیری می‌کند.)
  db.prepare("UPDATE game_sessions SET status='abandoned',closed_at=? WHERE user_id=? AND status='active' AND game_id!=?").run(now(),uid,gameId);
  const active=db.prepare("SELECT COUNT(*) n FROM game_sessions WHERE user_id=? AND status='active'").get(uid).n;
  if(active>=cfg.fraud.maxActiveSessions)fail('یک بازی دیگر را تمام کن تا بعدی را شروع کنی.',409);
  const hourAgo=now()-3600000;
  const starts=db.prepare('SELECT COUNT(*) n FROM game_sessions WHERE user_id=? AND game_id=? AND started_at>?').get(uid,gameId,hourAgo).n;
  if(starts>=cfg.fraud.maxStartsPerHour){flag(uid,null,'rate-limit',`${gameId}: ${starts} starts/hour`);fail('سقف شروع این بازی در ساعت پر شد؛ کمی بعد دوباره تلاش کن.',429);}
  return db.transaction(()=>{
   const active2=db.prepare("SELECT COUNT(*) n FROM game_sessions WHERE user_id=? AND status='active'").get(uid).n;
   if(active2>=cfg.fraud.maxActiveSessions)fail('یک بازی دیگر را تمام کن تا بعدی را شروع کنی.',409);
   const sid=crypto.randomUUID();
   if(cfg.entryFee.enabled&&cfg.entryFee.coins>0)club.post(uid,`game-entry:${sid}`,'ورود بازی',-cfg.entryFee.coins,0);
   const state=GENERATE[gameId](diff);
   db.prepare('INSERT INTO game_sessions(id,user_id,game_id,difficulty,mode,state,started_at,expires_at,lives) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(sid,uid,gameId,difficulty,meta.mode,JSON.stringify(state),now(),now()+diff.timeLimitMs,meta.mode==='stages'?state.lives:null);
   emit(uid);
   return {sessionId:sid,gameId,difficulty,mode:meta.mode,rules:meta.rules,view:clientView(gameId,state),
    deadline:now()+diff.timeLimitMs,timeLimitMs:diff.timeLimitMs,entryFee:cfg.entryFee.enabled?cfg.entryFee.coins:0};
  })();
 }
 function loadSession(uid,sid){
  const s=db.prepare('SELECT * FROM game_sessions WHERE id=?').get(sid);
  if(!s||s.user_id!==uid)fail('جلسه بازی پیدا نشد.',404);
  return s;
 }
 // Pre-transaction checks; the too-fast fraud flag must survive (autocommit, not rolled back).
 function precheckActive(s,uid,mode){
  if(s.mode!==mode)fail(mode==='once'?'این بازی با مرحله بازی می‌شود.':'این بازی یک‌مرحله‌ای است.',409);
  if(s.status!=='active')fail('این جلسه قبلاً تمام شده است.',409);
  if(now()>s.expires_at){db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE id=?").run(now(),s.id);fail('زمان جلسه تمام شد.',409);}
  const diff=GAMES[s.game_id].difficulties[s.difficulty];
  const used=now()-s.started_at;
  if(used<diff.minDurationMs){flag(uid,s.id,'too-fast',`${s.game_id}: ${used}ms < ${diff.minDurationMs}ms`);fail('زمان پاسخ غیرمعمول است و ثبت نشد.',422);}
 }
 function awardFor(cfg,g,sid,uid,gameId,won,score){
  if(!won||score<=0)return null;
  const dayS=dayStart(now());
  const daySum=db.prepare('SELECT COALESCE(SUM(points),0) s FROM game_awards WHERE user_id=? AND created_at>=?').get(uid,dayS).s;
  const remain=Math.max(0,cfg.dailyPointsCap-daySum);
  const points=Math.min(score,remain);
  if(points<=0)return {points:0,coins:0,capped:true};
  const coins=g.coins;
  const key=ensureSeason(now());
  db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)')
   .run(sid,uid,key,points,coins,0,now());
  club.post(uid,`game:${sid}`,`بازی ${GAMES[gameId].name}`,coins,points);
  return {points,coins,capped:false};
 }
 function closeSession(s,outcome,acc,detail,extraScore){
  const cfg=configuration(),diff=GAMES[s.game_id].difficulties[s.difficulty];
  const used=now()-s.started_at;
  const g=cfg.games[s.game_id];
  let score=0;
  if(outcome==='won'){
   const tf=clamp(1-used/diff.timeLimitMs,0,1);
   score=Math.round(g.basePoints*diff.mult*(0.55+0.30*clamp(acc,0,1)+0.15*tf))+(extraScore||0);
   score=Math.min(score,g.basePoints*diff.mult*2+ (extraScore||0)); // hard cap vs farming
  }
  db.prepare("UPDATE game_sessions SET status=?,final_score=?,accuracy=?,closed_at=? WHERE id=?").run(outcome,score,acc,now(),s.id);
  db.prepare('INSERT INTO game_results(session_id,user_id,game_id,difficulty,outcome,score,accuracy,duration_ms,detail,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
   .run(s.id,s.user_id,s.game_id,s.difficulty,outcome,score,acc,now()-s.started_at,detail,now());
  const reward=awardFor(cfg,g,s.id,s.user_id,s.game_id,outcome==='won',score);
  club.ingest(s.user_id,outcome==='won'?'game.won':'game.completed',`session:${s.id}`);
  emit(s.user_id);
  return {outcome,score,accuracy:Math.round(acc*100)/100,detail,reward:reward?{points:reward.points,coins:reward.coins,capped:reward.capped}:null,timeMs:now()-s.started_at};
 }
 function submitOnce(uid,sid,answer){
  studentOnly(uid);
  precheckActive(loadSession(uid,sid),uid,'once');
  return db.transaction(()=>{
   const s=loadSession(uid,sid);
   if(s.status!=='active')fail('این جلسه قبلاً تمام شده است.',409);
   const diff=GAMES[s.game_id].difficulties[s.difficulty];
   const state=JSON.parse(s.state);
   // بازی‌های تعاملی (حافظه/کلمه/منطق) حرکات را حین بازی ضبط کرده‌اند؛
   // نتیجهٔ نهایی از تاریخچهٔ سرور خوانده می‌شود تا «کاوش بدون ثبت» امتیاز ندهد.
   let ans=answer;
   if(s.game_id==='memory'&&state.moves?.length)ans={moves:state.moves};
   else if(s.game_id==='word'&&state.guesses?.length)ans={guesses:state.guesses};
   else if(s.game_id==='logic'&&state.tries?.length)ans={tries:state.tries};
   const r=VALIDATE[s.game_id](diff,state,ans);
   if(r.invalid)fail(r.invalid,400);
   return closeSession(s,r.won?'won':'lost',r.accuracy,r.detail||'');
  })();
 }
 function submitStage(uid,sid,index,answer){
  studentOnly(uid);
  precheckActive(loadSession(uid,sid),uid,'stages');
  return db.transaction(()=>{
   const s=loadSession(uid,sid);
   if(s.status!=='active')fail('این جلسه قبلاً تمام شده است.',409);
   const state=JSON.parse(s.state);
   if(index!==s.stage_index)fail('ترتیب مراحل رعایت نشده است.',409);
   const st=state.stages[index];
   let ans=answer;
   if(st.type==='word'&&st.guesses?.length)ans={guesses:st.guesses};
   else if(st.type==='logic'&&st.tries?.length)ans={tries:st.tries};
   const r=ADVENTURE_VALIDATE[st.type](null,st,ans);
   if(r.invalid)fail(r.invalid,400);
   if(r.won){
    const next=index+1;
    if(next>=state.stages.length){
     const res=closeSession(s,'won',1,`همهٔ ${state.stages.length} مرحله تکمیل شد`);
     return {...res,stage:next,lives:s.lives};
    }
    db.prepare('UPDATE game_sessions SET stage_index=?,state=? WHERE id=?').run(next,JSON.stringify(state),s.id);
    return {stage:next,lives:s.lives,stageResult:'correct',next:clientView(state.stages[next].type,state.stages[next])};
   }
   const lives=(s.lives??0)-1;
   // تلاش ناموفق مرحله: پیشرفت حدس/کاوش همان مرحله پاک می‌شود تا تلاش بعدی
   // (با همان محتوا) واقعاً قابل‌حل بماند؛ وگرنه حلقهٔ باخت غیرقابل‌عبور می‌شد.
   if(st.type==='word')st.guesses=[];
   if(st.type==='logic')st.tries=[];
   if(lives<=0){
    const res=closeSession(s,'lost',index/state.stages.length,`بعد از ${index} مرحله تمام شد`);
    return {...res,stage:index,lives:0,stageResult:'wrong'};
   }
   db.prepare('UPDATE game_sessions SET lives=?,state=? WHERE id=?').run(lives,JSON.stringify(state),s.id);
   return {stage:index,lives,stageResult:'wrong',next:clientView(state.stages[index].type,state.stages[index])};
  })();
 }
 function exitSession(uid,sid){
  const s=db.prepare('SELECT * FROM game_sessions WHERE id=?').get(sid);
  if(!s||s.user_id!==uid)fail('نشست بازی پیدا نشد.',404);
  if(s.status!=='active')return {exited:true,status:s.status};
  db.prepare("UPDATE game_sessions SET status='abandoned',closed_at=? WHERE id=? AND status='active'").run(now(),sid);
  emit(uid);
  return {exited:true,status:'abandoned'};
 }
 function sessionView(uid,sid){
  const s=loadSession(uid,sid);
  if(s.status!=='active')return {sessionId:s.id,status:s.status,outcome:s.status,score:s.final_score};
  const state=JSON.parse(s.state);
  const diff=GAMES[s.game_id].difficulties[s.difficulty];
  return {sessionId:s.id,status:'active',gameId:s.game_id,difficulty:s.difficulty,mode:s.mode,stageIndex:s.stage_index,lives:s.lives,
   view:clientView(s.game_id,state),deadline:s.expires_at,startedAt:s.started_at,rules:GAMES[s.game_id].rules,
   minDurationMs:diff.minDurationMs,timeLimitMs:diff.timeLimitMs};
 }

 // ── history / catalog ──────────────────────────────────────────────────────
 function history(uid,limit=50){
  return db.prepare('SELECT game_id,difficulty,outcome,score,accuracy,duration_ms,detail,created_at,session_id FROM game_results WHERE user_id=? ORDER BY id DESC LIMIT ?').all(uid,Math.min(limit,200))
   .map(r=>({...r,gameName:GAMES[r.game_id]?.name||r.game_id}));
 }
 function catalog(uid){
  const cfg=configuration(),a=club.account(uid);
  const best=Object.fromEntries(db.prepare('SELECT game_id,MAX(score) m FROM game_results WHERE user_id=? GROUP BY game_id').all(uid).map(r=>[r.game_id,r.m]));
  return {enabled:cfg.enabled,entryFee:cfg.entryFee,dailyPointsCap:cfg.dailyPointsCap,
   my:{points:a.points,coins:a.coins,alias:(()=>{try{return JSON.parse(a.profile||'{}').alias||null;}catch{return null;}})()},
   games:Object.values(GAMES).map(g=>({id:g.id,name:g.name,icon:g.icon,tagline:g.tagline,mode:g.mode,rules:g.rules,
    enabled:!!cfg.games[g.id]?.enabled,basePoints:cfg.games[g.id]?.basePoints,coins:cfg.games[g.id]?.coins,
    difficulties:Object.entries(g.difficulties).map(([k,d])=>({id:k,label:d.label,timeLimitMs:d.timeLimitMs})),best:best[g.id]||0})),
   season:seasonInfo(uid),challenges:challengesFor(uid),
   duel:{active:db.prepare("SELECT id FROM game_duels WHERE (challenger_id=? OR opponent_id=?) AND state='active' AND expires_at>?").get(uid,uid,now())?.id||null,
     queued:!!db.prepare('SELECT 1 FROM game_duel_queue WHERE user_id=?').get(uid)}};
 }

 // ── interactive actions (NGL-04): memory flip · word guess · logic probe ──
 // این اکشن‌ها بازی را «واقعاً بازی‌پذیر» می‌کنند بدون افشای رمز سرور:
 // حافظه: خانه فقط با flip دوتایی آشکار می‌شود و هر تلاش در state.moves ثبت می‌شود.
 // کلمه/منطق: بازخورد هر حدس/تلاش از سرور می‌آید و لیست نهایی از همین ثبت‌ها ساخته می‌شود.
 function precheckAction(s){
  // اکشن‌های تعاملی مشمول حداقل زمان نیستند (آن فقط برای submit نهایی است)
  // و با mode جلسه کاری ندارند؛ فقط فعال بودن و انقضا.
  if(s.status!=='active')fail('این جلسه دیگر فعال نیست.',409);
  if(now()>s.expires_at){db.prepare("UPDATE game_sessions SET status='expired',closed_at=? WHERE id=?").run(now(),s.id);fail('زمان جلسه تمام شد.',409);}
 }
 function sessionAction(uid,sid,op,body){
  studentOnly(uid);
  precheckAction(loadSession(uid,sid));
  return db.transaction(()=>{
   const s=loadSession(uid,sid);
   if(s.status!=='active')fail('این جلسه دیگر فعال نیست.',409);
   const state=JSON.parse(s.state);
   const isStage=s.mode==='stages';
   const target=isStage?state.stages[s.stage_index]:state;
   const kind=isStage?target.type:s.game_id;
   const save=()=>db.prepare('UPDATE game_sessions SET state=? WHERE id=?').run(JSON.stringify(state),s.id);
   const viewOf=()=>isStage
    ? {stageIndex:s.stage_index,lives:s.lives,total:state.stages.length,stagePoints:state.stagePoints,view:clientView(target.type,target)}
    : {view:clientView(s.game_id,state)};

   if(op==='flip'||op==='close'){
    if(s.game_id!=='memory'||isStage)fail('این عمل برای این بازی نیست.',400);
    state.open=state.open||[];state.matched=state.matched||[];state.moves=state.moves||[];
    if(op==='close'||body.close===true){state.open=[];save();return {...viewOf(),flip:{open:[],matched:state.matched,movesUsed:state.moves.length}};}
    const idx=Number(body.index);
    if(!Number.isInteger(idx)||idx<0||idx>=state.deck.length)fail('خانهٔ نامعتبر است.',400);
    if(state.matched.includes(idx))fail('این خانه قبلاً پیدا شده است.',409);
    if(state.open.includes(idx))fail('این خانه همین حالا باز است.',409);
    if(state.open.length===0){state.open=[idx];save();
     return {...viewOf(),flip:{open:[...state.open],faces:{[idx]:state.deck[idx]},matched:state.matched,movesUsed:state.moves.length,hit:null,pair:null,allMatched:false}};}
    if(state.moves.length>=state.pairs*4)fail('سقف حرکات تمام شد؛ نتیجه را ثبت کن.',409);
    const [a,b]=[...state.open,idx];
    state.moves.push([a,b]);state.open=[];
    const hit=state.deck[a]===state.deck[b];
    if(hit)state.matched.push(a,b);
    save();
    return {...viewOf(),flip:{open:[],faces:{[a]:state.deck[a],[b]:state.deck[b]},matched:state.matched,movesUsed:state.moves.length,hit,pair:[a,b],allMatched:state.matched.length===state.deck.length}};
   }

   if(op==='guess'){
    if(kind!=='word')fail('این عمل برای این بازی نیست.',400);
    const letter=String(body.letter||'');
    if([...letter].length!==1||!FA_ALPHABET.includes(letter))fail('فقط حروف فارسی مجاز است.',400);
    target.guesses=target.guesses||[];
    if(target.guesses.includes(letter))fail('این حرف قبلاً زده شده است.',409);
    if(target.guesses.length>=[...target.word].length+target.maxWrong+3)fail('سقف حدس تمام شد؛ نتیجه را ثبت کن.',409);
    target.guesses.push(letter);save();
    const positions=target.word.split('').map((ch,i)=>ch===letter?i:-1).filter(i=>i>=0);
    const wrongCount=target.guesses.filter(g=>!target.word.includes(g)).length;
    const solved=[...new Set([...target.word])].every(ch=>target.guesses.includes(ch));
    return {...viewOf(),guess:{letter,positions,wrong:positions.length===0,wrongCount,solved,lost:wrongCount>target.maxWrong}};
   }

   if(op==='probe'){
    if(kind!=='logic')fail('این عمل برای این بازی نیست.',400);
    const code=Array.isArray(body.code)?body.code.map(Number):null;
    if(!code||code.length!==target.len||!code.every(x=>Number.isInteger(x)&&x>=0&&x<target.colors))fail('کد واردشده نامعتبر است.',400);
    target.tries=target.tries||[];
    if(target.tries.length>=target.maxTries)fail('سقف تلاش تمام شد؛ نتیجه را ثبت کن.',409);
    target.tries.push(code);save();
    const hits=code.filter((v,i)=>v===target.secret[i]).length;
    return {...viewOf(),probe:{code,hits,won:hits===target.len,triesUsed:target.tries.length,maxTries:target.maxTries}};
   }

   fail('عمل ناشناخته است.',400);
  })();
 }

 // ── challenge claim ────────────────────────────────────────────────────────
 function claimChallenge(uid,challengeId,key){
  if(!/^[a-zA-Z0-9_-]{16,100}$/.test(key||''))fail('شناسهٔ غیرتکراری دریافت لازم است.');
  return db.transaction(()=>{
   const cfg=configuration(),c=cfg.challenges.find(x=>x.id===challengeId&&x.enabled);
   if(!c)fail('چالش پیدا نشد.',404);
   const st=challengeState(uid,cfg,c);
   if(st.claimed)fail('این چالش قبلاً دریافت شده است.',409);
   if(!st.done)fail('چالش هنوز تکمیل نشده است.',409);
   const ref=`challenge:${c.id}:${st.periodKey}`;
   const old=db.prepare('SELECT * FROM game_claims WHERE user_id=? AND ref=?').get(uid,ref);
   if(old)return old;
   const cid=crypto.randomUUID();
   db.prepare('INSERT INTO game_claims(id,user_id,kind,ref,points,coins,wallet_rial,idempotency_key,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(cid,uid,'challenge',ref,c.points,c.coins,0,key,now());
   club.post(uid,`challenge:${c.id}:${st.periodKey}`,`چالش: ${c.title}`,c.coins,c.points);
   audit(uid,'game.challenge-claim',cid,{challengeId:c.id,periodKey:st.periodKey});
   emit(uid);
   return db.prepare('SELECT * FROM game_claims WHERE id=?').get(cid);
  })();
 }
 function claimSeasonReward(uid,key){
  if(!/^[a-zA-Z0-9_-]{16,100}$/.test(key||''))fail('شناسهٔ غیرتکراری دریافت لازم است.');
  return db.transaction(()=>{
   closeSeasons();
   const cfg=configuration();
   const closed=db.prepare('SELECT key,name FROM game_seasons WHERE closed_at IS NOT NULL ORDER BY key DESC').all();
   let picked=null,rank=0;
   for(const s of closed){
    const rows=standings(s.key);const i=rows.findIndex(r=>r.uid===uid);
    const reward=i>=0?cfg.season.rewards.find(r=>r.rank===i+1):null;
    if(reward){picked={season:s,reward,rank:i+1};break;}
   }
   if(!picked)fail('در فصل بسته‌شده‌ای رتبهٔ جایزه‌ای نداری.',409);
   const ref=`season:${picked.season.key}`;
   const old=db.prepare('SELECT * FROM game_claims WHERE user_id=? AND ref=?').get(uid,ref);
   if(old)return old;
   let walletRial=0;
   if(REAL_MONEY_REWARDS_ENABLED&&picked.reward.walletToman>0){
    if(!finance)fail('سرویس مالی آماده نیست.',503);
    finance.journal(`game:season:${picked.season.key}:${uid}`,'game_reward',
     [{account:'platform:game-expense',amount:-picked.reward.walletToman*10},{account:`user:${uid}`,amount:picked.reward.walletToman*10}]);
    walletRial=picked.reward.walletToman*10;
   }else if(picked.reward.walletToman>0){audit(uid,'game.real-money-suppressed',ref,{walletToman:picked.reward.walletToman});}
   const cid=crypto.randomUUID();
   db.prepare('INSERT INTO game_claims(id,user_id,kind,ref,points,coins,wallet_rial,idempotency_key,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(cid,uid,'season',ref,0,picked.reward.coins,walletRial,key,now());
   club.post(uid,`season:${picked.season.key}`,`پایان فصل ${picked.season.name} — رتبه ${picked.rank}`,picked.reward.coins,0);
   audit(uid,'game.season-claim',cid,{seasonKey:picked.season.key,rank:picked.rank});
   emit(uid);
   return {...db.prepare('SELECT * FROM game_claims WHERE id=?').get(cid),seasonName:picked.season.name,rank:picked.rank};
  })();
 }

 // ── duels ──────────────────────────────────────────────────────────────────
 function makeDuel(uidA,uidB){
  const qs=shuffle(DUEL_BANK).slice(0,5).map(q=>({q:q.q,o:q.o,a:q.a}));
  const id=crypto.randomUUID();
  db.prepare('INSERT INTO game_duels(id,challenger_id,opponent_id,state,questions,started_at,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?)')
   .run(id,uidA,uidB,'active',JSON.stringify(qs),now(),now()+90000,now());
  db.prepare('DELETE FROM game_duel_queue WHERE user_id IN (?,?)').run(uidA,uidB);
  emit(uidA);emit(uidB);
  return id;
 }
 function queueOrChallenge(uid,opponentId){
  studentOnly(uid);
  const cfg=configuration();
  if(!cfg.enabled||!cfg.games.duel.enabled)fail('دوئل فعلاً غیرفعال است.',403);
  return db.transaction(()=>{
   const mine=db.prepare("SELECT id FROM game_duels WHERE (challenger_id=? OR opponent_id=?) AND state='active' AND expires_at>?").get(uid,uid,now());
   if(mine)return {duelId:mine.id,waiting:false};
   if(opponentId){
    if(opponentId===uid)fail('با خودت دوئل نمی‌کنی.',400);
    const opp=db.prepare('SELECT role FROM users WHERE id=?').get(opponentId);
    if(!opp||opp.role!=='student')fail('حریف دانش‌آموز پیدا نشد.',404);
    const oppBusy=db.prepare("SELECT 1 AS x FROM game_duels WHERE (challenger_id=? OR opponent_id=?) AND state='active' AND expires_at>?").get(opponentId,opponentId,now());
    if(oppBusy)fail('حریف در دوئل دیگری است.',409);
    return {duelId:makeDuel(uid,opponentId),waiting:false};
   }
   db.prepare('DELETE FROM game_duel_queue WHERE created_at<?').run(now()-60000);
   const q=db.prepare('SELECT user_id FROM game_duel_queue WHERE user_id!=? ORDER BY created_at LIMIT 1').get(uid);
   if(q)return {duelId:makeDuel(uid,q.user_id),waiting:false};
   db.prepare('INSERT OR REPLACE INTO game_duel_queue(user_id,created_at) VALUES(?,?)').run(uid,now());
   return {duelId:null,waiting:true};
  })();
 }
 function duelProgress(uid,duelId){
  const d=db.prepare('SELECT * FROM game_duels WHERE id=?').get(duelId);
  if(!d||(d.challenger_id!==uid&&d.opponent_id!==uid))fail('دوئل پیدا نشد.',404);
  maybeFinalize(d);
  const fresh=db.prepare('SELECT * FROM game_duels WHERE id=?').get(duelId);
  const questions=JSON.parse(fresh.questions);
  const mine=db.prepare('SELECT question_index,answer_idx,correct,answered_at FROM game_duel_answers WHERE duel_id=? AND user_id=? ORDER BY question_index').all(duelId,uid);
  const oppId=fresh.challenger_id===uid?fresh.opponent_id:fresh.challenger_id;
  const opp=db.prepare('SELECT question_index,correct,answered_at FROM game_duel_answers WHERE duel_id=? AND user_id=? ORDER BY question_index').all(duelId,oppId);
  const oppProf=db.prepare('SELECT profile FROM loyalty_accounts WHERE user_id=?').get(oppId)?.profile;
  let oppAlias='حریف';try{oppAlias=JSON.parse(oppProf||'{}').alias||oppAlias;}catch{}
  const scores=fresh.scores?JSON.parse(fresh.scores):{};
  return {id:duelId,state:fresh.state,deadline:fresh.expires_at,winnerId:fresh.winner_id,
   questions:questions.map((q,i)=>({index:i,q:q.q,o:q.o,answered:mine.some(m=>m.question_index===i)})),
   mine:{answered:mine.length,correct:mine.filter(m=>m.correct).length,score:scores[uid]??null,
     answers:mine.map(m=>({index:m.question_index,correct:!!m.correct}))},
   opponent:{alias:oppAlias,answered:opp.length,correct:opp.filter(o=>o.correct).length,score:scores[oppId]??null},
   finished:fresh.state==='finished',result:fresh.state==='finished'?{won:scores[uid]>=(scores[oppId]??0)&&fresh.winner_id===uid,tie:fresh.winner_id===null,scores}:null};
 }
 function answerDuel(uid,duelId,qIndex,answerIdx){
  studentOnly(uid);
  return db.transaction(()=>{
   const d=db.prepare('SELECT * FROM game_duels WHERE id=?').get(duelId);
   if(!d||(d.challenger_id!==uid&&d.opponent_id!==uid))fail('دوئل پیدا نشد.',404);
   if(d.state!=='active')fail('دوئل تمام شده است.',409);
   if(now()>d.expires_at){maybeFinalize(d);fail('زمان دوئل تمام شد.',409);}
   const mine=db.prepare('SELECT * FROM game_duel_answers WHERE duel_id=? AND user_id=? ORDER BY question_index').all(duelId,uid);
   if(qIndex!==mine.length)fail('پاسخ‌ها باید به‌ترتیب باشند.',409);
   if(mine.length&&!Number.isInteger(answerIdx))fail('پاسخ نامعتبر است.',400);
   const last=mine[mine.length-1];
   const floor=last?last.answered_at+1500:d.started_at+1500;
   if(now()<floor)fail('بین پاسخ‌ها فاصلهٔ زمانی لازم است.',429);
   const questions=JSON.parse(d.questions);
   if(qIndex>=questions.length)fail('سؤالی باقی نمانده است.',409);
   if(!Number.isInteger(answerIdx)||answerIdx<0||answerIdx>3)fail('گزینه نامعتبر است.',400);
   const correct=answerIdx===questions[qIndex].a?1:0;
   db.prepare('INSERT INTO game_duel_answers(duel_id,user_id,question_index,answer_idx,correct,answered_at) VALUES(?,?,?,?,?,?)')
    .run(duelId,uid,qIndex,answerIdx,correct,now());
   const all=db.prepare('SELECT user_id,COUNT(*) n FROM game_duel_answers WHERE duel_id=? GROUP BY user_id').all(duelId);
   const both=all.length===2&&all.every(r=>r.n>=questions.length);
   if(both)maybeFinalize(d);
   return {accepted:true,correct:!!correct,answered:qIndex+1,total:questions.length};
  })();
 }
 function duelScore(duelId,uid,d){
  const rows=db.prepare('SELECT correct,answered_at FROM game_duel_answers WHERE duel_id=? AND user_id=? ORDER BY question_index').all(duelId,uid);
  const questions=JSON.parse(d.questions);
  const correct=rows.filter(r=>r.correct).length;
  const allDone=rows.length>=questions.length;
  const bonus=allDone?Math.max(0,Math.round((d.expires_at-rows[rows.length-1].answered_at)/1000)*2):0;
  return correct*100+bonus;
 }
 function maybeFinalize(d){
  if(d.state!=='active')return;
  const questions=JSON.parse(d.questions);
  const counts=db.prepare('SELECT user_id,COUNT(*) n FROM game_duel_answers WHERE duel_id=? GROUP BY user_id').all(d.id);
  const both=counts.length===2&&counts.every(r=>r.n>=questions.length);
  if(!both&&now()<d.expires_at)return;
  const sA=duelScore(d.id,d.challenger_id,d),sB=duelScore(d.id,d.opponent_id,d);
  const winner=sA===sB?null:(sA>sB?d.challenger_id:d.opponent_id);
  db.prepare("UPDATE game_duels SET state='finished',winner_id=?,scores=? WHERE id=? AND state='active'")
   .run(winner,JSON.stringify({[d.challenger_id]:sA,[d.opponent_id]:sB}),d.id);
  if(db.prepare('SELECT state FROM game_duels WHERE id=?').get(d.id).state!=='finished')return;
  const cfg=configuration();
  for(const uid of [d.challenger_id,d.opponent_id]){
   const won=winner===uid,tie=winner===null;
   const g=cfg.games.duel;
   const sid=`duel:${d.id}:${uid}`;
   // history row (NGL-07): a duel must appear in the student's history like every
   // other game — game_results was never written for duels before.
   if(!db.prepare('SELECT 1 FROM game_results WHERE session_id=?').get(sid)){
    const right=db.prepare('SELECT COUNT(*) n FROM game_duel_answers WHERE duel_id=? AND user_id=? AND correct=1').get(d.id,uid).n;
    const score=uid===d.challenger_id?sA:sB;
    db.prepare('INSERT INTO game_results(session_id,user_id,game_id,difficulty,outcome,score,accuracy,duration_ms,detail,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
     .run(sid,uid,'duel','easy',won?'won':tie?'draw':'lost',score,right/questions.length,
       Math.max(0,now()-d.started_at),`نتیجهٔ دوئل ${sA} بر ${sB}`,now());
   }
   if(db.prepare('SELECT 1 FROM game_awards WHERE session_id=?').get(sid))continue;
   // same daily-cap policy as awardFor: anti-farm applies to duel points too
   const dayS=dayStart(now());
   const daySum=db.prepare('SELECT COALESCE(SUM(points),0) s FROM game_awards WHERE user_id=? AND created_at>=?').get(uid,dayS).s;
   const remain=Math.max(0,cfg.dailyPointsCap-daySum);
   const points=Math.min(won?Math.round(g.basePoints):Math.round(g.basePoints*0.3),remain);
   if(points>0){
    const key=ensureSeason(now());
    db.prepare('INSERT INTO game_awards(session_id,user_id,season_key,points,coins,wallet_rial,created_at) VALUES(?,?,?,?,?,?,?)')
     .run(sid,uid,key,points,won?g.coins:0,0,now());
    club.post(uid,sid,won?'برد در دوئل دانشی':tie?'دوئل مساوی':'شرکت در دوئل دانشی',won?g.coins:0,points);
   }
   club.ingest(uid,won?'game.won':'game.completed',`duel:${d.id}`);
   emit(uid);
  }
  audit(null,'game.duel-finished',d.id,{winner,scores:{[d.challenger_id]:sA,[d.opponent_id]:sB}});
 }

 // ── admin ──────────────────────────────────────────────────────────────────
 function adminStats(){
  const day=dayStart(now());
  const byGame=db.prepare('SELECT game_id,COUNT(*) n,SUM(CASE WHEN outcome=\'won\' THEN 1 ELSE 0 END) w FROM game_results GROUP BY game_id ORDER BY n DESC').all();
  return {sessionsTotal:db.prepare('SELECT COUNT(*) n FROM game_results').get().n,
   sessionsToday:db.prepare('SELECT COUNT(*) n FROM game_results WHERE created_at>=?').get(day).n,
   players:db.prepare('SELECT COUNT(DISTINCT user_id) n FROM game_results').get().n,
   awards:{points:db.prepare('SELECT COALESCE(SUM(points),0) s FROM game_awards').get().s,coins:db.prepare('SELECT COALESCE(SUM(coins),0) s FROM game_awards').get().s},
   duels:{active:db.prepare("SELECT COUNT(*) n FROM game_duels WHERE state='active'").get().n,total:db.prepare('SELECT COUNT(*) n FROM game_duels').get().n},
   flags:db.prepare('SELECT COUNT(*) n FROM game_fraud_flags').get().n,
   byGame:byGame.map(r=>({gameId:r.game_id,name:GAMES[r.game_id]?.name||r.game_id,plays:r.n,wins:r.w}))};
 }
 function validateAndSave(version,body,actor){
  return db.transaction(()=>{
   const cfg=configuration();
   if(version!==cfg.version)fail('تنظیمات تغییر کرده؛ دوباره دریافت کنید.',409);
   const clean=validateConfig(body);
   db.prepare('UPDATE game_config SET body=?,version=version+1 WHERE id=1').run(JSON.stringify(clean));
   audit(actor,'game.config','1',{version:cfg.version+1});
   return configuration();
  })();
 }

 // ── routes ─────────────────────────────────────────────────────────────────
 app.get('/api/games',...student,safe((req,res)=>res.json(catalog(req.user.id))));
 app.get('/api/games/history',...student,safe((req,res)=>res.json({history:history(req.user.id,Number(req.query.limit)||50)})));
 app.get('/api/games/season',...student,safe((req,res)=>res.json(seasonInfo(req.user.id))));
 app.get('/api/games/challenges',...student,safe((req,res)=>res.json({challenges:challengesFor(req.user.id)})));
 app.post('/api/games/challenges/:id/claim',...student,safe((req,res)=>res.json({claim:claimChallenge(req.user.id,req.params.id,req.body?.idempotencyKey)})));
 app.post('/api/games/season/reward/claim',...student,safe((req,res)=>res.json({claim:claimSeasonReward(req.user.id,req.body?.idempotencyKey)})));
 app.post('/api/games/:gameId/start',...student,safe((req,res)=>res.json({session:start(req.user.id,req.params.gameId,String(req.body?.difficulty||'easy'))})));
 app.get('/api/games/session/:sid',...student,safe((req,res)=>res.json(sessionView(req.user.id,req.params.sid))));
 app.post('/api/games/session/:sid/exit',...student,safe((req,res)=>res.json(exitSession(req.user.id,req.params.sid))));
 app.post('/api/games/session/:sid/submit',...student,safe((req,res)=>res.json({result:submitOnce(req.user.id,req.params.sid,req.body||{})})));
 app.post('/api/games/session/:sid/stage',...student,safe((req,res)=>res.json({result:submitStage(req.user.id,req.params.sid,Number(req.body?.index),req.body?.answer||{})})));
 app.post('/api/games/session/:sid/action',...student,safe((req,res)=>res.json(sessionAction(req.user.id,req.params.sid,String(req.body?.op||''),req.body||{}))));
 app.post('/api/games/duels/queue',...student,safe((req,res)=>res.json(queueOrChallenge(req.user.id,Number(req.body?.opponentId)||null))));
 app.get('/api/games/duels/:id',...student,safe((req,res)=>res.json(duelProgress(req.user.id,req.params.id))));
 app.post('/api/games/duels/:id/answer',...student,safe((req,res)=>res.json(answerDuel(req.user.id,req.params.id,Number(req.body?.questionIndex),Number(req.body?.answer)))));

 app.get('/api/admin/games',...admin,safe((req,res)=>res.json({config:configuration(),stats:adminStats()})));
 app.put('/api/admin/games/config',...admin,safe((req,res)=>res.json({config:validateAndSave(req.body?.version,req.body?.config,req.user.id)})));
 app.get('/api/admin/games/suspects',...admin,safe((req,res)=>res.json({flags:db.prepare('SELECT f.*,u.name,u.mobile FROM game_fraud_flags f LEFT JOIN users u ON u.id=f.user_id ORDER BY f.id DESC LIMIT 100').all()})));
 app.get('/api/admin/games/awards',...admin,safe((req,res)=>res.json({awards:db.prepare('SELECT a.*,u.name,u.mobile FROM game_awards a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 100').all()})));
 app.get('/api/admin/games/seasons',...admin,safe((req,res)=>{closeSeasons();const keys=db.prepare('SELECT key,name,first_at,closed_at FROM game_seasons ORDER BY key DESC LIMIT 12').all();
  res.json({seasons:keys.map(s=>({...s,standings:standings(s.key).slice(0,20)}))});}));

 return {configuration,seasonInfo,challengesFor,history,adminStats,start,submitOnce,validateAndSave,standings,claimChallenge,claimSeasonReward,queueOrChallenge,duelProgress,answerDuel};
}
module.exports={gameLeagueModule};
