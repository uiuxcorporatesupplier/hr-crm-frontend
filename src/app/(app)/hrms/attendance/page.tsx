'use client';
import { CalendarCheck, CalendarX, ChevronLeft, ChevronRight, Clock, Download, Pencil, Plane } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button, IconButton } from '@/components/common/Button';
import { SimpleTable, cell } from '@/components/common/DataTable';
import { Badge, Card, EmptyState, Loaded, PageHeader, StatCard } from '@/components/common/Display';
import { MonthPicker } from '@/components/common/MonthView';
import { Tabs } from '@/components/common/Tabs';
import { CheckInCard } from '@/components/hrms/CheckInCard';
import { AttendanceImport } from '@/components/hrms/AttendanceImport';
import { CorrectionForm } from '@/components/hrms/forms';
import { MonthAttendance } from '@/components/hrms/panels';
import { useSession } from '@/context/SessionContext';
import { useAction } from '@/hooks/useAction';
import { useApi } from '@/hooks/useApi';
import { formatHours, shiftDay } from '@/lib/format';
import { leaveLabel } from '@/lib/labels';
import { download } from '@/services/api';
import layout from '@/styles/layout.module.css';
import type { AttendanceDay, AttendanceSummary } from '@/types';

type Row = AttendanceDay & { employeeId: string; employeeName: string; employeeCode: string };

function Daily({ initial }: { initial?: string }) {
  const { fmt } = useSession();
  const today = fmt.today();
  const [date, setDate] = useState(initial ?? today);
  const state = useApi<{ date: string; summary: AttendanceSummary; rows: Row[] }>(`/hrms/attendance/daily?date=${date}`);
  const [editing, setEditing] = useState<{ employeeId?: string; date: string; status?: string; checkIn?: string; checkOut?: string } | null>(null);
  const local = (iso?: string | null) => (iso ? fmt.toLocalInput(iso).slice(11) : undefined);
  const edit = (r: Row) => setEditing({ employeeId: r.employeeId, date, status: r.status === 'not_joined' || r.status === 'upcoming' ? 'present' : r.status, checkIn: local(r.checkInAt), checkOut: local(r.checkOutAt) });
  return (
    <div className={layout.stack}>
      <div className={`${layout.row} ${layout.between}`}>
        <div className={layout.row}><IconButton icon={ChevronLeft} label="Previous day" onClick={() => setDate(shiftDay(date, -1))} /><input className={layout.input} type="date" aria-label="Attendance date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} /><IconButton icon={ChevronRight} label="Next day" disabled={date >= today} onClick={() => setDate(shiftDay(date, 1))} /></div>
        <Button variant="secondary" icon={Pencil} onClick={() => setEditing({ date, status: 'present', checkIn: fmt.toLocalInput(new Date().toISOString()).slice(11, 16) })}>Add attendance</Button>
      </div>
      <Loaded state={state} rows={8}>{({ summary: s, rows }) => (
        <>
          <div className={layout.stats}>
            <StatCard icon={CalendarCheck} tone="success" label="Present" value={s.present + s.halfDay} note={`${s.halfDay} half day`} />
            <StatCard icon={CalendarX} tone="error" label={date === today ? 'Not checked in' : 'Absent'} value={s.absent} />
            <StatCard icon={Plane} label="On leave" value={s.leave} />
            <StatCard icon={Clock} tone="warning" label="Late arrivals" value={s.late} />
          </div>
          <Card flush>
            {rows.length ? <SimpleTable label="Daily attendance" head={['Employee', 'Status', 'Check in', 'Check out', { text: 'Hours', right: true }, '']}>
              {rows.map((r) => (
                <tr key={r.employeeId}><td><Link className={cell.link} href={`/hrms/employees/${r.employeeId}`}>{r.employeeName}</Link><span className={cell.sub}>{r.employeeCode}</span></td>
                  <td><Badge code={r.status} text={r.status === 'absent' && date === today ? 'Not checked in' : undefined} /> {r.late && <Badge code="late" tone="warning" text={`Late ${r.lateMinutes} min`} />}{r.note && <span className={cell.sub}>{r.status === 'leave' ? leaveLabel(r.note) : r.note}</span>}</td>
                  <td>{fmt.time(r.checkInAt)}</td><td>{fmt.time(r.checkOutAt)}</td><td className={cell.right}>{formatHours(r.workedMinutes)}</td>
                  <td className={cell.right}><IconButton icon={Pencil} label={`Correct attendance of ${r.employeeName}`} onClick={() => edit(r)} /></td></tr>
              ))}
            </SimpleTable> : <EmptyState title="No active employees" message="Add employees to start recording attendance." />}
          </Card>
        </>
      )}</Loaded>
      {editing && <CorrectionForm initial={editing} onClose={() => setEditing(null)} onSaved={state.reload} />}
    </div>
  );
}

