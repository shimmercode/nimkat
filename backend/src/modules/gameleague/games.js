// NGL — server-side truth for the10 Game League games.
// The client never sends results/scores — only answers/moves. Everything that decides
// win/lose and accuracy lives here, generated and verified with server randomness.
const crypto=require('node:crypto');
const rndInt=n=>crypto.randomInt(n);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rndInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;};

const FA_ALPHABET='آابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی'; // + آ (کلمه‌ای مانند «آسمان» در فهرست هست)
const WORDS=[
 {w:'کتاب',h:'همراه همیشگی دانش‌آموز'},{w:'مدرسه',h:'جایی که زنگ دارد'},
 {w:'ستاره',h:'در آسمان شب می‌درخشد'},{w:'دریا',h:'پر از موج و ماهی'},
 {w:'کوه',h:'بلندتر از تپه'},{w:'باغ',h:'پر از درخت و گل'},
 {w:'معلم',h:'راهنمای کلاس'},{w:'قلم',h:'با جوهر می‌نویسد'},
 {w:'خورشید',h:'روشن‌ترین ستارهٔ آسمان ما'},{w:'باران',h:'از ابر می‌بارد'},
 {w:'برف',h:'زمستانی و سفید'},{w:'پرنده',h:'بال دارد و پرواز می‌کند'},
 {w:'گل',h:'در باغ می‌روید'},{w:'ماه',h:'شب‌ها نور می‌دهد'},
 {w:'درخت',h:'ریشه دارد و شاخه'},{w:'شهر',h:'پر از خانه و خیابان'},
 {w:'پل',h:'دو کناره را به هم وصل می‌کند'},{w:'جنگل',h:'درختان انبوه'},
 {w:'آسمان',h:'بالای سر ماست'},{w:'کیف',h:'کتاب‌ها را حمل می‌کند'},
 {w:'دوست',h:'همبازی و همراه'},{w:'بازی',h:'سرگرمی و هیجان'},
 {w:'مزرعه',h:'جای کشاورزی'},{w:'روستا',h:'کوچک‌تر از شهر'}
];
const SYMBOLS=['▲','●','■','◆','★','▼','◇','◀'];
const DUEL_BANK=[
 {q:'پایتخت فرانسه کدام شهر است؟',o:['پاریس','برلین','مادرید','رم'],a:0},
 {q:'حاصل ۷ × ۸ چند است؟',o:['۵۴','۵۶','۶۳','۴۸'],a:1},
 {q:'آب در فشار عادی روی چند درجه می‌جوشد؟',o:['۵۰','۸۰','۱۰۰','۱۲۰'],a:2},
 {q:'سیارهٔ سرخ کدام است؟',o:['زهره','مریخ','مشتری','زحل'],a:1},
 {q:'۲۵٪ از ۲۰۰ چند است؟',o:['۲۵','۴۰','۵۰','۷۵'],a:2},
 {q:'سریع‌ترین حیوان خشکی کدام است؟',o:['شیر','یوزپلنگ','اسب','گورخر'],a:1},
 {q:'بزرگ‌ترین اقیانوس جهان؟',o:['آتلانتیک','هند','آرام','منجمد'],a:2},
 {q:'حاصل ۹ ÷ ۳ چند است؟',o:['۲','۳','۴','۶'],a:1},
 {q:'پایتخت ژاپن کدام شهر است؟',o:['سئول','پکن','توکیو','بانکوک'],a:2},
 {q:'حاصل ۳ × ۳ × ۳ چند است؟',o:['۹','۲۷','۱۸','۸۱'],a:1},
 {q:'کوچک‌ترین عدد اول کدام است؟',o:['۰','۱','۲','۳'],a:2},
 {q:'دریای خزر در کدام جهت ایران قرار دارد؟',o:['شمال','جنوب','شرق','غرب'],a:0},
 {q:'حاصل ۱۰۰ − ۳۷ چند است؟',o:['۵۳','۶۳','۷۳','۶۷'],a:1},
 {q:'شعر «دل می‌رود ز دستم صفا مرده بدهید» از کیست؟',o:['حافظ','فردوسی','مولانا','سعدی'],a:0},
 {q:'فصل بعد از بهار چیست؟',o:['پاییز','زمستان','تابستان','بهار'],a:2},
 {q:'حاصل ۶ × ۶ + ۴ چند است؟',o:['۳۶','۴۰','۴۴','۳۲'],a:1},
 {q:'نماد شیمیایی هیدروژن چیست؟',o:['He','H','O','N'],a:1},
 {q:'مجموع زوایای داخلی مثلث چند درجه است؟',o:['۹۰','۱۸۰','۲۷۰','۳۶۰'],a:1},
 {q:'زمین به دور خود از کدام جهت می‌چرخد؟',o:['غرب به شرق','شرق به غرب','شمال به جنوب','بالا به پایین'],a:1},
 {q:'کوچک‌ترین قارهٔ جهان کدام است؟',o:['آفریقا','اروپا','استرالیا','آسیا'],a:2},
 {q:'حاصل ۱۴ +۲۷ +۹ چند است؟',o:['۴۰','۴۵','۵۰','۵۵'],a:1},
 {q:'عنصر شیمیایی اکسیژن چه نمادی دارد؟',o:['Ox','Og','O','Oi'],a:2},
 {q:'چند روز یک سال کبیسه دارد؟',o:['۳۶۴','۳۶۵','۳۶۶','۳۶۰'],a:2},
 {q:'بزرگ‌ترین استخوان بدن انسان؟',o:['ران','بازو','ساق','جمجمه'],a:0}
];

