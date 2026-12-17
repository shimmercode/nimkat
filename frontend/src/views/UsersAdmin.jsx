'use client';
import {useEffect,useState} from 'react';
import PageAccess from '../components/PageAccess.jsx';
import {api} from '../api.js';
import {faNum} from '../utils/fa.js';

/* M43 (B-42-05): admin account enable/disable.
   Disabling revokes the user's live sessions server-side and blocks new logins; no record
   is deleted and no financial/learning data changes. Every action is audited by the backend. */
function Admin(){
  const [users,setUsers]=useState(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const load=async()=>{const r=await api('/admin/users');setUsers(r.users);};
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  async function toggle(u,next){
    const disabling=next==='disabled';
    const ok=window.confirm(disabling
      ? `حساب «${u.name||u.mobile}» غیرفعال شود؟ نشست‌های فعال او بی‌اعتبار و ورود جدید مسدود می‌شود؛ رکورد و سوابق حذف نمی‌شود.`
      : `حساب «${u.name||u.mobile}» دوباره فعال شود؟`);
    if(!ok)return;
    setBusy(true);setError('');setNotice('');
    try{
      await api(`/admin/users/${u.id}/status`,{method:'POST',body:{status:next}});
      await load();
      setNotice(disabling?'حساب غیرفعال شد؛ نشست‌های قبلی بی‌اعتبار شد و ورود جدید مسدود است.':'حساب فعال شد.');
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const roleLabel={student:'شاگرد',teacher:'استاد',parent:'والد',admin:'مدیر'};
  return <main className="container section">
    <header>
      <h1 className="t-h2">کاربران و دسترسی</h1>
      <p>فعال‌سازی و غیرفعال‌سازی حساب؛ بدون حذف رکورد و بدون تغییر سوابق مالی یا آموزشی. غیرفعال‌سازی نشست‌های قبلی را بی‌اعتبار و ورود جدید را مسدود می‌کند و در لاگ ممیزی ثبت می‌شود.</p>
    </header>
    {error&&<p role="alert" className="lc-alert">{error}</p>}
    {notice&&<p role="status" className="lc-notice">{notice}</p>}
    {!users?<p role="status">در حال دریافت…</p>:
      <div className="table-scroll">
        <table className="lc-table">
          <thead><tr><th>شناسه</th><th>نام</th><th>موبایل</th><th>نقش</th><th>وضعیت</th><th>ثبت‌نام</th><th>عملیات</th></tr></thead>
          <tbody>{users.map(u=><tr key={u.id}>
            <td>{faNum(u.id)}</td>
            <td>{u.name}</td>
            <td dir="ltr">{u.mobile}</td>
            <td>{roleLabel[u.role]||u.role}</td>
            <td>{u.status==='disabled'?<b className="lc-chip">غیرفعال</b>:<span>فعال</span>}</td>
            <td>{u.created_at?new Date(u.created_at+'Z').toLocaleDateString('fa-IR'):'—'}</td>
            <td><button type="button" className={u.status==='disabled'?'btn btn-primary btn-sm':'btn btn-outline btn-sm'} disabled={busy} onClick={()=>toggle(u,u.status==='disabled'?'active':'disabled')}>{u.status==='disabled'?'فعال‌سازی':'غیرفعال‌سازی'}</button></td>
          </tr>)}</tbody>
        </table>
      </div>}
  </main>;
}
export default function UsersAdmin(){return <PageAccess role="admin"><Admin/></PageAccess>;}
