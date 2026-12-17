// M42 — concurrency bursts 10/50/100/250 + resource check
import fs from 'node:fs';
const FE='http://127.0.0.1:5173', API='http://127.0.0.1:8000';
const { execSync } = await import('node:child_process');
const rss = () => { try { return Math.round(Number(execSync("ps -o rss= -p $(pgrep -f 'node src/server.js' | head -1)").toString())/1024); } catch { return null; } };
const hit = async (url) => { const t=process.hrtime.bigint(); try { const r=await fetch(url,{signal:AbortSignal.timeout(20000)}); await r.arrayBuffer().catch(()=>{}); return {code:r.status, ms:Number(process.hrtime.bigint()-t)/1e6}; } catch(e){ return {code:'ERR', ms:-1}; } };
const pages=['/','/classes','/blog','/faq','/pricing'];
const apis=['/api/health','/api/blog','/api/promotions/home'];
const out={bursts:{}};
for (const N of [10,50,100,250]) {
  const before=rss(); const t0=Date.now();
  const jobs=[...Array(N)].map((_,i)=> hit(i%4===0 ? API+apis[i%apis.length] : FE+pages[i%pages.length]));
  const rs=await Promise.all(jobs);
  const wall=Date.now()-t0; const after=rss();
  const codes=rs.reduce((m,r)=>(m[r.code]=(m[r.code]||0)+1,m),{});
  const ms=rs.map(r=>r.ms).filter(x=>x>=0).sort((a,b)=>a-b);
  out.bursts[N]={wallMs:wall, codes, serverErr:codes[500]||0, p50:Math.round(ms[Math.floor(ms.length/2)]||0), p95:Math.round(ms[Math.floor(ms.length*0.95)]||0), rssBeforeMb:before, rssAfterMb:after};
  console.log(`burst ${N}: wall=${wall}ms codes=${JSON.stringify(codes)} p95=${out.bursts[N].p95}ms rss ${before}→${after}MB`);
  await new Promise(r=>setTimeout(r,1500));
}
// WAL + busy/lock evidence from backend log tail
const wal = execSync('ls -la /tmp/m42-data/*-wal 2>/dev/null || echo none').toString().trim();
out.wal=wal;
fs.writeFileSync('/tmp/m42-burst.json', JSON.stringify(out,null,1));
console.log('BURST DONE');
