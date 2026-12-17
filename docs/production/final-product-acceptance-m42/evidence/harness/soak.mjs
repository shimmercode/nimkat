// M42 — 30-minute sustained load + resource sampling (local only)
const FE='http://127.0.0.1:5173', API='http://127.0.0.1:8000';
const DURATION_MS = (Number(process.env.SOAK_MIN)||30)*60*1000;
const start=Date.now();
let stats={requests:0, ok:0, err5xx:0, errOther:0, lat:[]};
const samples=[];
function t(){return process.hrtime.bigint();}
async function hit(url){const s=t();try{const r=await fetch(url,{signal:AbortSignal.timeout(10000)});await r.arrayBuffer().catch(()=>{});const ms=Number(t()-s)/1e6;stats.requests++;if(r.status>=500)stats.err5xx++;else if(r.status>=400)stats.errOther++;else stats.ok++;if(stats.lat.length<5000)stats.lat.push(ms);}catch(e){stats.requests++;stats.errOther++;}}
const pages=['/','/classes','/classes/1','/blog','/faq','/pricing'];
const apis=['/api/health','/api/blog','/api/promotions/home'];
async function rssMB(pid){try{const {execSync}=await import('node:child_process');const o=execSync(`ps -o rss= -p ${pid}`).toString().trim();return Math.round(Number(o)/1024);}catch{return null;}}
// find pids
const {execSync}=await import('node:child_process');
const bePid=Number(execSync("pgrep -f 'node src/server.js' | head -1").toString().trim());
const fePid=Number(execSync("pgrep -f 'next-server' | head -1").toString().trim());
console.log('soak pids be/fe:',bePid,fePid);
let i=0;
while(Date.now()-start < DURATION_MS){
  const batch=[];
  // ~10 rps mixed: 6 pages + 4 apis per second-slice
  for(let k=0;k<6;k++) batch.push(hit(FE+pages[(i+k)%pages.length]));
  for(let k=0;k<4;k++) batch.push(hit(API+apis[(i+k)%apis.length]));
  await Promise.all(batch);
  i++;
  if(i%10===0){ // every ~10s sample
    const wal=execSync(`du -sk /tmp/m42-data/*-wal 2>/dev/null || echo 0`).toString().trim().split('\t')[0];
    samples.push({t:Math.round((Date.now()-start)/1000), be_rss:await rssMB(bePid), fe_rss:await rssMB(fePid), wal_kb:Number(wal)||0, reqs:stats.requests, e5:stats.err5xx});
  }
  await new Promise(r=>setTimeout(r,1000));
}
stats.lat.sort((a,b)=>a-b);
const p=(q)=>stats.lat[Math.min(stats.lat.length-1,Math.floor(stats.lat.length*q))]?Math.round(stats.lat[Math.min(stats.lat.length-1,Math.floor(stats.lat.length*q))]):0;
const out={durationMin:(Date.now()-start)/60000, ...stats, lat:{p50:p(0.5),p95:p(0.95),p99:p(0.99)}, latCount:stats.lat.length, samples};
delete out.lat; out.latency={p50:p(.5),p95:p(.95),p99:p(.99),n:stats.lat.length};
const fs=await import('node:fs'); fs.writeFileSync('/tmp/m42-soak.json',JSON.stringify(out,null,1));
console.log('SOAK DONE', JSON.stringify({reqs:stats.requests,ok:stats.ok,e5:stats.err5xx,e4:stats.errOther,p50:out.latency.p50,p95:out.latency.p95}));
