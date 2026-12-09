export type Priority = 'urgent' | 'high' | 'medium' | 'low';
export type ChangeType = 'port' | 'redesign' | 'new' | 'fix' | 'remove' | 'verify';

export interface Member { id: string; username: string; email?: string; display_name: string; role: string; color: string; title: string | null; }
export interface Board { id: string; name: string; description: string | null; color: string; icon: string; position: number; created_by: string | null; created_at: string; updated_at: string; }
export interface Column { id: string; board_id: string; name: string; color: string; position: number; is_done: boolean; wip_limit: number | null; created_by: string | null; created_at: string; }
export interface Card {
  id: string; board_id: string; column_id: string; title: string; description: string | null;
  section: string | null; category: string | null; change_type: ChangeType | null; change_notes: string | null;
  old_url: string | null; new_url: string | null; priority: Priority; labels: string[];
  start_date: string | null; due_date: string | null; position: number;
  /** first assignee (kept in sync by the database) */
  assignee_id: string | null;
  /** everyone assigned to the card */
  assignee_ids: string[];
  assigned_by: string | null; assigned_at: string | null;
  created_by: string | null; updated_by: string | null; completed_at: string | null; created_at: string; updated_at: string;
}
export interface ChecklistItem { id: string; card_id: string; text: string; done: boolean; position: number; done_by: string | null; done_at: string | null; created_by: string | null; created_at: string; }
export interface Comment { id: string; card_id: string; author_id: string | null; body: string; created_at: string; updated_at: string; }
export interface Activity { id: number; board_id: string | null; card_id: string | null; actor_id: string | null; action: string; entity: string; summary: string; details: Record<string, unknown>; created_at: string; }

export interface Dependency { card_id: string; depends_on: string; created_by: string | null; created_at: string; }
export interface Notification {
  id: number; recipient_id: string; actor_id: string | null; card_id: string | null; board_id: string | null;
  kind: string; card_title: string | null; message: string; read_at: string | null; created_at: string;
}

export interface DB {
  team_members: Member[]; boards: Board[]; board_columns: Column[]; cards: Card[];
  checklist_items: ChecklistItem[]; comments: Comment[]; activity_log: Activity[];
  card_dependencies: Dependency[]; notifications: Notification[];
}
