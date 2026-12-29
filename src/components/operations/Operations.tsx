'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/common/Button';
import { DataTable, SimpleTable } from '@/components/common/DataTable';
import { Dialog } from '@/components/common/Dialog';
import { Badge, Card, DetailList, ErrorState, Loaded, PageHeader } from '@/components/common/Display';
import { RecordForm, withoutEmpty, type FormField } from '@/components/common/RecordForm';
import { formatDate } from '@/lib/format';
import { useSession } from '@/context/SessionContext';
import { useApi } from '@/hooks/useApi';
import { useList } from '@/hooks/useList';
import { useAction } from '@/hooks/useAction';
import { useArchive } from '@/hooks/useArchive';
import { api } from '@/services/api';
import { CandidateDocuments } from './CandidateDocuments';
import styles from './Operations.module.css';
export type Row = {id:string;[key:string]:any};
interface Resource {key:string;title:string;module:string;canWrite:boolean;canManage:boolean;fields:(Omit<FormField,'type'|'options'>&{type:string;relation?:string;options?:string[]})[];statuses:string[];transitions:Record<string,string[]>;lines?:boolean;checklist?:boolean}
export const words=(v:string)=>{const t=v.replaceAll('_',' ').replace(/([a-z])([A-Z])/g,(_,a:string,b:string)=>`${a} ${b.toLowerCase()}`);return t.charAt(0).toUpperCase()+t.slice(1);};
export function Operations({feature}:{feature:string}) {
  const catalog=useApi<Resource[]>('/operations/catalog');
  return <Loaded state={catalog}>{resources=>{const r=resources.find(x=>x.key===feature);return r?<ResourceTable key={feature} resource={r}/>:<ErrorState message="This page is unavailable for your role."/>;}}</Loaded>;
}
function ResourceTable({resource:r}:{resource:Resource}) {
  const {fmt,can}=useSession(),params=useSearchParams();
  const path=`/operations/${r.key}`,list=useList<Row>(path,{sort:'createdAt:desc'});
  const [edit,setEdit]=useState<Row|null|undefined>(undefined),[view,setView]=useState<Row|null>(null),[transition,setTransition]=useState<Row|null>(null),[importing,setImporting]=useState(false),[documents,setDocuments]=useState<Row|null>(null);
  const archive=useArchive(path,r.title,list.reload);
  useEffect(()=>{if(params.get('new')==='1'&&r.canWrite)setEdit(null);},[params,r.canWrite]);
  const locked=(row:Row)=>r.key==='payments'||(['quotations','invoices','reviews'].includes(r.key)&&row.status!=='draft')||(r.key==='expenses'&&row.status!=='submitted')||(['lifecycle','projects'].includes(r.key)&&row.status==='completed');
  return <>
    <PageHeader title={r.title} subtitle={r.key==='payments'?'Record payments received. This does not transfer money.':r.key==='targets'?'Achievement is calculated from won deals in the target period.':undefined}>
      {can('data.export')&&!['payments','assets'].includes(r.key)&&<Button variant="secondary" onClick={()=>setImporting(true)}>Import</Button>}
      {r.canWrite&&<Button onClick={()=>setEdit(null)}>Add record</Button>}
    </PageHeader>
    {r.key==='jobs'&&<p><Link href="/hrms/candidates">Manage candidates and interviews →</Link></p>}
    <DataTable list={list} label={r.title} searchPlaceholder="Search records" filters={[{key:'status',label:'Status',options:r.statuses.map(value=>({value,label:words(value)}))}]} archivable exportPath={`${path}/export`} empty={{title:'No records yet',message:'Add the first record to get started.'}} columns={[
      {header:'Title',sort:'title',render:d=><button className={styles.link} onClick={()=>setView(d)}>{d.title}<small>{d.reference}</small></button>},
      {header:'Related record',render:d=>r.fields.filter(f=>f.relation).map(f=>d[`${f.name}Label`]).filter(Boolean).join(' · ')||'—'},
      {header:'Status',render:d=><Badge code={d.status}/>},
      {header:'Amount / progress',render:d=>d.total!=null?<>{fmt.money(d.total)}<small>Balance: {fmt.money(d.total-(d.paidAmount??0))}</small></>:d.achievedValue!=null?<>{fmt.money(d.achievedValue)} / {fmt.money(d.targetValue)} ({d.achievementPercent}%)</>:d.amount!=null?fmt.money(d.amount):d.checklist?`${d.checklist.filter((x:{done:boolean})=>x.done).length}/${d.checklist.length} complete`:'—'},
      {header:'Date',render:d=>formatDate((d.dueDate??d.endDate??d.date??d.expiryDate??d.createdAt)?.slice(0,10))}
    ]} actions={d=><>
      <Button variant="ghost" size="sm" onClick={()=>setView(d)}>View</Button>
      {r.key==='candidates'&&r.canManage&&<Button variant="ghost" size="sm" onClick={()=>setDocuments(d)}>Documents</Button>}
      {r.canWrite&&!d.archived&&!locked(d)&&<Button variant="ghost" size="sm" onClick={()=>setEdit(d)}>Edit</Button>}
      {!d.archived&&r.transitions[d.status]?.length>0&&(r.canManage||r.module==='crm'&&r.canWrite||r.key==='reviews'&&d.status==='submitted')&&<Button variant="ghost" size="sm" onClick={()=>setTransition(d)}>Change status</Button>}
      {r.canWrite&&r.key!=='payments'&&<Button variant="ghost" size="sm" onClick={()=>archive(d,d.title)}>{d.archived?'Restore':'Archive'}</Button>}
    </>}/>
    {edit!==undefined&&<ResourceEditor resource={r} record={edit??undefined} onClose={()=>setEdit(undefined)} onSaved={list.reload}/>}
    {view&&<Dialog open title={view.title} onClose={()=>setView(null)}><div className={styles.print}><p>{view.reference} · {words(view.status)}</p><DetailList items={r.fields.map(f=>[f.label,f.type==='money'?fmt.money(view[f.name]??0):view[`${f.name}Label`]??String(view[f.name]??'—')])}/>{view.lines&&<SimpleTable label="Line items" head={['Description','Quantity','Unit price','Amount']}>{view.lines.map((l:any,i:number)=><tr key={i}><td>{l.description}</td><td>{l.quantity}</td><td>{fmt.money(l.unitPrice)}</td><td>{fmt.money(l.unitPrice*l.quantity)}</td></tr>)}</SimpleTable>}{view.total!=null&&<DetailList items={['subtotal','discount','tax','total','paidAmount'].map(k=>[words(k),fmt.money(view[k]??0)])}/>} {view.checklist&&<ul>{view.checklist.map((c:any,i:number)=><li key={i}>{c.done?'✓':'○'} {c.title}</li>)}</ul>} {view.decisionReason&&<p>Decision: {view.decisionReason}</p>}</div>{r.lines&&<Button onClick={()=>window.print()}>Print statement</Button>}</Dialog>}
    {documents&&<CandidateDocuments candidate={documents} onClose={()=>setDocuments(null)}/>}
    {transition&&<Transition resource={r} row={transition} onClose={()=>setTransition(null)} onSaved={list.reload}/>}
    {importing&&<ImportDialog resource={r} onClose={()=>setImporting(false)} onSaved={list.reload}/>}
  </>;
}
function ResourceEditor({resource:r,record,onClose,onSaved}:{resource:Resource;record?:Row;onClose:()=>void;onSaved:()=>void}) {
  const {fmt,user}=useSession();
  const editable = r.fields.filter(f => !(r.key === 'assets' && f.name === 'employeeId'));
  const source = editable.find(f => f.relation)?.relation;
  const lookup = useApi<{id:string;name:string}[]>(source ? `/operations/options/${source}` : null);
  const [lines,setLines]=useState<{description:string;quantity:string;unitPrice:string}[]>(record?.lines?.map((l:any)=>({...l,quantity:String(l.quantity),unitPrice:String(l.unitPrice/10**fmt.digits)}))??[{description:'',quantity:'1',unitPrice:'0'}]);
  const [checks,setChecks]=useState<{title:string;done:boolean}[]>(record?.checklist??[{title:'',done:false}]);
  const choices = lookup.data?.map(o=>({value:o.id,label:o.name}));
  if(lookup.error)return <Dialog open title="Cannot open form" onClose={onClose}><ErrorState message={lookup.error}/></Dialog>;
  if(lookup.loading)return <Dialog open title="Loading form" onClose={onClose}><p>Loading available records…</p></Dialog>;
  const fields=editable.map(f=>({...f,type:f.relation?'select':f.type,options:f.relation?choices:f.options?.map(value=>({value,label:words(value)})),max:f.type==='textarea'?4000:200})) as FormField[];
  return <RecordForm title={`${record?'Edit':'Add'} ${r.title}`} fields={fields} initial={record??{employeeId:user.employeeId,discount:0,taxBps:0}} successMessage="Record saved." onClose={onClose} onSaved={onSaved} onSubmit={async v=>{
    const body:Record<string,unknown>={...withoutEmpty(v)};
    if(r.lines){if(!lines.length||lines.some(l=>!l.description.trim()||!/^\d+$/.test(l.quantity)||Number(l.quantity)<1||!/^\d+(\.\d+)?$/.test(l.unitPrice)||(l.unitPrice.split('.')[1]?.length??0)>fmt.digits))throw new Error('Enter a description, positive whole quantity and valid unit price for each line.');body.lines=lines.map(l=>({description:l.description,quantity:Number(l.quantity),unitPrice:fmt.toMinor(l.unitPrice)}));}
    if(r.checklist){if(!checks.length||checks.some(c=>!c.title.trim()))throw new Error('Add at least one named checklist item.');body.checklist=checks;}
    await api(record?'PATCH':'POST',`/operations/${r.key}${record?`/${record.id}`:''}`,body);
  }}>
    {r.lines&&<fieldset className={styles.lines}><legend>Line items ({fmt.currency})</legend>{lines.map((line,i)=><div className={styles.line} key={i}>{(['description','quantity','unitPrice'] as const).map(key=><label key={key}>{words(key)}<input aria-label={`${words(key)} ${i+1}`} value={line[key]} onChange={e=>setLines(ls=>ls.map((l,j)=>j===i?{...l,[key]:e.target.value}:l))}/></label>)}<Button variant="ghost" onClick={()=>setLines(ls=>ls.filter((_,j)=>j!==i))}>Remove</Button></div>)}<Button variant="secondary" disabled={lines.length>=50} onClick={()=>setLines(ls=>[...ls,{description:'',quantity:'1',unitPrice:'0'}])}>Add line</Button></fieldset>}
    {r.checklist&&<fieldset className={styles.lines}><legend>Checklist / milestones</legend>{checks.map((c,i)=><div className={styles.line} key={i}><input aria-label={`Completed item ${i+1}`} type="checkbox" checked={c.done} onChange={e=>setChecks(cs=>cs.map((x,j)=>j===i?{...x,done:e.target.checked}:x))}/><input aria-label={`Checklist item ${i+1}`} value={c.title} onChange={e=>setChecks(cs=>cs.map((x,j)=>j===i?{...x,title:e.target.value}:x))}/><Button variant="ghost" onClick={()=>setChecks(cs=>cs.filter((_,j)=>j!==i))}>Remove</Button></div>)}<Button variant="secondary" disabled={checks.length>=50} onClick={()=>setChecks(cs=>[...cs,{title:'',done:false}])}>Add item</Button></fieldset>}
  </RecordForm>;
}
function Transition({resource:r,row,onClose,onSaved}:{resource:Resource;row:Row;onClose:()=>void;onSaved:()=>void}) {
  const employees=useApi<{id:string;name:string}[]>(r.key==='assets'?'/operations/options/employees':null);
  const fields:FormField[]=[{name:'status',label:'New status',type:'select',required:true,options:r.transitions[row.status]!.map(value=>({value,label:words(value)}))},{name:'reason',label:'Reason / payment reference',type:'textarea',max:500}];
  if(r.key==='assets')fields.push({name:'employeeId',label:'Assign to employee',type:'select',options:(employees.data??[]).map(e=>({value:e.id,label:e.name})),visible:v=>v.status==='assigned',required:true});
  if(r.key==='quotations')fields.push({name:'dueDate',label:'Invoice due date',type:'date',visible:v=>v.status==='invoiced',required:true});
  return <RecordForm title={`Update ${row.title}`} fields={fields} successMessage="Status updated." onClose={onClose} onSaved={onSaved} onSubmit={v=>api('POST',`/operations/${r.key}/${row.id}/status`,withoutEmpty(v))}/>;
}
function ImportDialog({resource:r,onClose,onSaved}:{resource:Resource;onClose:()=>void;onSaved:()=>void}) {
  const [rows,setRows]=useState<Record<string,unknown>[]|null>(null),[error,setError]=useState('');const {run,busy}=useAction();
  return <Dialog open title={`Import ${r.title}`} onClose={onClose}><p>Choose a JSON array containing up to 50 new records. Amounts use minor currency units. Records are validated and imported together.</p><p>Required fields: {r.fields.filter(f=>f.required).map(f=>f.name).join(', ')}{r.lines?', lines (description, quantity, unitPrice)':''}{r.checklist?', checklist (title, done)':''}.</p><input type="file" accept=".json,application/json" aria-label="Import JSON file" onChange={async e=>{try{const file=e.target.files?.[0];if(!file)return;if(file.size>500000)throw new Error('File must be under 500 KB.');const data=JSON.parse(await file.text());if(!Array.isArray(data)||data.length<1||data.length>50)throw new Error('Choose an array of 1–50 records.');setRows(data);setError('');}catch(e){setError((e as Error).message);setRows(null);}}}/>{error&&<p role="alert">{error}</p>}{rows&&<><p>{rows.length} records ready for validation.</p><ul>{rows.slice(0,10).map((r,i)=><li key={i}>{String(r.title??`Row ${i+1}`)}</li>)}</ul><Button busy={busy} onClick={async()=>{if(await run(()=>api('POST',`/operations/${r.key}/import`,{rows}),'Imported successfully.')){onSaved();onClose();}}}>Validate and import</Button></>}</Dialog>;
}
export function HrReports() {
  const {fmt,departments}=useSession();const [from,setFrom]=useState(`${fmt.today().slice(0,4)}-01-01`),[to,setTo]=useState(fmt.today());
  const report=useApi<Row>(`/operations/hr-report?from=${from}&to=${to}`);
  return <><PageHeader title="HR reports & analytics"/><div className={styles.toolbar}><label>From <input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To <input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><Button variant="secondary" onClick={()=>window.print()}>Print report</Button></div><Loaded state={report}>{d=><div className={styles.cards}>{['headcount','departments','attendance','leaves','tasks'].map(key=><Card key={key} title={words(key)}><SimpleTable label={key} head={['Category','Count']}>{d[key].map((v:any)=><tr key={v.name}><td>{(key==='departments'&&departments.find(x=>x.id===v.name)?.name)||words(v.name)}</td><td>{v.count}</td></tr>)}</SimpleTable></Card>)}<Card title="Payroll"><DetailList items={ [['Records',d.payroll.records],['Net total',fmt.money(d.payroll.total)],['Paid',fmt.money(d.payroll.paid)]]}/></Card></div>}</Loaded></>;
}
