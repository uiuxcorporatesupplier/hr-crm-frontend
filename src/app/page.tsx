'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Users, CalendarCheck, ChartNoAxesCombined, Wallet, Briefcase, Target, ArrowUpRight, ArrowDown, Menu, Layers, ShieldCheck, FileText, ImageIcon, Sheet, LayoutDashboard } from 'lucide-react';
import { COMPANY_NAME, DEFAULT_LOGO } from '@/lib/brand';
import { getBranding } from '@/services/api';
import s from './home.module.css';
import { useAppSelector } from '@/store/store';
import { FullPage } from '@/components/layout/FullPage';
import { lastModule, useSessionState } from '@/context/SessionContext';

export default function Home() {
  const { status, session } = useSessionState();
  const router = useRouter();
  const saved = useAppSelector(s => s.preferences.module);
  useEffect(() => {
    if (status === 'ready' && session) {
      const m = lastModule(saved, (['hrms', 'crm'] as const).filter((x) => session.user.permissions.includes(`${x}.access`)));
      router.replace(m ? `/${m}/dashboard` : '/profile');
    }
  }, [status, session, saved, router]);
  return status === 'ready' || status === 'error' ? <FullPage /> : <Landing />;
}

const links=['Home','Overview','HRMS','CRM','Features','Security'];
const icons=[Users, CalendarCheck, Wallet, ChartNoAxesCombined, Briefcase, Target];
const groups=[
 [['People','Employee management','Departments & designations','Recruitment','Onboarding & offboarding','Employee performance'],
 ['Time & pay','Attendance management','Leave management','Holiday management','Payroll management','Expenses & reimbursements'],
 ['Operations','HRMS dashboard','Employee tasks','Company assets','Company announcements','HR reports & analytics']],
 [['Relationships','CRM dashboard','Lead management','Contact management','Customer management','Activities & follow-ups'],
 ['Sales','Deals & sales pipeline','Products & services','Quotations','Sales targets & achievements','CRM reports & analytics'],
 ['Delivery','Invoices','Payment tracking','Client projects','Support & complaints','Contracts & renewals']]
];
function Bars({sales=false}){
 return <div className={s.bars} aria-hidden>{(sales?[32,51,39,68,59,78,95]:[58,72,65,89,80,93,69]).map((v,i)=><div key={i}><i style={{height:v+'%',animationDelay:i*70+'ms'}}/>{(sales?'Jan Feb Mar Apr May Jun Jul':'Mon Tue Wed Thu Fri Sat Sun').split(' ')[i]}</div>)}</div>
}
function Line(){
 return <svg viewBox="0 0 300 100" width="100%" aria-hidden><path fill="currentColor" opacity=".09" d="M0 82 Q25 80 40 58 T80 60 T130 45 T180 40 T220 26 T260 25 L300 4 V100 H0Z"/><path fill="none" stroke="currentColor" strokeWidth="3" d="M0 82 Q25 80 40 58 T80 60 T130 45 T180 40 T220 26 T260 25 L300 4"/></svg>
}
function Dashboard({mode=0,toggle}:{mode?:number;toggle?:(n:number)=>void}){
 const sales=mode===1;
 return <div className={s.frame} data-sales={sales}>
 <div className={s.screen}>
 <div className={s.top}><strong><LayoutDashboard size={16}/> {sales?'Sales':'People'} overview</strong>
 {toggle&&<div>{['HRMS','CRM'].map((x,i)=><button key={x} aria-pressed={mode===i} onClick={()=>toggle(i)}>{x}</button>)}</div>}<span>Demo workspace</span></div>
 <div className={s.body}>
 {!toggle&&<aside>{(sales?['Dashboard','Leads','Customers','Deals','Reports']:['Dashboard','Employees','Attendance','Leave','Payroll']).map(x=><p key={x}>{x}</p>)}</aside>}
 <div className={s.stats}>
 {(sales?['Total leads|320','Customers|146','Opportunities|48','Payments received|₹8.2L']:['Employees|248','Attendance|94%','Open tasks|32','Customers|146']).map((x,i)=>{const Icon=icons[i]!;return <div key={x}><Icon size={18}/>{x.split('|')[0]}<b>{x.split('|')[1]}</b></div>})}
 <div className={s.chart}><strong>{sales?'Monthly sales':'Weekly attendance'}</strong><Bars sales={sales}/></div>
 <div className={s.chart}><strong>{sales?'Customer growth':'Sales performance'}</strong><b>{sales?'146':'₹4.8L'}</b><Line/></div>
 {(sales?['Recent deals|Orbit · Proposal','Follow-ups|Call North · 2 pm','Activity|Quote sent','Payments|₹32k pending']:['Employees|Mira · Design','Leave requests|3 pending','Payroll|₹12L approved','Recent activity|6 tasks done']).map(x=><div key={x}><strong>{x.split('|')[0]}</strong><p>{x.split('|')[1]}</p></div>)}
 </div></div></div></div>
}
const stages=['New lead','Contacted','Qualified','Proposal','Negotiation','Won'];
function Landing(){
 const [brand,setBrand]=useState<{companyName:string;logo:string|null}>({companyName:COMPANY_NAME,logo:null});
 const [menu,setMenu]=useState(false),[active,setActive]=useState('Home'),[mode,setMode]=useState(0),[hero,setHero]=useState(0),[stage,setStage]=useState(0);
 useEffect(()=>{
 const controller=new AbortController();
 void getBranding(controller.signal).then(setBrand,()=>{});
 const sections=Array.from(document.querySelectorAll('main section'));
 const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)e.target.setAttribute('data-visible','')}))
 sections.forEach(el=>observer.observe(el));
 const track=()=>setActive(links.filter(x=>(document.getElementById(x)?.getBoundingClientRect().top??Infinity)<160).sort((a,b)=>document.getElementById(b)!.offsetTop-document.getElementById(a)!.offsetTop)[0]??'Home');
 track();window.addEventListener('scroll',track);
 return ()=>{controller.abort();observer.disconnect();window.removeEventListener('scroll',track)}
 },[]);
 const logo=<a href="#Home" className={s.logo}><img width="38" height="38" alt="" src={brand.logo||DEFAULT_LOGO}/>{brand.companyName}</a>;
 const access=<a className={s.primary} href="/login">Access Workspace <ArrowUpRight size={19}/></a>;
 const nav=links.map(x=><a key={x} href={'#'+x} aria-current={active===x?'location':undefined} onClick={()=>setMenu(false)}>{x}</a>);
 function showcase(n:number){
 const name=n?'CRM':'HRMS';
 return <div data-sales={!!n}><section id={name}><small>{name} · 15 modules</small><h2>{n?'From first contact to renewal.':'From a new hire to payday.'}</h2>
 <div className={s.cards}>{groups[n]!.map(([title,...items],i)=>{const Icon=icons[i+n*3]!;return <article key={title}><Icon/><h3>{title}</h3>{items.map(x=><p key={x}>{x}</p>)}</article>})}</div></section>
 <section className={s.show}><small>{name} dashboard</small><h2>{n?'See where sales are heading.':'See who’s in today.'}</h2><Dashboard mode={n}/><b className={s.float}>{n?'12 deals won':'233 checked in'}</b></section></div>
 }
 return <main className={s.page} id="Home">
 <header>{logo}<nav data-open={menu}>{nav}</nav><a className={s.primary} href="/login">Sign In <ArrowUpRight size={17}/></a><button className={s.menu} aria-label="Toggle navigation" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Menu/></button></header>
 <section className={s.hero} onPointerMove={e=>e.currentTarget.style.setProperty('--x',e.clientX+'px')}>
 <div className={s.orbit}>{icons.map((Icon,i)=><span key={i}><Icon size={30}/></span>)}</div>
 <small><Layers size={16}/> Your Connected Company Workspace</small>
 <h1>Manage Your <em>People.</em><br/>Grow Your <em>Business.</em></h1>
 <p>One powerful workspace for managing employees, attendance, payroll, customers, sales, projects and everyday company operations.</p>
 <div className={s.actions}>{access}<a href="#Features">Explore Features <ArrowDown size={17}/></a></div>
 <div className={s.preview}><Dashboard mode={hero} toggle={setHero}/><div className={s.phone} aria-hidden>9:41 <b>•••</b><h3>My workspace</h3><p>Today’s attendance</p><strong>08h 24m</strong><Bars/><p>My tasks · 4 remaining</p></div></div>
 </section>
 <section className={s.strip}>{['15 HRMS modules','15 CRM modules','8 shared modules','3 user roles','One connected workspace'].map((x,i)=>{const Icon=icons[i]!;return <span key={x}><Icon size={19}/>{x}</span>})}</section>
 <section id="Overview"><h2>Everything Your Company<br/> Needs, <em>Connected.</em></h2><p>Plan the week with HR, check a customer’s latest quote and see who owns the next project task, all with one sign-in.</p></section>
 <section data-sales={!!mode} className={s.split}><div><div className={s.actions}>{['HRMS','CRM'].map((x,i)=><button key={x} aria-pressed={mode===i} onClick={()=>setMode(i)}>{x}</button>)}</div><h2>{mode?'Follow every deal.':'Plan for your team.'}</h2><p>{mode?'Review leads, schedule follow-ups and track invoices.':'Track attendance, review leave requests and prepare payroll.'}</p><a href={mode?'#CRM':'#HRMS'}>Explore {mode?'CRM':'HRMS'} ↗</a></div><Dashboard key={mode} mode={mode}/></section>
 <section id="Features"><small>Features</small><h2>Inside your workspace</h2>
 <div className={s.grid}>
 <article className={s.person}><h3>Employee management</h3><p>Keep profiles and roles together.</p><b>Mira Shah · Designer</b></article>
 <article className={s.team}><h3>Team collaboration</h3><p>MK · AS · RJ &nbsp; 6 assigned tasks</p></article>
 <article><h3>Smart attendance</h3><p>94% present</p><b>09:00 in &nbsp; 17:24 out</b></article>
 <article><h3>Sales tracking</h3><p>Won deals this month</p><Line/></article>
 <article><h3>Project management</h3><p>Office launch · 75% complete</p><progress value="75" max="100"/><div className={s.board}><b>To do<br/>Brief</b><b>Doing<br/>Design</b><b>Done<br/>Research</b></div></article>
 <article><h3>Reports & analytics</h3><Bars/></article></div></section>
 {showcase(0)}
 <section className={s.split} id="import"><div><small>Attendance import</small><h2>Upload Attendance. Simplify Your Workflow.</h2><p>Review extracted rows, correct mismatches and choose how to handle duplicates before saving.</p></div>
 <article><FileText/> PDF &nbsp; <Sheet/> CSV &nbsp; <ImageIcon/> Image<h3>Attendance sheet · Demo</h3><div className={s.load}>Upload → Extract → Validate → Preview → Save</div><p>Mira Shah　09:00　17:24　✓ Valid</p><p>Sam Rao　09:20　18:10　✓ Valid</p><b>Confirm & save · 2 rows</b></article></section>
 <section className={s.split}><article><h3>Employee directory</h3><p>AS　Asha Sen · Sales · Active</p><p>JR　Jay Roy · Operations · Active</p><b>+ Add employee　 EMP-0249</b></article><div><small>Employee management</small><h2>Give every hire a place to start.</h2><p>Generate an employee ID and link it to an administrator-created account. A private setup link lets each employee choose a password and access attendance and salary records.</p></div></section>
 {showcase(1)}
 <section data-sales="true" id="pipeline"><small>Pipeline demo</small><h2>Move a deal forward.</h2><div className={s.board}>{stages.map((x,i)=><article key={x} data-current={i===stage}>{x}{i===stage?<b key={stage}>Orbit<br/>₹48,000</b>:<p>{['Oak','Nova','Atlas','Peak','Halo','North'][i]}</p>}</article>)}</div><button onClick={()=>setStage((stage+1)%6)}>{stage===5?'Restart demo':'Move Orbit to '+stages[stage+1]} →</button></section>
 <section><h2>Projects with clear owners.</h2><div className={s.grid}><article className={s.office}><b>Office launch · Due 24 June</b></article><article><h3>Project timeline</h3><p>12 Jun · Research ✓</p><p>18 Jun · Team review</p><p>24 Jun · Launch</p><progress max="4" value="3"/></article></div><div className={s.board}><b>To do · Mira<br/>Launch brief</b><b>In progress · Jay<br/>Review artwork</b><b>Done · Asha<br/>Team kickoff</b></div></section>
 <section className={s.split}><div><small>Finance · Sample figures</small><h2>Payroll, invoices and payments</h2><p>Review salary statements, reconcile expenses and see which invoices still need attention.</p></div><article><h3>June salary statement</h3><p>Net pay　 ₹42,000</p><Line/><b>Invoice #018 · ₹12,000 pending</b><p>Expenses · ₹2,400 reimbursed</p></article></section>
 <section id="reports"><small>Reports & analytics</small><h2>How the month is going</h2><div className={s.cards}>{['Attendance · 94%','Performance · 4.6/5','Sales · ₹4.8L','Customer growth · 12%','Projects complete · 75%','Payments · ₹8.2L'].map((x,i)=><article key={x}><strong>{x}</strong>{i%2?<Line/>:<Bars sales={i===2}/>}</article>)}</div></section>
 <section><h2>Connected workflows</h2>{['Recruitment Onboarding Employee Attendance Tasks Payroll Performance','Lead Follow-up Deal Quotation Customer Project Invoice Payment'].map((x,i)=><div className={s.flow} key={x} data-sales={!!i}>{x.split(' ').map((t,j)=>{const Icon=icons[j%6]!;return <span key={t} style={{animationDelay:j+'s'}}><Icon/>{t}</span>})}</div>)}</section>
 <section id="roles"><h2>Access for each role</h2><div className={s.cards}>{[['Admin','Manage both workspaces, accounts, permissions, company settings, financial reports and backups.'],['HR','Create employee profiles and IDs, coordinate access with the administrator, and manage attendance, leave and payroll.'],['Employee','View personal attendance, tasks and salary statements, request leave and use CRM when assigned sales access.']].map(([x,y])=><article key={x}><Users/><h3>{x}</h3><p>{y}</p></article>)}</div></section>
 <section id="Security"><ShieldCheck size={48}/><h2>Company access stays private.</h2><p>Sign in with a company account. The server checks your permissions on every protected request. Changes to sensitive records are logged for review.</p></section>
 <section id="help"><h2>Workspace help</h2>{[['How do I get access?','Ask the company administrator for an account and a password setup link.'],['Forgot your password?','Choose Forgot password on the sign-in page and enter your registered email.'],['Can I upload a sheet here?','These previews use fictional data. Authorized users can sign in and open HRMS → Attendance → Upload attendance.']].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
 <div className={s.dark}><section><h2>Manage Your People.<br/><em>Grow Your Business.</em></h2><p>Sign in to your Abior workspace to pick up where you left off.</p>{access}</section>
 <footer><div>{logo}<p>Internal HRMS & CRM</p></div><nav>{nav.slice(0,3)}</nav><nav>{nav.slice(3)}</nav><nav><a href="#help">Help</a><a href="#roles">Roles</a><a href="/login">Sign In</a></nav><p>© {new Date().getFullYear()} {brand.companyName} · All previews use sample data.</p></footer></div>
 </main>
}
