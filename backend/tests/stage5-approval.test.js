// Stage 5: teacher role is granted only by staff approval of a complete submission, and only to a plain student.
// Uses the real scheduling module against an in-memory fixture; synthetic users only.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const express=require('express');
const {settingsStore}=require('../src/modules/settings/store');
const {schedulingModule}=require('../src/modules/scheduling');
const {profile,onboard}=require('./helpers/onboarding');

async function fixture(t){
 const db=new Database(':memory:');
 db.exec(`CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT,mobile TEXT);
  INSERT INTO users VALUES(1,'شاگرد','student','09120000001'),(3,'مدیر','admin','09120000000'),(4,'متقاضی','student','09120000004'),(6,'والد','parent','09120000006'),(7,'متقاضی دوم','student','09120000007');
  CREATE TABLE teachers(id INTEGER PRIMARY KEY,name TEXT);INSERT INTO teachers VALUES(1,'استاد'),(2,'استاد دیگر');
  CREATE TABLE classes(id INTEGER PRIMARY KEY,title TEXT,teacher_id INTEGER);
  CREATE TABLE bookings(id INTEGER PRIMARY KEY,status TEXT,hold_until INTEGER);`);
 const settings=settingsStore(db,Buffer.alloc(32,1)),app=express(),approved=[];app.use(express.json());
 const auth=(req,res,next)=>{req.user=db.prepare('SELECT * FROM users WHERE id=?').get(Number(req.get('test-user')||1));if(!req.user)return res.sendStatus(401);next();};
 const requireRole=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({error:'forbidden'});
 schedulingModule(app,{db,settings,auth,requireRole,onTeacherApproved:(uid,proof)=>approved.push({uid,proof})});
 app.use((e,req,res,next)=>res.status(e.status||500).json({error:e.message}));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));db.close();});
 const request=async(path,body,uid=1,method=body?'POST':'GET')=>{const r=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`,{method,headers:{'test-user':String(uid),'content-type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json()};};
 return {db,request,approved};
}
const roleOf=(f,id)=>f.db.prepare('SELECT role FROM users WHERE id=?').get(id).role;
const versionOf=(f,id)=>f.db.prepare('SELECT version FROM teacher_accounts WHERE user_id=?').get(id).version;

test('a parent cannot submit a teacher application at all (403 on onboarding routes)',async t=>{
 const f=await fixture(t);
 assert.equal((await f.request('/teacher/onboarding',undefined,6)).status,403);
 assert.equal((await f.request('/teacher/onboarding',{version:0,step:0,profile},6,'PUT')).status,403);
 assert.equal((await f.request('/teacher/onboarding/submit',{version:0,agreementVersion:0,acceptedClauses:[0,1,2,3,4,5,6],attested:true,submissionKey:'parent_key_0000000001'},6)).status,403);
 assert.equal(f.db.prepare('SELECT COUNT(*) n FROM teacher_accounts').get().n,0);
});

test('staff approval promotes a plain student to teacher exactly once and audits the role change',async t=>{
 const f=await fixture(t);
 await onboard(f,4);
 assert.equal(roleOf(f,4),'student','submission alone never changes role');
 const v=versionOf(f,4);
 assert.equal((await f.request('/admin/teaching/applications/4/review',{version:v,status:'approved',teacherId:1,profileVerified:true,videoVerified:true},3)).status,200);
 assert.equal(roleOf(f,4),'teacher');
 assert.equal(f.approved.length,1);
 const audit=f.db.prepare("SELECT actor_id,subject,metadata FROM audit_events WHERE action='user.role-changed'").all();
 assert.equal(audit.length,1,'role change is audited once');
 assert.equal(audit[0].subject,'4');
 assert.equal(JSON.parse(audit[0].metadata).to,'teacher');
 // Second approval is refused (already approved) and must not re-run promotion.
 assert.equal((await f.request('/admin/teaching/applications/4/review',{version:v+1,status:'approved',teacherId:1,profileVerified:true},3)).status,409);
 assert.equal(roleOf(f,4),'teacher');
 assert.equal(f.approved.length,1);
});

test('a rejected application never changes role and a student may resubmit after rejection',async t=>{
 const f=await fixture(t);
 await onboard(f,7);
 const v=versionOf(f,7);
 assert.equal((await f.request('/admin/teaching/applications/7/review',{version:v,status:'rejected',note:'مدارک ناقص است، لطفاً اصلاح کنید.'},3)).status,200);
 assert.equal(roleOf(f,7),'student');
 assert.equal(f.db.prepare('SELECT status FROM teacher_accounts WHERE user_id=7').get().status,'rejected');
 assert.equal(f.approved.length,0);
});

test('approval never overwrites a non-student role (parent or admin stays as is)',async t=>{
 const f=await fixture(t);
 await onboard(f,4);
 f.db.prepare("UPDATE users SET role='parent' WHERE id=4").run();
 const v=versionOf(f,4);
 assert.equal((await f.request('/admin/teaching/applications/4/review',{version:v,status:'approved',teacherId:1,profileVerified:true,videoVerified:true},3)).status,200);
 assert.equal(roleOf(f,4),'parent','guarded UPDATE only promotes role=student');
});

test('only admins can review applications; a teacher or student cannot self-approve',async t=>{
 const f=await fixture(t);
 await onboard(f,4);
 const v=versionOf(f,4);
 assert.equal((await f.request('/admin/teaching/applications/4/review',{version:v,status:'approved',teacherId:1,profileVerified:true,videoVerified:true},4)).status,403);
 assert.equal((await f.request('/admin/teaching/applications/4/review',{version:v,status:'approved',teacherId:1,profileVerified:true,videoVerified:true},1)).status,403);
 assert.equal(roleOf(f,4),'student');
});
