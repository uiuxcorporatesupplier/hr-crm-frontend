'use client';

import { Download, FileUp, RefreshCw, Save, Trash2, CheckCircle2 } from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { Badge, Card, ErrorState } from '@/components/common/Display';
import { Dialog } from '@/components/common/Dialog';
import { useApi } from '@/hooks/useApi';
import { useSession } from '@/context/SessionContext';
import { api, messageOf, upload } from '@/services/api';
import styles from './AttendanceImport.module.css';

type Status = 'present' | 'absent' | 'leave' | 'half_day' | 'holiday' | 'day_off';
type ImportRow = {
  rowNumber: number;
  employeeId: string | null;
  employeeCode: string | null;
  employeeName: string | null;
  employeeEmail: string | null;
  date: string | null;
  checkIn: string | null;
  checkOut: string | null;
  status: Status | null;
  workingMinutes: number | null;
  remarks: string | null;
  state: 'valid' | 'invalid' | 'duplicate' | 'review';
  messages: string[];
  existingVersion: string | null;
  lateMinutes: number;
  repeated: boolean;
};
type Employee = { id: string; employeeCode: string; fullName: string; email: string | null };
type Preview = {
  importId: string;
  fileName: string;
  fileType: 'csv' | 'pdf' | 'image';
  rows: ImportRow[];
  employees: Employee[];
  summary: { total: number; valid: number; invalid: number; duplicate: number; unknownEmployees: number; manualReview: number };
  extractedForReview: boolean;
};

const statusOptions: [Status, string][] = [
  ['present', 'Present'],
  ['absent', 'Absent'],
  ['leave', 'Leave'],
  ['half_day', 'Half day'],
  ['holiday', 'Holiday'],
  ['day_off', 'Weekly off'],
];

const fields = {employeeId:'Employee ID',employeeName:'Employee name',employeeEmail:'Email',date:'Date',checkIn:'Check in',checkOut:'Check out',workingMinutes:'Working time',status:'Status',remarks:'Remarks'};
const base = '/hrms/attendance/import/';
const pageSize = 20;
type Receipt = {importId:string;total:number;imported:number;skipped:number;failed:number};
type History = {id:string;fileName?:string;importedAt:string;successfullyImported:number;skippedRecords:number;failedRecords:number};
type Stage = 'idle' | 'extracting' | 'checking' | 'saving';

function csvHeaders(value:string) {
  const first = value.split(/\r?\n/,1)[0].trim();
  const delimiter = first.includes('\t') ? '\t' : first.includes(';') && !first.includes(',') ? ';' : ',';
  const headings:string[] = [];
  let cell = '', quoted = false;
  for(let i=0;i<first.length;i++) {
    const ch = first[i];
    if(ch==='"') {
      if (quoted && first[i+1]==='"') { cell+='"'; i++; } else quoted=!quoted;
    } else if(ch===delimiter && !quoted) { headings.push(cell.trim()); cell=''; }
    else cell+=ch;
  }
  return [...new Set([...headings,cell.trim()].filter(Boolean))].slice(0,128);
}

function downloadText(name:string,value:string) {
  const url=URL.createObjectURL(new Blob([value],{type:'text/csv;charset=utf-8'}));
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=name;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}