function SheetRow({employee,month}:{employee:{employeeId:string;employeeName:string;employeeCode:string};month:string}) {
  const {fmt}=useSession();
  const state=useApi<{days:{date:string;status:string;checkInAt:string|null;checkOutAt:string|null;note?:string}[]}>(`/hrms/attendance/monthly?month=${month}&employeeId=${employee.employeeId}`);
  const count=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();
  return <tr><th style={{position:'sticky',left:0,background:'#fff',padding:12,textAlign:'left',minWidth:180,borderBottom:'1px solid #e2e8f0',zIndex:1}}>{employee.employeeName}<small style={{display:'block',color:'#64748b'}}>{employee.employeeCode}</small></th>{Array.from({length:count},(_,i)=>{const d=state.data?.days.find(d=>d.date===`${month}-${String(i+1).padStart(2,'0')}`);return <td key={i} title={state.error??d?.note??d?.status} style={{padding:8,textAlign:'center',minWidth:72,border:'1px solid #e2e8f0',fontSize:12,whiteSpace:'nowrap'}}>{!d?(state.error?'Error':state.loading?'…':'—'):d.checkInAt||d.checkOutAt?<>{d.checkInAt?fmt.time(d.checkInAt):'—'}<br/>{d.checkOutAt?fmt.time(d.checkOutAt):'—'}</>:d.note?.includes('status: NA')?'NA':({present:'P',absent:'A',day_off:'WO',holiday:'H',leave:'L',half_day:'HD'}[d.status]??'—')}</td>;})}</tr>;
}

function Monthly({ initial }: { initial?: string }) {
  const { fmt } = useSession();
  const [month, setMonth] = useState((initial ?? fmt.today()).slice(0, 7));
  const state = useApi<(AttendanceSummary & { employeeId: string; employeeName: string; employeeCode: string })[]>(`/hrms/attendance/monthly-summary?month=${month}`);
  const { busy, run } = useAction();
  return (
    <div className={layout.stack}>
      <div className={`${layout.row} ${layout.between}`}><MonthPicker month={month} onChange={setMonth} /><Button variant="secondary" icon={Download} busy={busy} onClick={() => run(() => download(`/hrms/attendance/export?month=${month}`))}>Export CSV</Button></div>
      <Card flush><Loaded state={state} rows={8}>{(rows) => rows.length ? (
        <div style={{overflow:'auto',maxHeight:'70vh'}}><table style={{borderCollapse:'separate',borderSpacing:0,width:'100%'}}><caption style={{padding:16,fontWeight:600}}>Monthly attendance — {month} · In / Out</caption><thead><tr><th style={{padding:12,textAlign:'left'}}>Employee / Code</th>{Array.from({length:new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate()},(_,i)=><th key={i} style={{padding:10,background:'#f1f5f9',position:'sticky',top:0}}>{i+1}</th>)}</tr></thead><tbody>{rows.map(r=><SheetRow key={r.employeeId} employee={r} month={month}/>)}</tbody></table></div>
      ) : <EmptyState title="No active employees" />}</Loaded></Card>
      <details><summary>Monthly totals</summary><Card flush><Loaded state={state} rows={8}>{(rows) => rows.length ? (
        <SimpleTable label="Monthly attendance summary" head={['Employee', ...['Present', 'Half day', 'Absent', 'Leave', 'Late', 'Total hours'].map((text) => ({ text, right: true as const }))]}>
          {rows.map((r) => <tr key={r.employeeId}><td><Link className={cell.link} href={`/hrms/employees/${r.employeeId}`}>{r.employeeName}</Link><span className={cell.sub}>{r.employeeCode}</span></td>{[r.present, r.halfDay, r.absent, r.leave, r.late].map((n, i) => <td key={i} className={cell.right}>{n}</td>)}<td className={cell.right}>{formatHours(r.workedMinutes)}</td></tr>)}
        </SimpleTable>
      ) : <EmptyState title="No active employees" />}</Loaded></Card></details>
    </div>
  );
}

function Mine({ employeeId }: { employeeId: string }) {
  const [version, setVersion] = useState(0);
  return <div className={layout.stack}><CheckInCard onChange={() => setVersion((v) => v + 1)} /><MonthAttendance key={version} employeeId={employeeId} /></div>;
}

export default function AttendancePage() {
  const { can, user } = useSession();
  const manage = can('attendance.manage');
  const [tab, setTab] = useState(manage ? 'daily' : 'mine');
  const [imported, setImported] = useState<{date:string; id:string}>();
  const tabs = [...(manage ? [{ id: 'daily', label: 'Daily' }, { id: 'monthly', label: 'Monthly' }] : []), ...(user.employeeId ? [{ id: 'mine', label: 'My attendance' }] : [])];
  return (
    <>
      <PageHeader title="Attendance" subtitle={manage ? 'Check-ins, working hours and corrections' : 'Your check-ins and working hours'}>{manage && <AttendanceImport onSaved={(date,id) => { setImported({ date, id }); if (tab === 'mine') setTab('daily'); }} />}</PageHeader>
      {tabs.length === 0 ? <EmptyState title="Your account is not linked to an employee profile" message="Ask the company owner to link it in Settings." /> : (
        <Tabs label="Attendance views" tabs={tabs} active={tab} onChange={setTab}>
          {tab === 'daily' && <Daily key={imported?.id} initial={imported?.date} />}{tab === 'monthly' && <Monthly key={imported?.id} initial={imported?.date} />}{tab === 'mine' && user.employeeId && <Mine employeeId={user.employeeId} />}
        </Tabs>
      )}
    </>
  );
}
