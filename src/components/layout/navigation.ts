import { BarChart3, Banknote, BriefcaseBusiness, Building2, CalendarCheck, CalendarDays, CircleUser, ClipboardList, Contact, Handshake, LayoutDashboard, ListTodo, PhoneCall, Plane, Target, UserCog, Users, type LucideIcon } from 'lucide-react';
import type { ModuleName } from '@/types';

export interface NavItem { href: string; label: string; icon: LucideIcon; perm?: string }
export interface NavSection { title?: string; items: NavItem[] }

export const NAVIGATION: Record<ModuleName, NavSection[]> = {
  hrms: [
    { items: [{ href: '/hrms/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
    { title: 'People', items: [{ href: '/hrms/employees', label: 'Employees', icon: Users, perm: 'employees.manage' }, { href: '/hrms/departments', label: 'Departments', icon: Building2, perm: 'employees.manage' }, { href: '/hrms/hr-managers', label: 'HR / Managers', icon: UserCog, perm: 'users.manage' }, { href: '/profile', label: 'My profile', icon: CircleUser }] },
    { title: 'Time', items: [{ href: '/hrms/attendance', label: 'Attendance', icon: CalendarCheck, perm: 'hrms.self' }, { href: '/hrms/leaves', label: 'Leave', icon: Plane, perm: 'hrms.self' }, { href: '/hrms/holidays', label: 'Holidays', icon: CalendarDays }] },
    { title: 'Work', items: [{ href: '/hrms/tasks', label: 'Tasks', icon: ListTodo, perm: 'hrms.self' }, { href: '/hrms/payroll', label: 'Payroll', icon: Banknote, perm: 'hrms.self' }] },
  ],
  crm: [
    { items: [{ href: '/crm/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
    { title: 'Sales', items: [{ href: '/crm/leads', label: 'Leads', icon: Target }, { href: '/crm/deals', label: 'Deals', icon: Handshake }, { href: '/crm/activities', label: 'Activities', icon: PhoneCall }] },
    { title: 'Customers', items: [{ href: '/crm/customers', label: 'Customers', icon: BriefcaseBusiness }, { href: '/crm/contacts', label: 'Contacts', icon: Contact }] },
    { title: 'Insights', items: [{ href: '/crm/reports', label: 'Reports', icon: BarChart3, perm: 'crm.all' }] },
  ],
};
NAVIGATION.hrms.push({title:'People operations',items:[
  {href:'/hrms/jobs',label:'Recruitment',icon:Users,perm:'employees.manage'},
  {href:'/hrms/candidates',label:'Candidates',icon:Users,perm:'employees.manage'},
  {href:'/hrms/lifecycle',label:'Onboarding & exit',icon:ClipboardList,perm:'employees.manage'},
  {href:'/hrms/reviews',label:'Performance',icon:Target,perm:'hrms.self'},
  {href:'/hrms/assets',label:'Assets',icon:BriefcaseBusiness,perm:'employees.manage'},
  {href:'/hrms/expenses',label:'Expenses',icon:Banknote,perm:'hrms.self'},
  {href:'/hrms/announcements',label:'Announcements',icon:ClipboardList},
  {href:'/hrms/reports',label:'Reports & analytics',icon:BarChart3,perm:'employees.manage'}
]});
NAVIGATION.crm.push({title:'Business operations',items:[
  {href:'/crm/products',label:'Products & services',icon:BriefcaseBusiness},
  {href:'/crm/quotations',label:'Quotations',icon:ClipboardList},
  {href:'/crm/invoices',label:'Invoices',icon:Banknote},
  {href:'/crm/payments',label:'Payments',icon:Banknote},
  {href:'/crm/projects',label:'Client projects',icon:ListTodo},
  {href:'/crm/tickets',label:'Support & complaints',icon:PhoneCall},
  {href:'/crm/contracts',label:'Contracts & renewals',icon:Handshake},
  {href:'/crm/targets',label:'Targets & achievements',icon:Target}
]});
export const MODULE_ICON: Record<ModuleName, LucideIcon> = { hrms: ClipboardList, crm: Handshake };
const CRUMBS: Record<string, string> = { hrms: 'HRMS', crm: 'CRM', leaves: 'Leave', settings: 'Settings', profile: 'My profile' };
const known = (segment: string) => CRUMBS[segment] ?? segment.charAt(0).toUpperCase() + segment.slice(1);

export function breadcrumbs(path: string): { label: string; href?: string }[] {
  const parts = path.split('/').filter(Boolean);
  return parts.map((part, i) => {
    const href = i === 0 && (part === 'hrms' || part === 'crm') ? `/${part}/dashboard` : `/${parts.slice(0, i + 1).join('/')}`;
    return { label: i === 2 ? 'Details' : known(part), href: i < parts.length - 1 ? href : undefined };
  });
}
/** Permission needed to open a path, or undefined when module access is enough. */
export const permissionFor = (path: string): string | undefined =>
  path.startsWith('/settings') ? 'company.manage' : Object.values(NAVIGATION).flat().flatMap((s) => s.items).find((i) => path.startsWith(i.href))?.perm;
