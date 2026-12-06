import {test,expect} from '@playwright/test';
const baseURL=process.env.TEST_BASE_URL||'http://localhost:5173';

/* S8-UX-020 negative security tests — exercised through the REAL Next.js API proxy
   path (browser-side fetch semantics), not through any mock. Covers:
   - unauthorized Origin via proxy is rejected by the backend origin guard
   - same-origin requests still reach the backend
   - client-supplied X-Forwarded-Host is dropped by the proxy (set from Host only)
   - client-supplied XFF entries cannot rotate rate-limit buckets (edge-appended
     peer value is authoritative with TRUST_PROXY=1)
   - X-Real-IP is ignored by the backend identity logic
   - absence of forwarded headers falls back to socket identity (separate bucket)
   Direct-backend claims (loopback bind, external unreachability) are covered by the
   embedded start-render.cjs BIND_HOST=127.0.0.1 configuration and backend tests. */

const contact=(request:APIRequestContext,headers:Record<string,string>)=>request.post('/api/contact',{headers:{'content-type':'application/json',...headers},data:{name:'آزمون‌گر امنیت پراکسی',message:'پیام آزمون امنیتی هدرهای فوروارد پراکسی با متن کافی برای اعتبارسنجی'}});

test('unauthorized Origin through the real proxy is rejected; same-origin still reaches the backend',async({request})=>{
  const evil=await request.put('/api/club/profile',{headers:{'origin':'https://evil.example'},data:{}});
  expect(evil.status(),'client Origin must survive the proxy hop so the backend origin guard can reject it').toBe(403);
  const own=await request.put('/api/club/profile',{headers:{'origin':baseURL},data:{}});
  expect(own.status(),'same-origin must NOT be blocked by the origin guard (401 = origin ok, auth missing)').toBe(401);
});

test('client-supplied X-Forwarded-Host is dropped by the proxy; only the real Host is authoritative',async({request})=>{
  const spoofed=await request.put('/api/club/profile',{headers:{'origin':'https://evil.example','x-forwarded-host':'evil.example'},data:{}});
  expect(spoofed.status()).toBe(403);
});

test('rate-limit identity cannot be rotated by spoofed XFF/X-Real-IP through the proxy',async({request})=>{
  // Edge-shaped chain: client-supplied fakes first, trusted-edge-appended peer last (Render/Nginx behavior).
  for(let i=0;i<5;i++){
    const r=await contact(request,{'x-forwarded-for':`10.0.${i}.1, 198.51.100.77`});
    expect(r.status(),`submission ${i+1} with edge-appended peer`).toBe(200);
  }
  const rotated=(await contact(request,{'x-forwarded-for':'10.9.9.9, 10.8.8.8, 198.51.100.77'})).status();
  expect(rotated,'rotating ONLY client-supplied leftmost entries must not reset the bucket').toBe(429);
  const xri=(await contact(request,{'x-forwarded-for':'198.51.100.77','x-real-ip':'8.8.8.8'})).status();
  expect(xri,'spoofed X-Real-IP must not create a new bucket').toBe(429);
  const noHeaders=(await contact(request,{})).status();
  expect(noHeaders,'absence of forwarded headers → socket identity, a separate honest bucket').toBe(200);
});
