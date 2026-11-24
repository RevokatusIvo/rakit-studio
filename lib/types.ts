export type ProviderType =
  | "openai"
  | "anthropic"
  | "gemini"
  | "compatible"
  | "ollama";
export type LocalAgent = "codex" | "claude-code";
export type Stage =
  | "clarify"
  | "prd"
  | "tasks"
  | "design"
  | "architecture"
  | "chat"
  | "qa"
  | "handover";
export type DocKind = "prd" | "design" | "architecture" | "qa" | "handover";
export type TaskStatus = "todo" | "doing" | "done" | "failed";
export type Provider = {
  id: string;
  name: string;
  type: ProviderType;
  model: string;
  baseUrl: string;
  maxTokens: number;
  temperature: number;
  hasKey?: boolean;
  apiKey?: string;
  anthropicVersion?: string;
  workspaceId?: string;
  apiStyle?: "responses" | "chat";
  tokenField?: "max_tokens" | "max_completion_tokens";
  extraBody?: Record<string, unknown>;
  localAgent?: LocalAgent;
  /** Server-only: never accepted from a provider form. */
  localOwnerId?: string;
};
export type Question = { id: string; question: string; answer: string };
export type Project = {
  id: string;
  name: string;
  client: string;
  description: string;
  brief: string;
  category: string;
  status: "planning" | "building" | "delivered" | "archived";
  color: string;
  stack: string;
  budget: string;
  deadline: string;
  questions: Question[];
  designHtml: string;
  designNotes: string;
  createdAt: string;
  updatedAt: string;
};
export type Doc = {
  id: string;
  projectId: string;
  kind: DocKind;
  content: string;
  version: number;
  source: string;
  createdAt: string;
  prototype?: string;
};
export type Task = {
  id: string;
  title: string;
  feature: string;
  phase: number;
  layer: string;
  order: number;
  description: string;
  acceptance: string[];
  depends_on: string[];
  files: string[];
  status: TaskStatus;
  note: string;
  updatedAt: string;
};
export type Chat = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  provider: string;
};
export type Reference = {
  id: string;
  name: string;
  type: string;
  text: string;
  data: string;
  createdAt: string;
};
export type Usage = {
  id: string;
  stage: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
  createdAt: string;
};
export type Workspace = {
  project: Project;
  docs: Doc[];
  tasks: Task[];
  chats: Chat[];
  references: Reference[];
  usage: Usage[];
};
export type Profile = { id: string; name: string; email: string };