// ── generators (server truth) ────────────────────────────────────────────────
function genMemory(d){
 const pairs=d.pairs,deck=shuffle([...Array(pairs).fill(0).map((_,i)=>i%SYMBOLS.length),...Array(pairs).fill(0).map((_,i)=>i%SYMBOLS.length)]);
 // NOTE: deck is server state only — never sent to the client (client renders hidden cards).
 return {pairs,deck,open:[],matched:[],moves:[]};
}
function genReaction(d){return {rounds:d.rounds,windowMs:d.windowMs||2500,targetMs:d.targetMs};}
function genPuzzle(d){
 const n=d.n,size=n*n,goal=[...Array(size-1).keys()].map(i=>i+1).concat(0);
 let cur=[...goal],blank=size-1;
 for(let i=0;i<d.scramble;i++){
  const r=Math.floor(blank/n),c=blank%n,moves=[];
  if(r>0)moves.push(blank-n);if(r<n-1)moves.push(blank+n);if(c>0)moves.push(blank-1);if(c<n-1)moves.push(blank+1);
  const m=moves[rndInt(moves.length)];[cur[blank],cur[m]]=[cur[m],cur[blank]];blank=m;
 }
 return {n,initial:cur,par:d.scramble};
}
function genWord(d){
 const pool=WORDS.filter(x=>x.w.length>=d.len[0]&&x.w.length<=d.len[1]);
 const pick=pool[rndInt(pool.length)];
 return {word:pick.w,hint:pick.h,maxWrong:d.maxWrong,guesses:[]};
}
function genLogic(d){
 const secret=[];const used=new Set();
 while(secret.length<d.len){const c=rndInt(d.colors);if(!used.has(c)){used.add(c);secret.push(c);}}
 return {colors:d.colors,len:d.len,maxTries:d.maxTries,secret,tries:[]};
}
function genMath(d){
 const problems=[];
 for(let i=0;i<d.count;i++){
  const op=d.ops[rndInt(d.ops.length)];let a,b,ans;
  if(op==='+'){a=rndInt(d.max)+2;b=rndInt(d.max)+2;ans=a+b;}
  else if(op==='-'){a=rndInt(d.max)+10;b=rndInt(Math.min(a-1,d.max))+1;ans=a-b;}
  else if(op==='*'){a=rndInt(9)+2;b=rndInt(9)+2;ans=a*b;}
  else {b=rndInt(8)+2;ans=rndInt(9)+2;a=b*ans;}
  problems.push({a,b,op,ans});
 }
 return {problems,passRate:d.pass};
}
function genMaze(d){
 const n=d.size,open=Array.from({length:n},()=>Array(n).fill(0)),vis=Array.from({length:n},()=>Array(n).fill(false));
 const DIRS=[[-1,0,1,4],[0,1,2,8],[1,0,4,2],[0,-1,8,1]];
 const stack=[[0,0]];vis[0][0]=true;
 while(stack.length){
  const [r,c]=stack[stack.length-1];
  const opts=DIRS.filter(([dr,dc])=>{const nr=r+dr,nc=c+dc;return nr>=0&&nr<n&&nc>=0&&nc<n&&!vis[nr][nc];});
  if(!opts.length){stack.pop();continue;}
  const [dr,dc,b,ob]=opts[rndInt(opts.length)],nr=r+dr,nc=c+dc;
  open[r][c]|=b;open[nr][nc]|=ob;vis[nr][nc]=true;stack.push([nr,nc]);
 }
 // BFS shortest path length (server-only)
 const dist=Array.from({length:n},()=>Array(n).fill(-1));dist[0][0]=0;
 const q=[[0,0]];
 while(q.length){const [r,c]=q.shift();for(const [dr,dc,b] of DIRS){if(!(open[r][c]&b))continue;const nr=r+dr,nc=c+dc;if(nr<0||nr>=n||nc<0||nc>=n||dist[nr][nc]>=0)continue;dist[nr][nc]=dist[r][c]+1;q.push([nr,nc]);}}
 return {size:n,open,start:[0,0],end:[n-1,n-1],optimal:dist[n-1][n-1]};
}
function genPattern(d){
 const qs=[];
 for(let i=0;i<d.count;i++){
  if(rndInt(2)===0){
   const kind=rndInt(3);
   let seq,ans;
   if(kind===0){const a=rndInt(20)+1,st=rndInt(6)+1;seq=[a,a+st,a+st*2,a+st*3];ans=a+st*4;}
   else if(kind===1){const a=rndInt(8)+2,g=rndInt(2)+2;seq=[a,a*g,a*g*g,a*g*g*g];ans=a*g*g*g*g;}
   else {const a=rndInt(20)+21,st=rndInt(6)+2;seq=[a,a-st,a-2*st,a-3*st];ans=a-4*st;}
   const opts=shuffle([ans,ans+(rndInt(4)+1),Math.max(1,ans-(rndInt(4)+1)),ans+(rndInt(6)+2)]);
   qs.push({type:'seq',seq,options:opts,answer:opts.indexOf(ans)});
  }else{
   const base=rndInt(SYMBOLS.length),diff=rndInt(SYMBOLS.length-1);
   const row1=Array.from({length:12},()=>SYMBOLS[base]);
   const pos=rndInt(12),alt=SYMBOLS[(base+diff+1)%SYMBOLS.length];
   const row2=[...row1];row2[pos]=alt;
   qs.push({type:'diff',row1,row2,answer:pos});
  }
 }
 return {questions:qs,passRate:d.pass};
}
function genAdventure(d){
 const types=['math','pattern','word','logic'];
 const stages=[];
 for(let i=0;i<d.stages;i++){
  const t=types[i%types.length];
  if(t==='math')stages.push({type:'math',...genMath({count:2,ops:['+','-','*'],max:20,pass:1})});
  else if(t==='pattern')stages.push({type:'pattern',...genPattern({count:2,pass:1})});
  else if(t==='word')stages.push({type:'word',...genWord({len:[3,5],maxWrong:5})});
  else stages.push({type:'logic',...genLogic({colors:6,len:4,maxTries:8})});
 }
 return {stages,lives:d.lives,stagePoints:d.stagePoints||40};
}

