/* Same-origin cookie API client. Session credentials are never stored in JS storage. */
let refreshPending = null;
let sessionRevision = 0;
const csrfToken = () => {
  if (typeof document === 'undefined') return '';
  const part = document.cookie.split('; ').filter((value) => value.startsWith('nk_csrf=')).at(-1);
  try { return part ? decodeURIComponent(part.slice('nk_csrf='.length)) : ''; } catch { return ''; }
};
const request = (path, options = {}) => fetch(`/api${path}`, {
  ...options,
  credentials: 'same-origin',
  headers: {
    'Content-Type': 'application/json',
    ...(csrfToken() ? { 'X-CSRF-Token': csrfToken() } : {}),
    ...(options.headers || {}),
  },
});
async function refreshSession() {
  if (!refreshPending) {
    const refresh = async () => {
      if(mutationPending)await mutationPending.catch(()=>{});
      // Another tab may already have rotated cookies while we waited for the lock.
      const me = await request('/auth/me');
      if (me.ok && (await me.json()).user) return true;
      const response = await request('/auth/refresh', { method: 'POST' });
      if (response.status >= 500) throw new Error('ارتباط با سرور نشست موقتاً برقرار نیست؛ دوباره تلاش کنید.');
      const ok = response.ok;
      if (ok) inFlightGets.clear(); // هویت چرخید؛ GETهای هم‌زمانِ نشست قبلی دیگر معتبر نیستند.
      return ok;
    };
    refreshPending = (typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('nimkat-session-refresh', refresh)
      : refresh()).finally(() => { refreshPending = null; });
  }
  return refreshPending;
}
/* ممیزی نهایی (بند ۳ چک‌لیست): حذف درخواست‌های GET تکراری هم‌زمان.
   چند کامپوننت یک صفحه گاهی همان endpoint را هم‌زمان می‌خواهند (panel/overview،
   teacher reviews، blog). فقط GETهای هم‌زمان یکی می‌شوند؛ پاسخ برای هر caller
   با structuredClone کپی می‌شود تا اشتراک object اثر جانبی نداشته باشد. */
const inFlightGets=new Map();
async function performApi(path, { method = 'GET', body, headers, raw = false, responseType = 'json', signal } = {}) {
  const started = sessionRevision;
  /* ممیزی نهایی (بند ۱۳ چک‌لیست): سقف ۴۵ ثانیه برای درخواست‌های JSON تا اسپینر تا ابد معلق نماند.
     جریان‌های SSE (Chat/Club) از EventSource جدا استفاده می‌کنند و مشمول این سقف نیستند؛
     callerِی که signal خودش می‌دهد (مثلاً لغو کاربر) همان را دارد. سقف < headersTimeout بک‌اند (۶۶ ثانیه). */
  const options = { method, headers, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) };
  if (signal !== undefined) options.signal = signal;
  else if (typeof AbortSignal?.timeout === 'function') options.signal = AbortSignal.timeout(45000);
  let res;
  try {
    res = await request(path, options);
  } catch (err) {
    // caller-managed signal (user cancel / component abort) keeps its own error identity.
    if (signal !== undefined) throw err;
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw Object.assign(new Error('پاسخ سرور بیش از حد طول کشید؛ اتصال را بررسی و دوباره تلاش کنید.'), { status: 0, code: 'timeout' });
    }
    // قطع شبکه (offline / DNS / reset): پیام خام مرورگر به کاربر نمی‌رسد؛ پیام فارسیِ وضعیت‌دار جای آن می‌نشیند.
    throw Object.assign(new Error('ارتباط با سرور برقرار نشد؛ اتصال اینترنت را بررسی و دوباره تلاش کنید.'), { status: 0, code: 'network' });
  }
  if (res.status === 401 && !path.startsWith('/support/guest') && (!path.startsWith('/auth/') || path === '/auth/me' || path === '/auth/logout-all')) {
    if (await refreshSession()) res = await request(path, options);
    else if (started === sessionRevision && typeof window !== 'undefined') window.dispatchEvent(new Event('nimkat:session-ended'));
  }
  if(res.ok&&responseType==='blob')return res.blob();
  const data = await res.json().catch(() => ({error:res.status>=500?'ارتباط با سرویس موقتاً برقرار نیست؛ دوباره تلاش کنید.':'پاسخ سرور قابل پردازش نیست؛ صفحه را تازه کنید.'}));
  if (!res.ok) {
    const error = new Error(data.error || 'خطای ناشناخته');
    error.status = res.status;
    error.code = data.code;
    throw error;
  }
  if (['/auth/otp/verify', '/auth/logout', '/auth/logout-all'].includes(path)) {
    /* ممیزی نهایی (بند ۳ چک‌لیست – اصلاح): تغییر هویت نشست یعنی هر GET هم‌زمانِ در جریان
       (مثل /auth/me بوت‌استرپ مهمان) پاسخش برای هویت جدید باطل است؛ caller بعدی باید
       درخواست تازه بزند، نه اینکه به نتیجهٔ نشست قبلی join کند. */
    sessionRevision++;
    inFlightGets.clear();
  }
  return data;
}

// Serialize login/logout with credential rotation. A delayed refresh response must not
// clear cookies that a newer OTP verification has just created (also across tabs).
let mutationPending=null;
export async function api(path,options={}) {
  if(!['/auth/otp/verify','/auth/logout'].includes(path)){
    const method=(options.method||'GET').toUpperCase();
    if(method==='GET'&&options.body===undefined&&typeof window!=='undefined'){
      const key=path;
      const pending=inFlightGets.get(key);
      if(pending)return pending.then((d)=>structuredClone(d)).catch((e)=>{throw (e.status?Object.assign(new Error(e.message),{status:e.status,code:e.code}):e);});
      const p=performApi(path,options).finally(()=>inFlightGets.delete(key));
      inFlightGets.set(key,p);
      return p.then((d)=>structuredClone(d));
    }
    return performApi(path,options);
  }
  sessionRevision++;
  const change=()=>performApi(path,options);
  // refreshPending can itself be waiting on the Web Lock: await it BEFORE taking it.
  if(refreshPending)await refreshPending.catch(()=>{});
  if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request('nimkat-session-refresh',()=>performApi(path,options));
  const previous=mutationPending;
  const pending=(async()=>{if(previous)await previous.catch(()=>{});return change();})();
  mutationPending=pending;
  try{return await pending;}finally{if(mutationPending===pending)mutationPending=null;}
}
