import type { ChangeType, Priority } from './types';

export const PRIORITIES: Priority[] = ['urgent', 'high', 'medium', 'low'];
export const PRIORITY_META: Record<Priority, { label: string; color: string; bg: string; text: string }> = {
  urgent: { label: 'Urgent', color: '#dc2626', bg: 'bg-[#fef2f2]', text: 'text-[#b91c1c]' },
  high:   { label: 'High',   color: '#ea580c', bg: 'bg-[#fff7ed]', text: 'text-[#c2410c]' },
  medium: { label: 'Medium', color: '#ca8a04', bg: 'bg-[#fefce8]', text: 'text-[#a16207]' },
  low:    { label: 'Low',    color: '#a1a1aa', bg: 'bg-[#f4f4f5]', text: 'text-[#52525b]' },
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
