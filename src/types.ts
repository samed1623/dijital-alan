export type RepoVisibility = 'public' | 'private';
export type IssueLabel = 'bug' | 'ozellik' | 'tasarim' | 'soru';
export type IssueStatus = 'open' | 'closed';
export type PullRequestStatus = 'open' | 'merged' | 'closed';
export type SnippetCategory = 'hook' | 'api' | 'css' | 'veri' | 'cli' | 'algoritma';
export type ResourceCategory = 'dokuman' | 'kutuphane' | 'arac' | 'egitim' | 'tasarim';
export type AccentTheme = 'emerald' | 'ocean' | 'amber' | 'coral';

export interface Repo {
  id: string;
  name: string;
  description: string;
  language: string;
  tags?: string[];
  visibility: RepoVisibility;
  isPublic: boolean;
  defaultBranch: string;
  readme: string;
  forkedFrom?: string;
  ownerId: string;
  ownerName: string;
  ownerPhoto?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RepoFile {
  id: string;
  repoId: string;
  ownerId: string;
  repoIsPublic: boolean;
  path: string;
  content: string;
  language: string;
  commitMessage: string;
  updatedAt: string;
}

export interface CommitEntry {
  id: string;
  repoId: string;
  ownerId: string;
  authorName: string;
  repoIsPublic: boolean;
  sha: string;
  message: string;
  filePath: string;
  additions: number;
  deletions: number;
  diffPatch?: string;
  createdAt: string;
}

export interface IssueItem {
  id: string;
  repoId: string;
  repoOwnerId: string;
  ownerId: string;
  authorName: string;
  repoIsPublic: boolean;
  title: string;
  body: string;
  label: IssueLabel;
  status: IssueStatus;
  createdAt: string;
}

export interface IssueComment {
  id: string;
  issueId: string;
  repoId: string;
  repoOwnerId: string;
  ownerId: string;
  authorName: string;
  repoIsPublic: boolean;
  body: string;
  createdAt: string;
}

export interface PullRequestItem {
  id: string;
  repoId: string;
  repoOwnerId: string;
  ownerId: string;
  authorName: string;
  repoIsPublic: boolean;
  title: string;
  description: string;
  sourceBranch: string;
  targetBranch: string;
  filePath: string;
  proposedContent: string;
  diffPatch: string;
  additions: number;
  deletions: number;
  status: PullRequestStatus;
  createdAt: string;
  mergedAt: string;
}

export interface ReleaseItem {
  id: string;
  repoId: string;
  ownerId: string;
  authorName: string;
  repoIsPublic: boolean;
  tagName: string;
  title: string;
  notes: string;
  prerelease: boolean;
  createdAt: string;
}

export interface StarRecord {
  id: string;
  repoId: string;
  ownerId: string;
  repoIsPublic: boolean;
  createdAt: string;
}

export interface Snippet {
  id: string;
  title: string;
  description: string;
  code: string;
  language: string;
  category: SnippetCategory;
  isPublic: boolean;
  ownerId: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface DevResource {
  id: string;
  title: string;
  url: string;
  note: string;
  category: ResourceCategory;
  isPublic: boolean;
  ownerId: string;
  authorName: string;
  createdAt: string;
}

export interface DeveloperProfile {
  uid: string;
  isPublic: boolean;
  displayName: string;
  handle: string;
  bio: string;
  location: string;
  websiteUrl: string;
  githubHandle: string;
  pinnedRepoIds: string[];
  updatedAt: string;
}

export const LANGUAGES = [
  'TypeScript',
  'JavaScript',
  'Python',
  'HTML/CSS',
  'PHP',
  'XML',
  'Kotlin',
  'Go',
  'Rust',
  'Bash',
  'SQL',
  'Markdown'
] as const;

export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178C6',
  JavaScript: '#F1E05A',
  Python: '#3572A5',
  'HTML/CSS': '#E34C26',
  PHP: '#777BB4',
  XML: '#0060AC',
  Template: '#A371F7',
  JSON: '#E3B341',
  Config: '#8B949E',
  Görsel: '#DB61A2',
  Font: '#56D364',
  Metin: '#8B949E',
  Kotlin: '#F18E33',
  Go: '#00ADD8',
  Rust: '#DEA584',
  Bash: '#4EAA25',
  SQL: '#E38C00',
  Markdown: '#3FB950'
};

export const ISSUE_LABEL_META: Record<
  IssueLabel,
  { text: string; bg: string; fg: string }
> = {
  bug: { text: 'Hata', bg: 'rgba(248,81,73,0.16)', fg: '#F85149' },
  ozellik: { text: 'Özellik', bg: 'rgba(63,185,80,0.16)', fg: '#3FB950' },
  tasarim: { text: 'Tasarım', bg: 'rgba(88,166,255,0.16)', fg: '#58A6FF' },
  soru: { text: 'Soru', bg: 'rgba(227,179,65,0.16)', fg: '#E3B341' }
};

export const SNIPPET_CATEGORY_META: Record<
  SnippetCategory,
  { text: string; fg: string; bg: string }
> = {
  hook: { text: 'Hook / UI', fg: '#58A6FF', bg: 'rgba(88,166,255,0.15)' },
  api: { text: 'API / Ağ', fg: '#3FB950', bg: 'rgba(63,185,80,0.15)' },
  css: { text: 'CSS / Animasyon', fg: '#F18E33', bg: 'rgba(241,142,51,0.15)' },
  veri: { text: 'Veri / SQL', fg: '#E3B341', bg: 'rgba(227,179,65,0.15)' },
  cli: { text: 'Shell / CLI', fg: '#79C0FF', bg: 'rgba(121,192,255,0.15)' },
  algoritma: { text: 'Algoritma', fg: '#F85149', bg: 'rgba(248,81,73,0.15)' }
};

export const RESOURCE_CATEGORY_META: Record<
  ResourceCategory,
  { text: string; fg: string; bg: string }
> = {
  dokuman: { text: 'Doküman', fg: '#58A6FF', bg: 'rgba(88,166,255,0.15)' },
  kutuphane: { text: 'Kütüphane', fg: '#3FB950', bg: 'rgba(63,185,80,0.15)' },
  arac: { text: 'Araç', fg: '#E3B341', bg: 'rgba(227,179,65,0.15)' },
  egitim: { text: 'Rehber', fg: '#F18E33', bg: 'rgba(241,142,51,0.15)' },
  tasarim: { text: 'Tasarım', fg: '#79C0FF', bg: 'rgba(121,192,255,0.15)' }
};