// ── validators (server replay of the client's answer) ────────────────────────
function valMemory(def,state,answer){
 const moves=answer&&Array.isArray(answer.moves)?answer.moves:null;
 if(!moves||moves.length===0||moves.length>state.pairs*4)return {invalid:'حرکات نامعتبر است.'};
 const matched=new Set();let hits=0;
 for(const mv of moves){
  if(!Array.isArray(mv)||mv.length!==2||!mv.every(Number.isInteger))return {invalid:'حرکت نامعتبر است.'};
  const [i,j]=mv;
  if(i===j||i<0||j<0||i>=state.deck.length||j>=state.deck.length)return {invalid:'خانهٔ نامعتبر در حرکت.'};
  if(matched.has(i)||matched.has(j))return {invalid:'خانهٔ تکمیل‌شده دوباره بازی شد.'};
  if(state.deck[i]===state.deck[j]){matched.add(i);matched.add(j);hits++;}
 }
 const won=matched.size===state.deck.length;
 return {won,accuracy:clamp(state.pairs/Math.max(moves.length,1),0,1),detail:`${hits} جفت از ${state.pairs}`};
}
function valReaction(def,state,answer){
 const rs=answer&&Array.isArray(answer.reactions)?answer.reactions:null;
 if(!rs||rs.length!==state.rounds)return {invalid:'همهٔ راندها باید ثبت شوند.'};
 let hits=0;
 for(const r of rs){
  if(!r||!Number.isInteger(r.rtMs)||r.rtMs<100||r.rtMs>state.windowMs)return {invalid:'زمان واکنش نامعتبر است.'};
  if(r.rtMs<=state.targetMs)hits++;
 }
 const need=Math.ceil(state.rounds*0.6);
 return {won:hits>=need,accuracy:hits/state.rounds,detail:`${hits} واکنش سریع از ${state.rounds}`};
}
function valPuzzle(def,state,answer){
 const moves=answer&&Array.isArray(answer.moves)?answer.moves:null;
 if(!moves||!moves.every(x=>Number.isInteger(x)&&x>=0&&x<=3))return {invalid:'فهرست حرکات نامعتبر است.'};
 if(moves.length>state.n*state.n*40)return {invalid:'تعداد حرکات غیرمعمول است.'};
 const cur=[...state.initial];const n=state.n;
 const step=(dir)=>{const z=cur.indexOf(0),r=Math.floor(z/n),c=z%n;let nr=r,nc=c;
  if(dir===0)nr--;else if(dir===1)nc++;else if(dir===2)nr++;else nc--;
  if(nr<0||nr>=n||nc<0||nc>=n)return false;
  const t=nr*n+nc;cur[z]=cur[t];cur[t]=0;return true;};
 for(const dir of moves)if(!step(dir))return {invalid:'حرکت خارج از صفحه است.'};
 const goal=[...Array(n*n-1).keys()].map(i=>i+1).concat(0);
 const won=cur.every((v,i)=>v===goal[i]);
 return {won,accuracy:clamp(state.par/Math.max(moves.length,1),0,1),detail:won?'چیدمان هدف ساخته شد':'به هدف نرسید'};
}
function valWord(def,state,answer){
 const guesses=answer&&Array.isArray(answer.guesses)?answer.guesses.map(String):null;
 if(!guesses||!guesses.length||guesses.length>state.word.length+state.maxWrong+3)return {invalid:'حدس‌ها نامعتبرند.'};
 const word=[...state.word];const revealed=new Set();let wrong=0,solved=false;
 for(const g of guesses){
  if(g===state.word){solved=true;break;}
  if([...g].length!==1||!FA_ALPHABET.includes(g))return {invalid:'فقط حروف فارسی مجاز است.'};
  if(revealed.has(g)||wrong>state.maxWrong)continue;
  if(word.includes(g))revealed.add(g);else wrong++;
  if(word.every(ch=>revealed.has(ch))){solved=true;break;}
  if(wrong>state.maxWrong)break;
 }
 const allRevealed=word.every(ch=>revealed.has(ch));
 const won=solved||allRevealed;
 return {won,accuracy:won?clamp(1-wrong/(state.maxWrong+1),0.3,1):clamp(revealed.size/Math.max(word.length,1),0,0.5)*0.5,detail:won?'کلمه کشف شد':`${wrong} حدس نادرست`};
}
function valLogic(def,state,answer){
 const tries=answer&&Array.isArray(answer.tries)?answer.tries:null;
 if(!tries||!tries.length||tries.length>state.maxTries)return {invalid:'تعداد تلاش‌ها نامعتبر است.'};
 for(const t of tries)if(!Array.isArray(t)||t.length!==state.len||!t.every(x=>Number.isInteger(x)&&x>=0&&x<state.colors))return {invalid:'کد واردشده نامعتبر است.'};
 const idx=tries.findIndex(t=>t.every((v,i)=>v===state.secret[i]));
 const won=idx>=0;
 return {won,accuracy:won?clamp((state.maxTries-idx)/state.maxTries,0.2,1):0,detail:won?`در تلاش ${idx+1} کشف شد`:'سقف تلاش تمام شد'};
}
function valMath(def,state,answer){
 const ans=answer&&Array.isArray(answer.answers)?answer.answers:null;
 if(!ans||ans.length!==state.problems.length)return {invalid:'تعداد پاسخ‌ها باید برابر مسئله‌ها باشد.'};
 let ok=0;
 state.problems.forEach((p,i)=>{if(Number(ans[i])===p.ans)ok++;});
 const need=Math.ceil(state.problems.length*state.passRate);
 return {won:ok>=need,accuracy:ok/state.problems.length,detail:`${ok} پاسخ درست از ${state.problems.length}`};
}
function valMaze(def,state,answer){
 const path=answer&&Array.isArray(answer.path)?answer.path:null;
 if(!path||path.length<2||path.length>state.size*state.size*4)return {invalid:'مسیر نامعتبر است.'};
 for(const p of path)if(!Array.isArray(p)||p.length!==2||!p.every(Number.isInteger))return {invalid:'خانهٔ نامعتبر در مسیر.'};
 const [sr,sc]=state.start,[er,ec]=state.end;
 if(path[0][0]!==sr||path[0][1]!==sc)return {invalid:'مسیر باید از شروع شود.'};
 const last=path[path.length-1];
 if(last[0]!==er||last[1]!==ec)return {invalid:'مسیر باید به پایان برسد.'};
 const DIRBIT=[[ -1,0,1],[0,1,2],[1,0,4],[0,-1,8]];
 for(let i=1;i<path.length;i++){
  const [r,c]=path[i-1],[nr,nc]=path[i];
  const dr=nr-r,dc=nc-c;
  if(Math.abs(dr)+Math.abs(dc)!==1)return {invalid:'حرکت باید مجاور باشد.'};
  if(r<0||r>=state.size||c<0||c>=state.size||nr<0||nr>=state.size||nc<0||nc>=state.size)return {invalid:'خارج از صفحه.'};
  const dirIdx=DIRBIT.findIndex(([a,b])=>a===dr&&b===dc);
  if(!(state.open[r][c]&(1<<dirIdx)))return {invalid:'مسیر از دیوار عبور کرده است.'};
 }
 const won=true;
 return {won,accuracy:clamp(state.optimal/path.length,0.1,1),detail:`مسیر ${path.length} خانه‌ای (بهینه: ${state.optimal})`};
}
function valPattern(def,state,answer){
 const picks=answer&&Array.isArray(answer.answers)?answer.answers:null;
 if(!picks||picks.length!==state.questions.length)return {invalid:'تعداد پاسخ‌ها باید برابر سؤال‌ها باشد.'};
 let ok=0;
 state.questions.forEach((q,i)=>{if(Number(picks[i])===q.answer)ok++;});
 const need=Math.ceil(state.questions.length*state.passRate);
 return {won:ok>=need,accuracy:ok/state.questions.length,detail:`${ok} الگوی درست از ${state.questions.length}`};
}
function valAdventureStage(state,stageIndex,answer){
 const stage=state.stages[stageIndex];
 if(!stage)return {invalid:'مرحله‌ای وجود ندارد.'};
 let r;
 if(stage.type==='math')r=valMath(null,stage,answer);
 else if(stage.type==='pattern')r=valPattern(null,stage,answer);
 else if(stage.type==='word')r=valWord(null,stage,answer);
 else r=valLogic(null,stage,answer);
 return r;
}

