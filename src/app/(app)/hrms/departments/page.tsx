'use client';
import { useSearchParams } from 'next/navigation';
import { DepartmentEmployees, DepartmentList } from '@/components/hrms/Departments';
import { useSession } from '@/context/SessionContext';

export default function DepartmentsPage() {
  const { departments } = useSession();
  const id = useSearchParams().get('id');
  const selected = departments.find((d) => d.id === id);
  return selected ? <DepartmentEmployees key={selected.id} department={selected} /> : <DepartmentList />;
}
