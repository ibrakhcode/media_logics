'use client';
import { useEffect, useState } from 'react';
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui/primitives';
import { showConfirm, showErr } from '@/lib/admin-dialog';

function csrf(){ return document.cookie.split('; ').find(c=>c.startsWith('lm_csrf='))?.split('=')[1] || ''; }

export default function ProfilesPage(){
  const [rows,setRows]=useState<any[]>([]); const [msg,setMsg]=useState(''); const [form,setForm]=useState({name:'',rateLimit:'',sharedUsers:'1',sessionTimeout:'',idleTimeout:'',onLogin:'',onLogout:''});
  async function load(){ const r=await fetch('/api/profiles',{cache:'no-store'}); const d=await r.json(); if(d.ok) setRows(d.data); else setMsg(d.error||'Failed'); }
  useEffect(()=>{load()},[]);
  async function create(){ setMsg(''); try{ const body:any={name:form.name}; if(form.rateLimit) body.rateLimit=form.rateLimit; if(form.sharedUsers) body.sharedUsers=Number(form.sharedUsers); if(form.sessionTimeout) body.sessionTimeout=form.sessionTimeout; if(form.idleTimeout) body.idleTimeout=form.idleTimeout; if(form.onLogin) body.onLogin=form.onLogin; if(form.onLogout) body.onLogout=form.onLogout; const r=await fetch('/api/profiles',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':csrf()},body:JSON.stringify(body)}); const d=await r.json(); if(!r.ok||!d.ok) throw new Error(d.error||'Failed'); setForm({name:'',rateLimit:'',sharedUsers:'1',sessionTimeout:'',idleTimeout:'',onLogin:'',onLogout:''}); load(); }catch(e:any){setMsg(e.message)} }
  async function del(id:string){ const ok=await showConfirm('Delete this profile?','Delete profile','Delete','Cancel'); if(!ok) return; const r=await fetch(`/api/profiles/${id}`,{method:'DELETE',headers:{'x-csrf-token':csrf()}}); const d=await r.json(); if(!r.ok||d.ok===false) showErr(d.error||'Failed'); load(); }
  return <div className="space-y-4"><h1 className="text-2xl font-bold text-navy">Token Profiles</h1>
    <Card><CardHeader><CardTitle>Sample / Editable Profiles (RouterOS Hotspot User Profiles)</CardTitle></CardHeader><CardContent className="text-sm text-slate-600 space-y-1">
      <div>Examples: 1H (1h, 2M/1M, 1 device), 3H (3h, 3M/1M), 12H (12h, 5M/2M, 2), 24H (24h, 5M/2M, 2). Calendar validity vs cumulative online time must be configured explicitly (session-timeout, limits, scripts) per package definition.</div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Create Profile</CardTitle></CardHeader><CardContent className="grid gap-2 md:grid-cols-3">
      <Input placeholder="Name (e.g. LOGICS_24H)" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
      <Input placeholder="rate-limit (e.g. 5M/2M)" value={form.rateLimit} onChange={e=>setForm({...form,rateLimit:e.target.value})}/>
      <Input placeholder="shared-users" value={form.sharedUsers} onChange={e=>setForm({...form,sharedUsers:e.target.value})}/>
      <Input placeholder="session-timeout (e.g. 1d)" value={form.sessionTimeout} onChange={e=>setForm({...form,sessionTimeout:e.target.value})}/>
      <Input placeholder="idle-timeout" value={form.idleTimeout} onChange={e=>setForm({...form,idleTimeout:e.target.value})}/>
      <Input placeholder="on-login script (optional)" value={form.onLogin} onChange={e=>setForm({...form,onLogin:e.target.value})}/>
      <Input placeholder="on-logout script (optional)" value={form.onLogout} onChange={e=>setForm({...form,onLogout:e.target.value})}/>
      <div className="md:col-span-3"><Button onClick={create} disabled={!form.name}>Create on MikroTik</Button> {msg && <span className="ml-2 text-sm text-danger">{msg}</span>}</div>
    </CardContent></Card>
    <Card><CardHeader className="flex items-center justify-between"><CardTitle>Profiles</CardTitle><Button variant="secondary" onClick={load}>Refresh</Button></CardHeader><CardContent className="overflow-x-auto">
      <table className="w-full text-sm"><thead><tr className="text-left text-slate-500"><th className="p-2">Name</th><th>Rate Limit</th><th>Shared Users</th><th>Session Timeout</th><th>Idle</th><th>Actions</th></tr></thead><tbody>
        {rows.map((p:any)=><tr key={p['.id']||p.name} className="border-t"><td className="p-2">{p.name}</td><td>{p['rate-limit']||'-'}</td><td>{p['shared-users']||'-'}</td><td>{p['session-timeout']||'-'}</td><td>{p['idle-timeout']||'-'}</td><td className="py-2"><Button variant="danger" onClick={()=>del(p['.id'])}>Delete</Button></td></tr>)}
      </tbody></table>
    </CardContent></Card>
  </div>;
}