// ── public catalog ───────────────────────────────────────────────────────────
const GAMES={
 memory:{id:'memory',name:'حافظهٔ جفت‌ها',icon:'🃏',tagline:'کارت‌ها را برگردان و جفت‌ها را پیدا کن',mode:'once',awardOn:'win',
  rules:['کارت‌ها را دوتا‌دوتا باز کن و جفت‌های همشکل را پیدا کن.','هر جفت درست = امتیاز؛ کمترین حرکت و سریع‌ترین زمان امتیاز بیشتر.','خانهٔ تکمیل‌شده دوباره باز نمی‌شود.'],
  difficulties:{easy:{label:'آسان',mult:1,pairs:4,timeLimitMs:60000,minDurationMs:6000},normal:{label:'متوسط',mult:1.4,pairs:6,timeLimitMs:75000,minDurationMs:8000},hard:{label:'سخت',mult:1.8,pairs:8,timeLimitMs:90000,minDurationMs:10000}}},
 reaction:{id:'reaction',name:'سرعت و واکنش',icon:'⚡',tagline:'به محض روشن شدن نشانه بزن',mode:'once',awardOn:'win',
  rules:['چراغ به‌صورت تصادفی روشن می‌شود؛ هر چه سریع‌تر واکنش بده.','۶۰٪ راندها زیر آستانهٔ سرعت = برد.','واکنش غیرفیزیولوژیک پذیرفته نمی‌شود.'],
  difficulties:{easy:{label:'آسان',mult:1,rounds:5,targetMs:600,windowMs:2500,timeLimitMs:30000,minDurationMs:5000},normal:{label:'متوسط',mult:1.3,rounds:7,targetMs:450,windowMs:2000,timeLimitMs:40000,minDurationMs:7000},hard:{label:'سخت',mult:1.6,rounds:10,targetMs:350,windowMs:1600,timeLimitMs:50000,minDurationMs:9000}}},
 puzzle:{id:'puzzle',name:'پازل جایجایی',icon:'🧩',tagline:'کاشی‌ها را جابه‌جا کن تا چیدمان درست شود',mode:'once',awardOn:'win',
  rules:['کاشی‌ها را با جابه‌جایی به ترتیب هدف برسان.','فقط حرکات مجاز؛ مسیر از ابتدا بازپلی و بررسی می‌شود.','هرچه کمتر حرکت کنی، امتیاز بیشتر.'],
  difficulties:{easy:{label:'آسان',mult:1,n:3,scramble:20,timeLimitMs:90000,minDurationMs:8000},normal:{label:'متوسط',mult:1.4,n:3,scramble:40,timeLimitMs:120000,minDurationMs:10000},hard:{label:'سخت',mult:1.8,n:4,scramble:80,timeLimitMs:180000,minDurationMs:15000}}},
 word:{id:'word',name:'حدس کلمه',icon:'🔤',tagline:'از روی راهنما کلمهٔ فارسی را پیدا کن',mode:'once',awardOn:'win',
  rules:['با حروف فارسی کلمه را حدس بزن یا کلمه را کامل بنویس.','حدس‌های نادرست سهمیه دارند؛ سهمیه تمام شد = باخت.','حدس زدن حروف تکراری اثری ندارد.'],
  difficulties:{easy:{label:'آسان',mult:1,maxWrong:7,len:[3,5],timeLimitMs:90000,minDurationMs:5000},normal:{label:'متوسط',mult:1.4,maxWrong:6,len:[5,7],timeLimitMs:90000,minDurationMs:6000},hard:{label:'سخت',mult:1.8,maxWrong:5,len:[7,9],timeLimitMs:100000,minDurationMs:7000}}},
 logic:{id:'logic',name:'هوش و منطق',icon:'🧠',tagline:'رمز چهارخانه‌ای را با منطق کشف کن',mode:'once',awardOn:'win',
  rules:['یک رمز رنگی چهارخانه‌ای حدس بزن؛ بعد از هر تلاش بازخورد می‌گیری.','هر رنگ فقط یک‌بار در رمز هست.','کشف رمز قبل از سقف تلاش = برد.'],
  difficulties:{easy:{label:'آسان',mult:1,colors:6,len:4,maxTries:8,timeLimitMs:120000,minDurationMs:8000},normal:{label:'متوسط',mult:1.4,colors:6,len:4,maxTries:8,timeLimitMs:120000,minDurationMs:8000},hard:{label:'سخت',mult:1.8,colors:8,len:4,maxTries:7,timeLimitMs:110000,minDurationMs:8000}}},
 math:{id:'math',name:'مسابقهٔ ریاضی',icon:'➗',tagline:'سریع‌ترین محاسبه را بزن',mode:'once',awardOn:'win',
  rules:['مسائل را در زمان مقرر پاسخ بده؛ درصد قبولی لازم برای برد است.','پاسخ‌ها در سرور محاسبه و بررسی می‌شوند.','هرچه سریع‌تر و درست‌تر، امتیاز بیشتر.'],
  difficulties:{easy:{label:'آسان',mult:1,count:8,ops:['+','-'],max:30,pass:0.6,timeLimitMs:45000,minDurationMs:8000},normal:{label:'متوسط',mult:1.4,count:12,ops:['+','-','*'],max:12,pass:0.7,timeLimitMs:60000,minDurationMs:10000},hard:{label:'سخت',mult:1.8,count:15,ops:['+','-','*','/'],max:9,pass:0.75,timeLimitMs:60000,minDurationMs:12000}}},
 maze:{id:'maze',name:'مسیریابی',icon:'🌀',tagline:'راهی از هزارتو به پایان پیدا کن',mode:'once',awardOn:'win',
  rules:['از خانهٔ شروع به پایان برو؛ فقط راهروهای باز مجازند.','عبور از دیوار = باطل؛ مسیر از ابتدا بازپلی می‌شود.','نزدیک‌ترین مسیر به مسیر بهینه امتیاز بیشتر.'],
  difficulties:{easy:{label:'آسان',mult:1,size:7,timeLimitMs:60000,minDurationMs:6000},normal:{label:'متوسط',mult:1.4,size:9,timeLimitMs:90000,minDurationMs:8000},hard:{label:'سخت',mult:1.8,size:11,timeLimitMs:120000,minDurationMs:10000}}},
 pattern:{id:'pattern',name:'تشخیص الگو',icon:'🔍',tagline:'الگو را ادامه بده، تفاوت را پیدا کن',mode:'once',awardOn:'win',
  rules:['دو نوع سؤال: ادامهٔ الگوی عددی و یافتن خانهٔ متفاوت.','هر سؤال کلید نزد سرور دارد؛ درصد قبولی لازم است.','هرچه بیشتر درست، امتیاز بیشتر.'],
  difficulties:{easy:{label:'آسان',mult:1,count:5,pass:0.6,timeLimitMs:60000,minDurationMs:8000},normal:{label:'متوسط',mult:1.4,count:6,pass:0.67,timeLimitMs:70000,minDurationMs:9000},hard:{label:'سخت',mult:1.8,count:8,pass:0.75,timeLimitMs:80000,minDurationMs:10000}}},
 duel:{id:'duel',name:'دوئل دانشی',icon:'⚔️',tagline:'مسابقهٔ زنده با یک دانش‌آموز دیگر',mode:'duel',awardOn:'win',
  rules:['در صف بایست تا حریف پیدا شود (یا دوستت را مستقیم چالش بده).','هر دو روی یک مجموعه سؤال می‌سابقند؛ سریع‌تر و درست‌تر برنده است.','هر پاسخ حداقل ۱٫۵ ثانیه فاصله لازم دارد.'],
  difficulties:{normal:{label:'استاندارد',mult:1,timeLimitMs:90000,minDurationMs:10000}}},
 adventure:{id:'adventure',name:'ماجراجویی',icon:'🗺️',tagline:'مسیر چندمرحله‌ای با جان محدود',mode:'stages',awardOn:'win',
  rules:['هر مرحله یک چالش کوچک (ریاضی/الگو/کلمه/منطق) است.','هر پاسخ نادرست یک جان می‌گیرد؛ جان‌ها تمام شد = پایان ماجراجویی.','همهٔ مراحل را تمام کن تا برد و امتیاز کامل بگیری.'],
  difficulties:{easy:{label:'آسان',mult:1,stages:4,lives:3,timeLimitMs:240000,minDurationMs:30000},normal:{label:'متوسط',mult:1.4,stages:6,lives:3,timeLimitMs:300000,minDurationMs:40000},hard:{label:'سخت',mult:1.8,stages:8,lives:2,timeLimitMs:360000,minDurationMs:50000}}}
};
const GENERATE={memory:genMemory,reaction:genReaction,puzzle:genPuzzle,word:genWord,logic:genLogic,math:genMath,maze:genMaze,pattern:genPattern,adventure:genAdventure};
const VALIDATE={memory:valMemory,reaction:valReaction,puzzle:valPuzzle,word:valWord,logic:valLogic,math:valMath,maze:valMaze,pattern:valPattern};
const ADVENTURE_VALIDATE={math:valMath,pattern:valPattern,word:valWord,logic:valLogic};

