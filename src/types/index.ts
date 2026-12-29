export type ModuleName = 'hrms' | 'crm';
export type Role = 'ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';

export interface Option { id: string; name: string; archived?: boolean }
export interface CompanySettings {
  companyName: string; email: string | null; phone: string | null; address: string | null; currency: string; timezone: string;
  workingDays: number[]; officeStart: string; officeEnd: string; graceMinutes: number; halfDayMinutes: number;
  leaveAllowances: { casual: number; sick: number; paid: number };
}
export interface Session {
  user: { uid: string; email: string; displayName: string; loginId: string | null; mustChangePassword: boolean; roles: Role[]; permissions: string[]; employeeId: string | null };
  settings: CompanySettings; logo: string | null; departments: Option[]; designations: Option[];
}

interface Base { id: string; createdAt?: string; updatedAt?: string; archived?: boolean }
export interface Employee extends Base {
  employeeCode: string; fullName: string; email?: string | null; phone?: string | null; departmentId?: string | null; designationId?: string | null;
  joiningDate: string; employmentType: string; reportingManagerId?: string | null; reportingManagerName?: string | null; workLocation?: string | null; status: string;
  emergencyContactName?: string | null; emergencyContactPhone?: string | null; internalNotes?: string | null;
}
export interface AttendanceDay { date: string; status: string; checkInAt?: string | null; checkOutAt?: string | null; workedMinutes?: number | null; late: boolean; lateMinutes: number; note?: string | null; source?: string | null }
export interface AttendanceSummary { present: number; halfDay: number; absent: number; leave: number; holiday: number; late: number; workedMinutes: number }
export interface Leave extends Base { employeeId: string; employeeName: string; type: string; startDate: string; endDate: string; days: number; reason?: string | null; status: string; remarks?: string | null; decidedByName?: string | null; decidedAt?: string | null }
export interface LeaveBalance { type: string; allowance: number | null; used: number; pending: number; available: number | null }
export interface Payroll extends Base {
  employeeId: string; employeeName: string; employeeCode: string; departmentId?: string | null; designationId?: string | null; month: string;
  basicSalary: number; allowances: number; bonus: number; deductions: number; netSalary: number; status: string; paymentDate?: string | null; paymentReference?: string | null; remarks?: string | null;
}
export interface Task extends Base { title: string; description?: string | null; assigneeId: string; assigneeName: string; priority: string; startDate?: string | null; dueDate: string; status: string; completedAt?: string | null; remarks?: string | null }
export interface Holiday extends Base { name: string; date: string; description?: string | null }
export interface Lead extends Base {
  leadCode: string; fullName: string; companyName?: string | null; email?: string | null; phone?: string | null; source: string; service?: string | null; estimatedValue: number;
  assignedTo: string; assignedToName: string; status: string; nextFollowUpDate?: string | null; notes?: string | null; customerId?: string | null; convertedAt?: string | null;
}
export interface Contact extends Base { fullName: string; email?: string | null; phone?: string | null; designation?: string | null; customerId: string; customerName: string; notes?: string | null }
export interface Customer extends Base {
  customerCode: string; name: string; email?: string | null; phone?: string | null; website?: string | null; address?: string | null; industry?: string | null; services?: string | null;
  assignedTo: string; assignedToName: string; status: string; notes?: string | null; primaryContactId?: string | null; primaryContactName?: string | null; leadId?: string | null;
}
export interface Deal extends Base {
  title: string; customerId?: string | null; leadId?: string | null; relatedName: string; value: number; expectedCloseDate?: string | null; assignedTo: string; assignedToName: string;
  stage: string; service?: string | null; notes?: string | null; closedAt?: string | null; lostReason?: string | null;
}
export interface Activity extends Base {
  title: string; type: string; relatedType: 'lead' | 'customer'; relatedId: string; relatedName: string; assignedTo: string; assignedToName: string; dueAt: string; status: string; completedAt?: string | null; notes?: string | null;
}
export interface AppUser extends Base { email: string; displayName: string; roles: Role[]; employeeId?: string | null; employeeName?: string | null; active: boolean }
export interface AuditEntry { id: string; action: string; entity: string; entityId: string; summary: string; fields: string[]; actorName: string; createdAt: string }
