'use client';
import { useParams } from 'next/navigation';
import { EmployeeProfile } from '@/components/hrms/EmployeeProfile';

export default function EmployeePage() { return <EmployeeProfile employeeId={useParams<{ id: string }>().id} />; }
