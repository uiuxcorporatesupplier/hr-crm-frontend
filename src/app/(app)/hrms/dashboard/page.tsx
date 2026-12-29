'use client';
import { useSession } from '@/context/SessionContext';
import { EmployeeDashboard } from '@/components/hrms/EmployeeDashboard';
import { HrDashboard } from '@/components/hrms/HrDashboard';

export default function HrmsDashboardPage() {
  const { can } = useSession();
  return can('attendance.manage') ? <HrDashboard /> : <EmployeeDashboard />;
}
