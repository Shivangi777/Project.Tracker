import type { ChangeType, Priority } from './types';

export const PRIORITIES: Priority[] = ['urgent', 'high', 'medium', 'low'];
export const PRIORITY_META: Record<Priority, { label: string; color: string; bg: string; text: string }> = {
  urgent: { label: 'Urgent', color: '#ef4444', bg: 'bg-red-50', text: 'text-red-700' },
  high:   { label: 'High',   color: '#f97316', bg: 'bg-orange-50', text: 'text-orange-700' },
  medium: { label: 'Medium', color: '#eab308', bg: 'bg-amber-50', text: 'text-amber-700' },
  low:    { label: 'Low',    color: '#94a3b8', bg: 'bg-slate-100', text: 'text-slate-600' },
};
export const CHANGE_TYPES: Record<ChangeType, string> = {
  port: 'Port as-is', redesign: 'Redesign', new: 'New on v2', fix: 'Fix (bug on old)', remove: 'Remove', verify: 'Verify on v2',
};
export const CATEGORIES = ['Content', 'Design', 'Functionality', 'Integration', 'Performance', 'SEO', 'Routing', 'QA', 'Launch', 'Compliance'];
export const SWATCHES = ['#1593b8', '#0f3a5f', '#3b82f6', '#7c5cff', '#ec4899', '#ef4444', '#f97316', '#f59e0b', '#10b981', '#14b8a6', '#64748b'];
export const DEFAULT_COLUMNS: [string, string, boolean][] = [
  ['Backlog', '#94a3b8', false], ['To Do', '#3b82f6', false], ['In Progress', '#f59e0b', false],
  ['In Review', '#8b5cf6', false], ['Blocked', '#ef4444', false], ['Done', '#10b981', true],
];
export const LOGIN_DOMAIN = process.env.NEXT_PUBLIC_LOGIN_EMAIL_DOMAIN || 'team.gteams.ai';
