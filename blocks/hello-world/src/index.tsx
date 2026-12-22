import { useMemo, useState } from "react"
import ReactDOM from "react-dom/client"
import { NotionDataSource } from "@notionhq/custom-blocks/data-sources"
import { createPage } from "@notionhq/custom-blocks/pages"
import type { NotionPageData } from "@notionhq/custom-blocks/pages"
import { NotionCustomBlock, useQuerySubscription } from "@notionhq/custom-blocks/react"
import "@notionhq/custom-blocks/nds.css"
import "@notionhq/custom-blocks/scrollbars.css"
import "./index.css"

const BRAND = { name: "THE WAITLIST", monogram: "W", headline: "Something new\nis coming.", pitch: "Be first in line for what’s next." }
const PAGE = "https://app.notion.com/p/429528c500f18091b7c8ea206d7987d2"
const STORE = "waitlist-signup-v1"
function plain(t:{plainText?:string, text?:{content?:string}}) {return t.plainText ?? t.text?.content ?? ""}
function text(p:NotionPageData, key:string) { const v=p.getPropertyByKey(key); if(v?.type === "title") return (v.title ?? []).map(plain).join(""); if(v?.type === "rich_text") return (v.richText ?? []).map(plain).join(""); return "" }
function richText(content:string) { return { type:"text" as const, text:{content} } }
function readSaved() { try {return localStorage.getItem(STORE) || ""} catch {return ""} }
function save(id:string) {try {localStorage.setItem(STORE,id)} catch { /* storage not available */ }}
function makeCode() { const bytes = new Uint8Array(5); crypto.getRandomValues(bytes); return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").toUpperCase() }
const source = NotionDataSource.fromKey("signups")
function App(){const state=useQuerySubscription(source.createQuery(),{limit:999}); const items=state.status === "success" ? state.items : []; const isLoading=state.status === "loading"; const error=state.status === "error" ? state.error : undefined; const hasMore=state.status === "success" && state.hasMore; const [saved,setSaved]=useState(readSaved); const [showJoined,setShowJoined]=useState(false); const [optimistic,setOptimistic]=useState<{id:string,code:string}|null>(null);const [screen,setScreen]=useState<"join"|"admin">("join");const [email,setEmail]=useState("");const [referral,setReferral]=useState("");const [showRef,setShowRef]=useState(false);const [err,setErr]=useState("");const [busy,setBusy]=useState(false);const [copied,setCopied]=useState("");const [search,setSearch]=useState("");const [sort,setSort]=useState("rank");const [csvText,setCsvText]=useState("");
  const rows=useMemo(()=>{const basic=items.map(({page,data})=>({id:page.target.pageId,email:text(data,"email"),code:text(data,"code"),referred:text(data,"referred"),joined:data.createdTime || ""}));const counts=new Map<string,number>();basic.forEach(r=>{if(r.referred)counts.set(r.referred,(counts.get(r.referred)||0)+1)});return basic.map(r=>({...r,refs:counts.get(r.code)||0})).sort((a,b)=>b.refs-a.refs || a.joined.localeCompare(b.joined) || a.id.localeCompare(b.id)).map((r,i)=>({...r,rank:i+1}))},[items]);
  const mine=rows.find(r=>r.id===saved);const myCode=mine?.code || (optimistic?.id===saved?optimistic.code:"");
  const displayed=useMemo(()=>rows.filter(r=>r.email.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>sort==="date"?b.joined.localeCompare(a.joined):sort==="referrals"?b.refs-a.refs||a.rank-b.rank:a.rank-b.rank),[rows,search,sort]);
  async function copy(s:string,key:string){try{await navigator.clipboard.writeText(s);setCopied(key);setTimeout(()=>setCopied(""),2200)}catch{setErr("Copy wasn’t available. Select and copy the text instead.")}}
  async function join(){if(busy||isLoading||error)return;const normalized=email.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)){setErr("Enter a valid email address to join.");return} if(rows.some(r=>r.email.trim().toLowerCase()===normalized)){setErr("This email is already on the list.");return} const ref=referral.trim().toUpperCase();setBusy(true);setErr("");try {const existing=await new Promise<boolean>((resolve,reject)=>{let stop=()=>{}; stop=source.createQuery({filter:{key:"email",title:{equals:normalized}}}).subscribe({limit:1,onSnapshot:snapshot=>{if(snapshot.status === "loading")return;stop();if(snapshot.status === "error")reject(new Error(snapshot.error.message));else resolve(snapshot.items.length>0)},onError:e=>{stop();reject(new Error(e.message))}})});if(existing){setErr("This email is already on the list.");return} if(ref && !rows.some(r=>r.code===ref)){setErr("That referral code wasn’t found. Check it or leave it blank.");return}const code=makeCode();const result=await createPage({parent:{type:"data_source_key",dataSourceKey:"signups"},properties:{email:{type:"title",title:[richText(normalized)]},code:{type:"rich_text",richText:[richText(code)]},referred:{type:"rich_text",richText:ref?[richText(ref)]:[]}}});if(result.status==="error")throw new Error(result.error.message);save(result.page.target.pageId);setSaved(result.page.target.pageId);setOptimistic({id:result.page.target.pageId,code});setShowJoined(true);setEmail("")}catch(e){setErr(e instanceof Error?e.message:"Unable to save your signup. Check your access and try again.")}finally{setBusy(false)}}
  function csv(){const lines=[["Email","Joined","Referrals","Rank","Referral code","Referred by"],...displayed.map(r=>[r.email,r.joined,String(r.refs),String(r.rank),r.code,r.referred])];setCsvText(lines.map(row=>row.map(x=>'"'+(/^[=+@\-\t\r]/.test(x)?"'"+x:x).replace(/"/g,'""')+'"').join(",")).join("\n"))}
  const count=isLoading?"Loading…":hasMore?"999+ people waiting":`${rows.length} ${rows.length===1?"person":"people"} waiting`
  if(screen==="admin") return <main className="page wide">
    <div className="topbar"><button className="ghost" onClick={()=>{setErr("");setScreen("join")}}>← Back to signup</button></div>
    <h1 className="title">Waitlist overview</h1>
    <p className="desc">Everyone who’s raised their hand. Ranked by referrals, then by join date.</p>
    <div className="stats">
      <div className="stat"><span className="stat-label">People waiting</span><strong>{hasMore?"999+":rows.length}</strong></div>
      <div className="stat"><span className="stat-label">Joined by referral</span><strong>{rows.filter(r=>r.referred).length}</strong></div>
    </div>
    <div className="toolbar">
      <input className="field search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by email" aria-label="Search email"/>
      <select className="field" value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort signups"><option value="rank">Sort by rank</option><option value="referrals">Sort by referrals</option><option value="date">Sort by newest</option></select>
      <button className="ghost bordered" onClick={csv}>Export CSV</button>
    </div>
    {csvText&&<div className="csv-panel"><label htmlFor="csv-output" className="label">CSV export · select and copy</label><textarea id="csv-output" className="field" readOnly value={csvText} onFocus={e=>e.currentTarget.select()}/><div className="row-actions"><button className="primary" data-theme="blue" onClick={()=>void copy(csvText,"csv")}>{copied==="csv"?"Copied":"Copy CSV"}</button><button className="ghost" onClick={()=>setCsvText("")}>Close</button></div></div>}
    {hasMore&&<p className="note warn" data-content-theme="orange">Showing up to 999 records. Counts and ranks may be incomplete.</p>}
    <div className="table-wrap"><table><thead><tr><th className="num">Rank</th><th>Email</th><th>Joined</th><th className="num">Referrals</th><th>Code</th></tr></thead><tbody>{displayed.map(r=><tr key={r.id}><td className="num muted">{hasMore?"—":r.rank}</td><td>{r.email}</td><td className="muted">{r.joined?new Date(r.joined).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}):"—"}</td><td className="num">{r.refs>0?<span className="pill" data-bg-theme="green" data-content-theme="green">{r.refs}</span>:<span className="muted">0</span>}</td><td>{r.code?<code>{r.code}</code>:<span className="muted">—</span>}</td></tr>)}</tbody></table>{!displayed.length&&<div className="empty">{isLoading?"Loading…":search?"No matching signups.":"No signups yet."}</div>}</div>
    <p className="note">Access to signups is controlled by Notion database permissions.</p>
    {err&&<p className="note error" role="alert" data-content-theme="red">{err}</p>}
    {error&&<p className="note error" data-content-theme="red">Can’t access signups. Check your Notion database permissions.</p>}
  </main>
  return <main className="page">
    <div className="topbar"><span className="count"><span className="dot" data-content-theme="green"/>{count}</span><button className="ghost" onClick={()=>{setErr("");setScreen("admin")}}>Manage waitlist</button></div>
    <h1 className="title">{BRAND.headline.replace("\n"," ")}</h1>
    <p className="desc">{BRAND.pitch} Join the waitlist and we’ll let you know when it’s ready.</p>
    {showJoined && saved && myCode ? <div className="callout" data-bg-theme="green" data-content-theme="green">
      <div className="callout-icon">✓</div>
      <div className="callout-body">
        <div className="callout-title">You’re on the list</div>
        <div className="props">
          <div className="prop"><span className="prop-label">Position</span><span className="prop-value rank">{hasMore?"—":mine?`#${mine.rank}`:"—"}</span></div>
          <div className="prop-hint">{hasMore?"Position unavailable for lists over 999 people.":mine?"Your current position in line. Refer friends to move up.":"Your position will appear shortly."}</div>
          <div className="prop"><span className="prop-label">Referral code</span><span className="prop-value copy-row"><input className="field mono" readOnly aria-label="Your referral code" value={myCode}/><button className="primary" data-theme="blue" onClick={()=>copy(`${PAGE}\nReferral code: ${myCode}`,"ref")}>{copied==="ref"?"Copied":"Copy invite"}</button></span></div>
        </div>
        <p className="hint">Share your invite and ask friends to enter your code when they join.</p>
        <button className="ghost" onClick={()=>{save("");setSaved("");setOptimistic(null);setShowJoined(false)}}>Use another email</button>
      </div>
    </div> : <div className="form">
      <label htmlFor="email" className="label">Email</label>
      <div className="input-row"><input id="email" className="field" type="email" value={email} onChange={e=>{setEmail(e.target.value);setErr("")}} onBlur={()=>{if(email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))setErr("Enter a valid email address to join.")}} placeholder="you@example.com" onKeyDown={e=>{if(e.key==="Enter")void join()}}/><button className="primary" data-theme="blue" disabled={busy||isLoading||!!error} onClick={()=>void join()}>{busy?"Joining…":"Join the waitlist"}</button></div>
      <button className="ghost subtle" onClick={()=>setShowRef(!showRef)} aria-expanded={showRef}><span className="caret">{showRef?"−":"+"}</span> Have a referral code?</button>
      {showRef&&<div className="ref-field"><label htmlFor="ref" className="label">Referral code</label><input id="ref" className="field mono" value={referral} onChange={e=>setReferral(e.target.value)} placeholder="Enter code"/></div>}
      <p className="hint">No noise. Just the good stuff when it’s ready.</p>
      {saved && myCode && <button className="ghost" onClick={()=>{setErr("");setShowJoined(true)}}>View your spot →</button>}
    </div>}
    {err&&<p className="note error" role="alert" data-content-theme="red">{err}</p>}
    {error&&<p className="note error" role="alert" data-content-theme="red">Can’t access signups. Check your Notion database permissions.</p>}
  </main>
}
const root=document.getElementById("root");if(!root)throw new Error("Missing root");ReactDOM.createRoot(root).render(<NotionCustomBlock><App/></NotionCustomBlock>)