function clientView(gameId,state){
 if(gameId==='memory'){
  const open=state.open||[],matched=state.matched||[],faces={};
  for(const i of [...matched,...open])faces[i]=state.deck[i];
  return {pairs:state.pairs,cardCount:state.deck.length,open,matched,faces,movesUsed:(state.moves||[]).length};
 }
 if(gameId==='reaction')return {rounds:state.rounds,windowMs:state.windowMs,targetMs:state.targetMs};
 if(gameId==='puzzle')return {n:state.n,initial:state.initial};
 if(gameId==='word'){
  const guesses=state.guesses||[],word=[...state.word],revealed=[],used=new Set();
  let wrong=0,solved=false;
  for(const g of guesses){
   used.add(g);
   if(word.includes(g))word.forEach((ch,i)=>{if(ch===g&&!revealed.includes(i))revealed.push(i);});
   else wrong++;
   if(wrong>state.maxWrong)break;
  }
  solved=word.every((ch,i)=>revealed.includes(i));
  const board=[...state.word].map((ch,i)=>revealed.includes(i)?ch:null);
  return {hint:state.hint,len:[...state.word].length,maxWrong:state.maxWrong,alphabet:FA_ALPHABET,guesses,revealed,board,wrongCount:wrong,solved};
 }
 if(gameId==='logic'){
  const tries=(state.tries||[]).map(t=>({code:t,hits:t.filter((v,i)=>v===state.secret[i]).length}));
  return {colors:state.colors,len:state.len,maxTries:state.maxTries,tries};
 }
 if(gameId==='math')return {problems:state.problems.map(p=>({a:p.a,b:p.b,op:p.op}))};
 if(gameId==='maze')return {size:state.size,open:state.open,start:state.start,end:state.end};
 if(gameId==='pattern')return {questions:state.questions.map(q=>q.type==='seq'?{type:'seq',seq:q.seq,options:q.options}:{type:'diff',row1:q.row1,row2:q.row2})};
 if(gameId==='adventure')return {stages:state.stages.map(s=>clientView(s.type,s)),lives:state.lives,total:state.stages.length,stagePoints:state.stagePoints};
 return state;
}
module.exports={GAMES,GENERATE,VALIDATE,ADVENTURE_VALIDATE,clientView,valAdventureStage,DUEL_BANK,FA_ALPHABET,shuffle,clamp};
