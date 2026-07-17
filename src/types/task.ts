export const taskStatuses = [
  'Inbox',
  'Next',
  'In Progress',
  'Waiting',
  'Someday',
  'Done',
] as const;

export const taskPriorities = ['High', 'Medium', 'Low'] as const;
export const taskAreas = ['Work', 'Personal', 'Home', 'Errands'] as const;

export type TaskStatus = (typeof taskStatuses)[number];
export type TaskPriority = (typeof taskPriorities)[number];
export type TaskArea = (typeof taskAreas)[number];

export interface TaskRelation {
  id: string;
}

export interface Task {
  id: string;
  url: string;
  task: string;
  status: TaskStatus | null;
  priority: TaskPriority | null;
  area: TaskArea | null;
  due: string | null;
  notes: string;
  blockedBy: TaskRelation[];
  blocking: TaskRelation[];
  createdTime: string;
  lastEditedTime: string;
}

export interface TaskDetails extends Task {
  content: string;
  contentTruncated: boolean;
}
