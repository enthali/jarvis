// Implementation: SPEC_PIM_ITASKPROVIDER
// Requirements: REQ_PIM_TASKPROVIDER

export type TaskStatus =
    | "notStarted" | "inProgress" | "completed"
    | "deferred" | "waitingOnOther";

export type TaskPriority = "low" | "normal" | "high";

export const DEFAULT_TASK_LIST = '@Default';

export interface TaskListInfo {
    account: string;
    list: string;
    isDefault: boolean;
}

export interface TaskQuery {
    /** Optional list keys (`<provider>:<account>:<list>`) to include; omitted means all lists. */
    listKeys?: string[];
    account?: string;
    list?: string;
}

export interface Task {
    id: string;               // provider-specific unique ID
    subject: string;
    dueDate?: string;         // ISO date string (YYYY-MM-DD)
    status: TaskStatus;
    priority: TaskPriority;
    isComplete: boolean;      // explicit completion flag — independent of status
    completedDate?: string;   // read-only; side-effect of isComplete → true
    body?: string;            // optional, loaded on-demand only
    categories: string[];     // link to Jarvis projects/events via category name
    scope?: string;           // Actor name the User assigned; omitted when none
    account?: string;         // short provider account handle
    list?: string;            // task list/folder name ('@Default' for default list)
    source: string;           // provider identifier
}

export interface ITaskProvider {
    readonly source: string;
    listTaskLists?(): Promise<TaskListInfo[]>;
    getTasks(query?: TaskQuery): Promise<Task[]>;
    setTask(task: Partial<Task>): Promise<Task>;
    modifyTask(id: string, changes: Partial<Task>): Promise<void>;
    deleteTask(id: string): Promise<void>;
}
