const LABELS: Record<string, string> = {
  ADMIN: 'Admin', HR: 'HR', MANAGER: 'Manager', EMPLOYEE: 'Employee',
  full_time: 'Full-time', part_time: 'Part-time', half_day: 'Half day', day_off: 'Day off', not_joined: 'Not joined',
  casual: 'Casual leave', sick: 'Sick leave', paid_leave: 'Paid leave', unpaid: 'Unpaid leave', follow_up: 'Follow-up', in_progress: 'In progress',
};
/** Turns stored codes such as "new_opportunity" into display text. */
export const label = (code?: string | null) => (code ? LABELS[code] ?? code.charAt(0).toUpperCase() + code.slice(1).replaceAll('_', ' ') : '—');
export const leaveLabel = (type: string) => (type === 'paid' ? 'Paid leave' : label(type));

export const options = (codes: readonly string[], text: (code: string) => string = label) => codes.map((value) => ({ value, label: text(value) }));

export const ROLES = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'] as const;
export const EMPLOYEE_STATUS = ['active', 'inactive'];
export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'intern'];
export const ATTENDANCE_STATUS = ['present', 'half_day', 'absent', 'leave', 'holiday', 'day_off'];
export const LEAVE_TYPES = ['casual', 'sick', 'paid', 'unpaid'];
export const LEAVE_STATUS = ['pending', 'approved', 'rejected', 'cancelled'];
export const PAYROLL_STATUS = ['draft', 'approved', 'paid'];
export const TASK_STATUS = ['pending', 'in_progress', 'completed'];
export const PRIORITIES = ['low', 'medium', 'high'];
export const LEAD_SOURCES = ['website', 'referral', 'social_media', 'direct_inquiry', 'cold_outreach', 'other'];
export const LEAD_STATUS = ['new', 'contacted', 'qualified', 'converted', 'lost'];
export const CUSTOMER_STATUS = ['active', 'inactive'];
export const DEAL_STAGES = ['new_opportunity', 'discussion', 'proposal', 'negotiation', 'won', 'lost'];
export const ACTIVITY_TYPES = ['call', 'meeting', 'email', 'follow_up', 'note'];

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';
const TONES: Record<string, Tone> = {
  active: 'success', present: 'success', approved: 'success', paid: 'success', completed: 'success', won: 'success', converted: 'success',
  pending: 'warning', half_day: 'warning', draft: 'neutral', medium: 'warning', negotiation: 'warning',
  absent: 'error', rejected: 'error', lost: 'error', high: 'error', leave: 'accent', in_progress: 'accent', new: 'accent', qualified: 'accent', holiday: 'accent', proposal: 'accent',
};
export const tone = (code: string): Tone => TONES[code] ?? 'neutral';