function downloadIssues(rows:ImportRow[]) {
  const quote=(v:unknown)=>{
    const s=String(v??'');
    return '"'+(/^\s*[=+\-@]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  };
  downloadText('attendance-failed-rows.csv',[
    'Row,Employee ID,Employee Name,Email,Date,Check In,Check Out,Status,Working Minutes,Remarks,Messages',
    ...rows.map(r=>[r.rowNumber,r.employeeCode,r.employeeName,r.employeeEmail,r.date,r.checkIn,r.checkOut,r.status,r.workingMinutes,r.remarks,r.messages.join(' / ')].map(quote).join(',')),
  ].join('\r\n'));
}

function submitted(rows:ImportRow[]) {
  return rows.map(({rowNumber,employeeId,date,checkIn,checkOut,status,workingMinutes,remarks,existingVersion})=>
    ({rowNumber,employeeId,date,checkIn,checkOut,status,workingMinutes,remarks,existingVersion}));
}

export function AttendanceImport({onSaved}:{onSaved:(date:string,id:string)=>void}) {
  const {fmt,settings}=useSession();
  const [open,setOpen]=useState(false);
  const [file,setFile]=useState<File|null>(null);
  const [month,setMonth]=useState(fmt.today().slice(0,7));
  const [headers,setHeaders]=useState<string[]>([]);
  const [mapping,setMapping]=useState<Record<string,string>>({});
  const [preview,setPreview]=useState<Preview|null>(null);
  const [mode,setMode]=useState<'skip'|'update'>('skip');
  const [review,setReview]=useState(false);
  const [approved,setApproved]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [page,setPage]=useState(0);
  const [sheetView,setSheetView]=useState(true);
  const [error,setError]=useState<string|null>(null);
  const [stage,setStage]=useState<Stage>('idle');
  const [progress,setProgress]=useState(0);
  const [receipt,setReceipt]=useState<Receipt|null>(null);
  const input=useRef<HTMLInputElement>(null);
  const request=useRef<AbortController|null>(null);
  const selected=useRef<File|null>(null);
  const history=useApi<History[]>(open && !preview ? base+'history?limit=5' : null);
  const busy=stage!=='idle';

  function resetReview() {
    setMode('skip');setReview(false);setApproved(false);setPage(0);setDirty(false);setError(null);
  }
  function choose(next:File|null) {
    selected.current=next;
    setHeaders([]);setMapping({});setFile(null);setPreview(null);setReceipt(null);resetReview();
    if(!next) return;
    if(!next.size || next.size>10*1024*1024) {setError('Choose a non-empty file up to 10 MB.');return;}
    setFile(next);
    if(next.name.toLowerCase().endsWith('.csv') || next.type==='text/csv') {
      void next.slice(0,65536).text().then(value=>{if(selected.current===next)setHeaders(csvHeaders(value));}).catch(()=>{
        if(selected.current===next)setError('Could not read the selected file.');
      });
    }
  }
  function close() {
    if(stage==='saving')return;
    request.current?.abort();
    choose(null);setStage('idle');setOpen(false);
  }
  const onDrop=(event:DragEvent)=>{
    event.preventDefault();
    if(!busy)choose(event.dataTransfer.files[0]??null);
  };
  const onFile=(event:ChangeEvent<HTMLInputElement>)=>{choose(event.target.files?.[0]??null);event.target.value='';};

  function edit(index:number,patch:Partial<ImportRow>|null) {
    if(!preview || busy)return;
    const rows=preview.rows.slice();
    if(patch) rows[index]={...rows[index],...patch,state:'review',messages:[]};
    else rows.splice(index,1);
    setPreview({...preview,rows});
    setPage(Math.min(page,Math.max(0,Math.ceil(rows.length/pageSize)-1)));
    setDirty(true);setReview(false);setApproved(false);setError(null);
  }

  const invalid=useMemo(()=>preview?.rows.filter(r=>r.state==='invalid')??[],[preview]);
  const existing=preview?.rows.filter(r=>r.existingVersion && !r.repeated).length??0;
  const pages=Math.ceil((preview?.rows.length??0)/pageSize);
  const stats=preview && {
    Total:preview.rows.length,
    Valid:preview.rows.filter(r=>r.state==='valid').length,
    Invalid:invalid.length,
    Duplicates:preview.rows.filter(r=>r.state==='duplicate').length,
    Unmatched:preview.rows.filter(r=>!r.employeeId).length,
    'To review':preview.rows.filter(r=>r.state==='review').length,
  };

  async function extract() {
    if(!file||busy)return;
    resetReview();setStage('extracting');setProgress(0);
    const form=new FormData();
    if(month)form.append('month',month);
    form.append('mapping',JSON.stringify(mapping));
    form.append('file',file);
    const controller=new AbortController();
    request.current=controller;
    try {
      const result=await upload<Preview>(base+'preview',form,controller.signal,setProgress);
      if(!controller.signal.aborted)setPreview(result.data);
    } catch(e){if(!controller.signal.aborted)setError(messageOf(e));}
    finally {if(!controller.signal.aborted)setStage('idle');}
  }

  async function recheck() {
    if(!preview||busy)return;
    setStage('checking');setError(null);
    const controller=new AbortController();
    request.current=controller;
    try {
      const {data}=await api<Pick<Preview,'rows'|'summary'>>('POST',base+'validate',{rows:submitted(preview.rows)},controller.signal);
      if(controller.signal.aborted)return;
      setPreview({...preview,...data});
      resetReview();
      const first=data.rows.findIndex(r=>r.state==='invalid');
      if(first>=0)setPage(Math.floor(first/pageSize));
    } catch(e){if(!controller.signal.aborted)setError(messageOf(e));}
    finally {if(!controller.signal.aborted)setStage('idle');}
  }

  const blocked=dirty || !!invalid.length || !preview?.rows.length || (preview.extractedForReview&&!review) || (mode==='update'&&!approved);
  async function confirm() {
    if(!preview||busy||blocked)return;
    setStage('saving');setError(null);
    try {
      const {data}=await api<Receipt>('POST',base+'confirm',{
        importId:preview.importId,fileName:preview.fileName,fileType:preview.fileType,
        duplicateMode:mode,updateConfirmed:approved,reviewConfirmed:review,rows:submitted(preview.rows),
      });
      const date=preview.rows.find(r=>!r.repeated && (!r.existingVersion || mode==='update'))?.date;
      choose(null);setReceipt(data);
      if(date && data.imported)onSaved(date,data.importId);
    } catch(e){setError(messageOf(e));}
    finally{setStage('idle');}
  }

  return <>
    <Button variant="secondary" icon={FileUp} onClick={()=>{setMonth(fmt.today().slice(0,7));setOpen(true);}}>Upload attendance</Button>
    <Dialog open={open} title={receipt?'Import complete':preview?'Review attendance':'Upload attendance sheet'} onClose={close} drawer wide={!!preview}>
      <div className={styles.stack}>
        {receipt && <div className={styles.success} role="status"><CheckCircle2 size={21}/><div>
          <strong>{receipt.imported} imported · {receipt.skipped} skipped · {receipt.failed} failed</strong>
          <p>{receipt.imported?'Attendance has been refreshed.':'No attendance records changed.'}</p>
        </div></div>}
        {!preview && !receipt && <>
          <button type="button" className={styles.drop} disabled={busy} onDragOver={e=>e.preventDefault()} onDrop={onDrop} onClick={()=>input.current?.click()}>
            <FileUp size={28} aria-hidden/>
            <strong>{file?.name??'Drop an attendance sheet here'}</strong>
            <span>CSV, PDF, JPG, PNG or WebP · Up to 10 MB</span>
            <b>{file?'Change file':'Browse files'}</b>
          </button>
          <input ref={input} type="file" accept=".csv,.pdf,.jpg,.jpeg,.png,.webp" onChange={onFile} hidden/>
          <div className={styles.controls}>
            <label>Month for numbered columns<input disabled={busy} type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
            <Button variant="ghost" icon={Download} onClick={()=>downloadText('attendance-template.csv',
              'Employee ID,Employee Name,Email,Date,Check In,Check Out,Status,Remarks\r\n')}>CSV template</Button>
          </div>
          <p className={styles.hint}>Use DD/MM/YYYY or YYYY-MM-DD and {settings.timezone} time. Punch-machine reports support P, A, L, HD, H, WO and WO-I. Present and half-day rows need a check-in.</p>
          {headers.length>0 && <details className={styles.mappingBox}>
            <summary>Map CSV columns</summary>
            <p className={styles.hint}>Leave automatic detection on for standard headings.</p>
            <div className={styles.mapping}>{Object.entries(fields).map(([key,label])=><label key={key}>{label}
              <select disabled={busy} value={mapping[key]??''} onChange={e=>setMapping({...mapping,[key]:e.target.value})}>
                <option value="">Automatic</option>
                {headers.map(h=><option key={h} value={h}>{h}</option>)}
              </select>
            </label>)}</div>
          </details>}
          {stage==='extracting' && <div role="status">
            {progress<100?'Uploading '+progress+'%':'Extracting rows and matching employees…'}
            <progress className={styles.progress} max={100} value={progress<100?progress:undefined}/>
          </div>}
          {error && <ErrorState message={error}/>}
          <div className={styles.actions}>
            <Button variant="ghost" onClick={close}>Cancel</Button>
            <Button onClick={extract} busy={busy} disabled={!file}>Extract and preview</Button>
          </div>
        </>}
        {receipt && <div className={styles.actions}>
          <Button variant="secondary" onClick={()=>choose(null)}>Upload another file</Button>
          <Button onClick={close}>View attendance</Button>
        </div>}
        {!preview && <Card title="Recent imports">
          {history.error?<ErrorState message={history.error} onRetry={history.reload}/>:history.data?.length?history.data.map(h=><div key={h.id} className={styles.history}>
            <strong>{h.fileName||'Attendance sheet'}</strong>
            <span>{fmt.fullDateTime(h.importedAt)} · {h.successfullyImported} imported · {h.skippedRecords} skipped · {h.failedRecords} failed</span>
          </div>):<p className={styles.hint}>{history.loading?'Loading…':'No confirmed imports yet.'}</p>}
        </Card>}

        {preview && stats && <>
          <div className={styles.controls}>
            <strong>{preview.fileName}</strong>
            <Button variant="ghost" disabled={busy} onClick={()=>{setPreview(null);resetReview();}}>Back to file & mapping</Button>
          </div>
          <div className={styles.summary} aria-live="polite">
            {Object.entries(stats).map(([label,value])=><div key={label}><strong>{value}</strong><span>{label}</span></div>)}
          </div>
          {dirty && <p className={styles.notice} role="status">Recheck edited rows to refresh hours, conflicts and employee matches before saving.</p>}
          {!!invalid.length && <div className={styles.controls}>
            <span>Correct or remove the flagged rows. Removed rows will not be imported.</span>
            <Button variant="ghost" icon={Download} onClick={()=>downloadIssues(invalid)}>Download failed rows</Button>
          </div>}
          <div className={styles.controls}>
            <strong>Monthly attendance · {new Set(preview.rows.map(r=>r.employeeId??r.employeeCode)).size} employees</strong>
            <Button variant="secondary" onClick={()=>setSheetView(!sheetView)}>{sheetView?'Edit individual records':'Monthly sheet'}</Button>
          </div>
          {sheetView && [...new Set(preview.rows.map(r=>r.date?.slice(0,7)).filter((m):m is string=>!!m))].sort().map(m=>{
            const days=Array.from({length:new Date(Number(m.slice(0,4)),Number(m.slice(5)),0).getDate()},(_,i)=>String(i+1).padStart(2,'0'));
            const groups=new Map<string,ImportRow[]>();
            preview.rows.filter(r=>r.date?.startsWith(m)).forEach(r=>{const key=r.employeeId??r.employeeCode??r.employeeName??'Unmatched';groups.set(key,[...(groups.get(key)??[]),r]);});
            return <div key={m} style={{overflowX:'auto',maxHeight:'65vh',border:'1px solid #dbe3ec',borderRadius:8}}>
              <table style={{borderCollapse:'collapse',fontSize:12,width:'100%',whiteSpace:'nowrap'}}>
                <caption style={{padding:12,fontWeight:600}}>Monthly attendance report — {m} · In / Out</caption>
                <thead><tr><th style={{padding:8}}>Code</th><th style={{padding:8}}>Employee</th>{days.map(d=><th key={d} style={{padding:8,border:'1px solid #dbe3ec'}}>{Number(d)}</th>)}</tr></thead>
                <tbody>{[...groups].map(([key,rows])=><tr key={key}>
                  <td style={{padding:8,border:'1px solid #dbe3ec'}}>{rows[0].employeeCode}</td><th style={{padding:8,textAlign:'left',border:'1px solid #dbe3ec'}}>{rows[0].employeeName}</th>
                  {days.map(d=>{const matches=rows.filter(r=>r.date===m+'-'+d);const r=matches[0];return <td key={d} style={{padding:0,border:'1px solid #dbe3ec',background:matches.some(x=>x.state==='invalid')?'#ffe4e6':'white'}}>
                    {r?<button type="button" title={[r.employeeName,r.date,...r.messages,'Click to edit'].join(' · ')} onClick={()=>{setPage(Math.floor(preview.rows.indexOf(r)/pageSize));setSheetView(false);}} style={{border:0,background:'transparent',padding:7,minWidth:52,cursor:'pointer',font:'inherit',color:'inherit'}}>
                      {r.checkIn||r.checkOut?<>{r.checkIn||'—'}<br/>{r.checkOut||'—'}</>:({absent:'A',day_off:'WO-I',leave:'L',holiday:'H',half_day:'HD',present:'P'}[r.status??'present'])}
                      {matches.length>1?' ⚠':''}
                    </button>:'—'}
                  </td>;})}
                </tr>)}</tbody>
              </table>
            </div>;
          })}
          {!sheetView && <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption>Editable attendance preview</caption>
              <thead><tr><th>Row</th><th>Employee</th><th>Date</th><th>In</th><th>Out</th><th>Hours</th><th>Status</th><th>Remarks</th><th>Check</th><th>Remove</th></tr></thead>
              <tbody>{preview.rows.slice(page*pageSize,(page+1)*pageSize).map((r,i)=>{
                const index=page*pageSize+i;
                const label=' row '+(index+1);
                return <tr key={index} data-state={r.state}>
                  <td>{r.rowNumber}</td>
                  <td><select disabled={busy} aria-label={'Employee'+label} value={r.employeeId??''} onChange={e=>{
                    const employee=preview.employees.find(v=>v.id===e.target.value);
                    edit(index,{employeeId:employee?.id??null,employeeName:employee?.fullName??null,employeeCode:employee?.employeeCode??null,employeeEmail:employee?.email??null});
                  }}>
                    <option value="">Choose employee</option>
                    {preview.employees.map(e=><option key={e.id} value={e.id}>{e.employeeCode} · {e.fullName}</option>)}
                  </select>{!r.employeeId && <small>{[r.employeeCode,r.employeeName,r.employeeEmail].filter(Boolean).join(' · ')}</small>}</td>
                  <td><input disabled={busy} type="date" max={fmt.today()} aria-label={'Date'+label} value={r.date??''} onChange={e=>edit(index,{date:e.target.value||null})}/></td>
                  <td><input disabled={busy} type="time" aria-label={'Check in'+label} value={r.checkIn??''} onChange={e=>edit(index,{checkIn:e.target.value||null,workingMinutes:null,lateMinutes:0})}/></td>
                  <td><input disabled={busy} type="time" aria-label={'Check out'+label} value={r.checkOut??''} onChange={e=>edit(index,{checkOut:e.target.value||null,workingMinutes:null})}/></td>
                  <td>{r.workingMinutes===null?'—':Math.floor(r.workingMinutes/60)+'h '+r.workingMinutes%60+'m'}
                    {!!r.lateMinutes && <small>Late {r.lateMinutes} min</small>}
                    {r.workingMinutes!==null && !r.checkOut && <Button size="sm" variant="ghost" disabled={busy} onClick={()=>edit(index,{workingMinutes:null})}>Clear</Button>}
                  </td>
                  <td><select disabled={busy} aria-label={'Status'+label} value={r.status??''} onChange={e=>edit(index,{status:(e.target.value||null) as Status|null})}>
                    <option value="">Choose</option>
                    {statusOptions.map(([value,name])=><option key={value} value={value}>{name}</option>)}
                  </select></td>
                  <td><input disabled={busy} aria-label={'Remarks'+label} value={r.remarks??''} maxLength={500} onChange={e=>edit(index,{remarks:e.target.value||null})}/></td>
                  <td><Badge code={r.state} text={r.state==='duplicate'?(r.repeated?'Repeated':'Existing'):undefined}/>
                    {r.messages.map((m,j)=><small key={j}>{m}</small>)}</td>
                  <td><IconButton icon={Trash2} disabled={busy||preview.rows.length===1} label={'Remove'+label} onClick={()=>edit(index,null)}/></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          }
          {!sheetView && pages>1 && <div className={styles.controls}>
            <Button variant="secondary" disabled={!page} onClick={()=>setPage(page-1)}>Previous</Button>
            <span>Page {page+1} of {pages}</span>
            <Button variant="secondary" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>Next</Button>
          </div>}
          {!!existing && !dirty && <>
            <div className={styles.controls}>
              <label>Existing attendance ({existing})<select disabled={busy} value={mode} onChange={e=>{setMode(e.target.value as 'skip'|'update');setApproved(false);}}>
                <option value="skip">Skip existing records</option><option value="update">Update existing records</option>
              </select></label>
            </div>
            {mode==='update' && <label className={styles.notice}><input type="checkbox" disabled={busy} checked={approved} onChange={e=>setApproved(e.target.checked)}/> I approve replacing {existing} existing attendance record(s).</label>}
          </>}
          {preview.extractedForReview && <label className={styles.notice}>
            <input type="checkbox" disabled={busy||dirty} checked={review} onChange={e=>setReview(e.target.checked)}/> I compared the scanned rows with the original sheet and verified the employees, dates and times.
          </label>}
          {error && <ErrorState message={error}/>}
          <div className={styles.actions}>
            <Button variant="ghost" disabled={stage==='saving'} onClick={close}>Cancel</Button>
            <Button variant={dirty?'primary':'secondary'} icon={RefreshCw} disabled={busy} busy={stage==='checking'} onClick={recheck}>Recheck rows</Button>
            <Button icon={Save} disabled={busy||blocked} busy={stage==='saving'} onClick={confirm}>Confirm &amp; save</Button>
          </div>
        </>}
      </div>
    </Dialog>
  </>;
}
