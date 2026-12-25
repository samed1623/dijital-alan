import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CircleDot,
  Code2,
  Download,
  DownloadCloud,
  ExternalLink,
  FolderArchive,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  GitFork,
  GitMerge,
  GitPullRequest,
  Globe,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Palette,
  Pin,
  Plus,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Tag,
  Trash2,
  UserRound,
  Volume2,
  VolumeX,
  Wrench,
  XCircle
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  isEmbeddedContext,
  OperationType,
  signInWithGoogle,
  signOutUser
} from './firebase';
import {
  ISSUE_LABEL_META,
  LANGUAGE_COLORS,
  type AccentTheme,
  type CommitEntry,
  type DeveloperProfile,
  type DevResource,
  type IssueComment,
  type IssueItem,
  type IssueLabel,
  type PullRequestItem,
  type ReleaseItem,
  type Repo,
  type RepoFile,
  type RepoVisibility,
  type ResourceCategory,
  type Snippet,
  type SnippetCategory,
  type StarRecord
} from './types';
import {
  computeLineDiff,
  detectLanguageFromPath,
  formatRelativeTimeTr,
  generateShortSha
} from './utils/syntax';
import {
  isSoundEnabled,
  playCommitSuccess,
  playStarSound,
  playTap,
  setSoundEnabled
} from './utils/sound';
import { downloadRepoAsZip } from './utils/zip';
import type { PreparedUploadFile } from './utils/unzip';
import { decodeLabShare } from './utils/labShare';
import { HeroWave } from './components/HeroWave';
import { ContributionGraph } from './components/ContributionGraph';
import { CodeViewer } from './components/CodeViewer';
import { MarkdownView } from './components/MarkdownView';
import { SnippetLibrary } from './components/SnippetLibrary';
import { DevToolsView, type ToolTab } from './components/DevToolsView';
import { CommandPalette } from './components/CommandPalette';
import { LanguageBar } from './components/LanguageBar';
import type {
  CommitFromLabPayload,
  PlaygroundPayload
} from './components/CodePlayground';
import {
  GitHubImportModal,
  type ImportedGitHubRepoPayload
} from './components/GitHubImportModal';
import { ProfileModal } from './components/ProfileModal';
import { CreateReleaseModal } from './components/ReleaseModal';
import { CommitDiffView } from './components/CommitDiffView';
import { PullRequestModal } from './components/PullRequestModal';
import { FileTreeView } from './components/FileTreeView';
import { GitHubUploadView } from './components/GitHubUploadView';
import { CodeShotModal, type CodeShotPayload } from './components/CodeShotModal';
import { ActivityFeed } from './components/ActivityFeed';
import { ReadmeEditor } from './components/ReadmeEditor';
import {
  CreateFileModal,
  CreateIssueModal,
  CreateRepoModal,
  CreateResourceModal,
  CreateSnippetModal
} from './components/Modals';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const ACCENT_CYCLE: { id: AccentTheme; label: string; dot: string }[] = [
  { id: 'emerald', label: 'Zümrüt', dot: '#3FB950' },
  { id: 'ocean', label: 'Okyanus', dot: '#388BFD' },
  { id: 'amber', label: 'Kehribar', dot: '#E3B341' },
  { id: 'coral', label: 'Mercan', dot: '#F18E33' }
];

type MainSection = 'repos' | 'snippets' | 'tools';
type HomeFilter = 'all' | 'mine' | 'starred';
type RepoTab = 'code' | 'commits' | 'prs' | 'issues' | 'releases' | 'readme';

export default function App() {
  const [section, setSection] = useState<MainSection>('repos');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [accent, setAccent] = useState<AccentTheme>(() => {
    try {
      const saved = localStorage.getItem('samedhub-accent') as AccentTheme | null;
      if (saved && ['emerald', 'ocean', 'amber', 'coral'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'emerald';
  });
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(isSoundEnabled());
  const [user, setUser] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState<{
    message: string;
    showExternalLink: boolean;
  } | null>(null);

  // Realtime collections merged from public + owner queries
  const [publicRepos, setPublicRepos] = useState<Repo[]>([]);
  const [privateOwnedRepos, setPrivateOwnedRepos] = useState<Repo[]>([]);
  const [reposLoaded, setReposLoaded] = useState(false);

  const [publicStars, setPublicStars] = useState<StarRecord[]>([]);
  const [ownedStars, setOwnedStars] = useState<StarRecord[]>([]);

  const [publicCommits, setPublicCommits] = useState<CommitEntry[]>([]);
  const [ownedCommits, setOwnedCommits] = useState<CommitEntry[]>([]);

  const [publicSnippets, setPublicSnippets] = useState<Snippet[]>([]);
  const [ownedSnippets, setOwnedSnippets] = useState<Snippet[]>([]);

  const [publicResources, setPublicResources] = useState<DevResource[]>([]);
  const [ownedResources, setOwnedResources] = useState<DevResource[]>([]);
  const [profiles, setProfiles] = useState<DeveloperProfile[]>([]);

  // Active repo detail collections
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);
  const [repoTab, setRepoTab] = useState<RepoTab>('code');
  const [repoFiles, setRepoFiles] = useState<RepoFile[]>([]);
  const [repoIssues, setRepoIssues] = useState<IssueItem[]>([]);
  const [repoComments, setRepoComments] = useState<IssueComment[]>([]);
  const [repoPullRequests, setRepoPullRequests] = useState<PullRequestItem[]>([]);
  const [repoReleases, setRepoReleases] = useState<ReleaseItem[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [issueFilter, setIssueFilter] = useState<'open' | 'closed'>('open');
  const [prFilter, setPrFilter] = useState<'open' | 'merged' | 'closed'>('open');
  const [expandedCommitId, setExpandedCommitId] = useState<string | null>(null);
  const [expandedPrId, setExpandedPrId] = useState<string | null>(null);
  const [expandedIssueId, setExpandedIssueId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  // Home filters
  const [homeFilter, setHomeFilter] = useState<HomeFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [langFilter, setLangFilter] = useState<string>('Tümü');

  // Modals & UI feedback
  const [showPalette, setShowPalette] = useState(false);
  const [showNewRepo, setShowNewRepo] = useState(false);
  const [showGitHubImport, setShowGitHubImport] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showNewFile, setShowNewFile] = useState(false);
  const [showNewPr, setShowNewPr] = useState(false);
  const [showNewIssue, setShowNewIssue] = useState(false);
  const [showNewRelease, setShowNewRelease] = useState(false);
  const [showNewSnippet, setShowNewSnippet] = useState(false);
  const [showNewResource, setShowNewResource] = useState(false);
  const [codeShotPayload, setCodeShotPayload] = useState<CodeShotPayload | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string>('');
  const [repoDir, setRepoDir] = useState<string>('');
  const [showUploadView, setShowUploadView] = useState(false);
  const [mergingPrId, setMergingPrId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [forking, setForking] = useState(false);
  const [editingReadme, setEditingReadme] = useState(false);
  const [poppedStarRepo, setPoppedStarRepo] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [requestedToolTab, setRequestedToolTab] = useState<ToolTab | null>(null);
  const [playgroundPayload, setPlaygroundPayload] =
    useState<PlaygroundPayload | null>(null);

  const openInPlayground = (payload: PlaygroundPayload) => {
    setPlaygroundPayload(payload);
    setRequestedToolTab('playground');
    setSection('tools');
    setSelectedRepoId(null);
    notify(`${payload.title || 'Kod'} Kod Lab’da açıldı`);
  };

  const toastTimerRef = useRef<number | null>(null);
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const tabIndicatorRef = useRef<HTMLDivElement | null>(null);
  const bottomNavRef = useRef<HTMLDivElement | null>(null);
  const bottomIndicatorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRepoDir('');
    setShowUploadView(false);
  }, [selectedRepoId]);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (accent === 'emerald') {
      document.documentElement.removeAttribute('data-accent');
    } else {
      document.documentElement.setAttribute('data-accent', accent);
    }
    try {
      localStorage.setItem('samedhub-accent', accent);
    } catch {
      // ignore
    }
  }, [accent]);

  const [appFullscreen, setAppFullscreen] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setAppFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  const toggleAppFullscreen = async () => {
    playTap(560);
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) await doc.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (root.requestFullscreen) await root.requestFullscreen();
        else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
        else {
          notify('Bu tarayıcıda tam ekran için Ana Ekrana Ekle (PWA) kullanabilirsin');
        }
      }
    } catch {
      notify('Tam ekran geçişi tarayıcı tarafından engellendi');
    }
  };

  // Load shared live Kod Lab project from ?lab=... URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const labToken = params.get('lab');
    if (!labToken) return;
    decodeLabShare(labToken).then((shared) => {
      if (!shared) return;
      setPlaygroundPayload({
        mode: shared.m,
        code: '',
        sharedState: shared
      });
      setRequestedToolTab('playground');
      setSection('tools');
      setSelectedRepoId(null);
      notify('Paylaşılan Kod Lab projesi açıldı!');
      try {
        const cleanUrl = `${window.location.pathname}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      } catch {
        // ignore history restrictions
      }
    });
  }, []);

  useEffect(() => {
    if (isEmbeddedContext()) {
      setAuthNotice({
        message:
          'Giriş penceresi gömülü önizlemede engellenirse yeni sekmede açabilirsin.',
        showExternalLink: true
      });
    }
  }, []);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Auth listener + owner-scoped Firestore listeners
  useEffect(() => {
    let unsubOwnedRepos: Unsubscribe | null = null;
    let unsubOwnedStars: Unsubscribe | null = null;
    let unsubOwnedCommits: Unsubscribe | null = null;
    let unsubOwnedSnippets: Unsubscribe | null = null;
    let unsubOwnedResources: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      unsubOwnedRepos?.();
      unsubOwnedStars?.();
      unsubOwnedCommits?.();
      unsubOwnedSnippets?.();
      unsubOwnedResources?.();
      unsubOwnedRepos = null;
      unsubOwnedStars = null;
      unsubOwnedCommits = null;
      unsubOwnedSnippets = null;
      unsubOwnedResources = null;

      if (!nextUser) {
        setPrivateOwnedRepos([]);
        setOwnedStars([]);
        setOwnedCommits([]);
        setOwnedSnippets([]);
        setOwnedResources([]);
        return;
      }

      unsubOwnedRepos = onSnapshot(
        query(collection(db, 'repos'), where('ownerId', '==', nextUser.uid)),
        (snap) => {
          setPrivateOwnedRepos(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Repo, 'id'>) }))
          );
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'repos');
          setErrorBanner('Kişisel repolar okunurken bir izin hatası oluştu.');
        }
      );

      unsubOwnedStars = onSnapshot(
        query(collection(db, 'stars'), where('ownerId', '==', nextUser.uid)),
        (snap) => {
          setOwnedStars(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<StarRecord, 'id'>)
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'stars')
      );

      unsubOwnedCommits = onSnapshot(
        query(collection(db, 'commits'), where('ownerId', '==', nextUser.uid)),
        (snap) => {
          setOwnedCommits(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommitEntry, 'id'>)
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'commits')
      );

      unsubOwnedSnippets = onSnapshot(
        query(collection(db, 'snippets'), where('ownerId', '==', nextUser.uid)),
        (snap) => {
          setOwnedSnippets(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Snippet, 'id'>)
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'snippets')
      );

      unsubOwnedResources = onSnapshot(
        query(collection(db, 'resources'), where('ownerId', '==', nextUser.uid)),
        (snap) => {
          setOwnedResources(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<DevResource, 'id'>)
            }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'resources')
      );
    });

    return () => {
      unsubAuth();
      unsubOwnedRepos?.();
      unsubOwnedStars?.();
      unsubOwnedCommits?.();
      unsubOwnedSnippets?.();
      unsubOwnedResources?.();
    };
  }, []);

  // Public Firestore listeners
  useEffect(() => {
    const unsubRepos = onSnapshot(
      query(collection(db, 'repos'), where('isPublic', '==', true)),
      (snap) => {
        setPublicRepos(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Repo, 'id'>) }))
        );
        setReposLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'repos');
        setReposLoaded(true);
        setErrorBanner('Açık repolar yüklenemedi.');
      }
    );

    const unsubStars = onSnapshot(
      query(collection(db, 'stars'), where('repoIsPublic', '==', true)),
      (snap) => {
        setPublicStars(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StarRecord, 'id'>)
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stars')
    );

    const unsubCommits = onSnapshot(
      query(collection(db, 'commits'), where('repoIsPublic', '==', true)),
      (snap) => {
        setPublicCommits(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommitEntry, 'id'>)
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'commits')
    );

    const unsubSnippets = onSnapshot(
      query(collection(db, 'snippets'), where('isPublic', '==', true)),
      (snap) => {
        setPublicSnippets(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Snippet, 'id'>)
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'snippets')
    );

    const unsubResources = onSnapshot(
      query(collection(db, 'resources'), where('isPublic', '==', true)),
      (snap) => {
        setPublicResources(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DevResource, 'id'>)
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'resources')
    );

    const unsubProfiles = onSnapshot(
      query(collection(db, 'profiles'), where('isPublic', '==', true)),
      (snap) => {
        setProfiles(
          snap.docs.map((d) => ({
            uid: d.id,
            ...(d.data() as Omit<DeveloperProfile, 'uid'>)
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'profiles')
    );

    return () => {
      unsubRepos();
      unsubStars();
      unsubCommits();
      unsubSnippets();
      unsubResources();
      unsubProfiles();
    };
  }, []);

  // Merged deduplicated datasets
  const allRepos = useMemo(() => {
    const map = new Map<string, Repo>();
    for (const r of publicRepos) map.set(r.id, r);
    for (const r of privateOwnedRepos) map.set(r.id, r);
    return Array.from(map.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }, [publicRepos, privateOwnedRepos]);

  const allStars = useMemo(() => {
    const map = new Map<string, StarRecord>();
    for (const s of publicStars) map.set(s.id, s);
    for (const s of ownedStars) map.set(s.id, s);
    return Array.from(map.values());
  }, [publicStars, ownedStars]);

  const allCommits = useMemo(() => {
    const map = new Map<string, CommitEntry>();
    for (const c of publicCommits) map.set(c.id, c);
    for (const c of ownedCommits) map.set(c.id, c);
    return Array.from(map.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [publicCommits, ownedCommits]);

  const allSnippets = useMemo(() => {
    const map = new Map<string, Snippet>();
    for (const s of publicSnippets) map.set(s.id, s);
    for (const s of ownedSnippets) map.set(s.id, s);
    return Array.from(map.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }, [publicSnippets, ownedSnippets]);

  const allResources = useMemo(() => {
    const map = new Map<string, DevResource>();
    for (const r of publicResources) map.set(r.id, r);
    for (const r of ownedResources) map.set(r.id, r);
    return Array.from(map.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [publicResources, ownedResources]);

  const activeProfile = useMemo(() => {
    if (user) {
      return profiles.find((p) => p.uid === user.uid) || profiles[0] || null;
    }
    return profiles[0] || null;
  }, [profiles, user]);

  const selectedRepo = useMemo(
    () => allRepos.find((r) => r.id === selectedRepoId) || null,
    [allRepos, selectedRepoId]
  );

  // Selected repo files, issues, comments, pull requests & releases listeners
  useEffect(() => {
    if (!selectedRepo) {
      setRepoFiles([]);
      setRepoIssues([]);
      setRepoComments([]);
      setRepoPullRequests([]);
      setRepoReleases([]);
      setSelectedFileId(null);
      setExpandedCommitId(null);
      setExpandedPrId(null);
      setExpandedIssueId(null);
      return;
    }

    const isOwner = Boolean(user && selectedRepo.ownerId === user.uid);
    const filesQuery = selectedRepo.isPublic
      ? query(
          collection(db, 'files'),
          where('repoId', '==', selectedRepo.id),
          where('repoIsPublic', '==', true)
        )
      : isOwner && user
        ? query(
            collection(db, 'files'),
            where('repoId', '==', selectedRepo.id),
            where('ownerId', '==', user.uid)
          )
        : null;

    const issuesQuery = selectedRepo.isPublic
      ? query(
          collection(db, 'issues'),
          where('repoId', '==', selectedRepo.id),
          where('repoIsPublic', '==', true)
        )
      : isOwner && user
        ? query(
            collection(db, 'issues'),
            where('repoId', '==', selectedRepo.id),
            where('repoOwnerId', '==', user.uid)
          )
        : null;

    const commentsQuery = selectedRepo.isPublic
      ? query(
          collection(db, 'issue_comments'),
          where('repoId', '==', selectedRepo.id),
          where('repoIsPublic', '==', true)
        )
      : isOwner && user
        ? query(
            collection(db, 'issue_comments'),
            where('repoId', '==', selectedRepo.id),
            where('repoOwnerId', '==', user.uid)
          )
        : null;

    const prsQuery = selectedRepo.isPublic
      ? query(
          collection(db, 'pull_requests'),
          where('repoId', '==', selectedRepo.id),
          where('repoIsPublic', '==', true)
        )
      : isOwner && user
        ? query(
            collection(db, 'pull_requests'),
            where('repoId', '==', selectedRepo.id),
            where('repoOwnerId', '==', user.uid)
          )
        : null;

    const releasesQuery = selectedRepo.isPublic
      ? query(
          collection(db, 'releases'),
          where('repoId', '==', selectedRepo.id),
          where('repoIsPublic', '==', true)
        )
      : isOwner && user
        ? query(
            collection(db, 'releases'),
            where('repoId', '==', selectedRepo.id),
            where('ownerId', '==', user.uid)
          )
        : null;

    const unsubs: Unsubscribe[] = [];
    if (filesQuery) {
      unsubs.push(
        onSnapshot(
          filesQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<RepoFile, 'id'>) }))
              .sort((a, b) => a.path.localeCompare(b.path));
            setRepoFiles(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'files')
        )
      );
    }

    if (issuesQuery) {
      unsubs.push(
        onSnapshot(
          issuesQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<IssueItem, 'id'>) }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setRepoIssues(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'issues')
        )
      );
    }

    if (commentsQuery) {
      unsubs.push(
        onSnapshot(
          commentsQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<IssueComment, 'id'>)
              }))
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            setRepoComments(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'issue_comments')
        )
      );
    }

    if (prsQuery) {
      unsubs.push(
        onSnapshot(
          prsQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<PullRequestItem, 'id'>)
              }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setRepoPullRequests(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'pull_requests')
        )
      );
    }

    if (releasesQuery) {
      unsubs.push(
        onSnapshot(
          releasesQuery,
          (snap) => {
            const list = snap.docs
              .map((d) => ({
                id: d.id,
                ...(d.data() as Omit<ReleaseItem, 'id'>)
              }))
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setRepoReleases(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'releases')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [selectedRepo, user]);

  // Sliding tab indicator (Repo Detail)
  useEffect(() => {
    const bar = tabBarRef.current;
    const indicator = tabIndicatorRef.current;
    if (!bar || !indicator || !selectedRepo) return;
    const activeBtn = bar.querySelector<HTMLButtonElement>(
      `[data-tab="${repoTab}"]`
    );
    if (!activeBtn) return;
    const barRect = bar.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    indicator.style.width = `${btnRect.width}px`;
    indicator.style.transform = `translateX(${btnRect.left - barRect.left - 4}px)`;
  }, [
    repoTab,
    selectedRepo,
    repoFiles.length,
    repoIssues.length,
    repoPullRequests.length,
    repoReleases.length
  ]);

  // Sliding indicator (Bottom Navigation)
  useEffect(() => {
    const position = () => {
      const bar = bottomNavRef.current;
      const ind = bottomIndicatorRef.current;
      if (!bar || !ind) return;
      const btn = bar.querySelector<HTMLButtonElement>(
        `[data-nav="${section}"]`
      );
      if (!btn) return;
      const barRect = bar.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      ind.style.width = `${btnRect.width}px`;
      ind.style.transform = `translateX(${btnRect.left - barRect.left - 6}px)`;
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [section]);

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const res = await signInWithGoogle();
    if (res.needsExternalBrowser || res.errorMessage) {
      setAuthNotice({
        message: res.errorMessage || 'Giriş tamamlanamadı.',
        showExternalLink: Boolean(res.needsExternalBrowser)
      });
    } else if (res.user) {
      setAuthNotice(null);
      notify(`Hoş geldin, ${res.user.displayName || 'Geliştirici'}!`);
    }
    return res.user;
  };

  const getDisplayHandle = (u: User) =>
    (u.displayName || u.email?.split('@')[0] || 'gelistirici').slice(0, 60);

  const starCountByRepo = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of allStars) map.set(s.repoId, (map.get(s.repoId) || 0) + 1);
    return map;
  }, [allStars]);

  const userStarredRepoIds = useMemo(() => {
    const set = new Set<string>();
    if (!user) return set;
    for (const s of allStars) {
      if (s.ownerId === user.uid) set.add(s.repoId);
    }
    return set;
  }, [allStars, user]);

  // Create Repo
  const handleCreateRepo = async (data: {
    name: string;
    description: string;
    language: string;
    tags: string[];
    visibility: RepoVisibility;
    readme: string;
  }) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    const isPublic = data.visibility === 'public';
    const ownerName = getDisplayHandle(activeUser);

    try {
      const repoRef = await addDoc(collection(db, 'repos'), {
        name: data.name,
        description: data.description,
        language: data.language,
        tags: data.tags,
        visibility: data.visibility,
        isPublic,
        defaultBranch: 'main',
        readme: data.readme,
        forkedFrom: '',
        ownerId: activeUser.uid,
        ownerName,
        ownerPhoto: activeUser.photoURL || '',
        createdAt: now,
        updatedAt: now
      });

      const starterPath =
        data.language === 'Python'
          ? 'main.py'
          : data.language === 'HTML/CSS'
            ? 'index.html'
            : data.language === 'Kotlin'
              ? 'Main.kt'
              : data.language === 'Go'
                ? 'main.go'
                : data.language === 'Rust'
                  ? 'src/main.rs'
                  : data.language === 'Bash'
                    ? 'setup.sh'
                    : 'src/index.ts';

      const starterCode =
        data.language === 'Python'
          ? `# ${data.name}\ndef baslat():\n    print("Merhaba ${data.name}!")\n\nif __name__ == "__main__":\n    baslat()\n`
          : data.language === 'Bash'
            ? `#!/usr/bin/env bash\nset -euo pipefail\necho "${data.name} hazır!"\n`
            : `// ${data.name} başlangıç dosyası\nexport function baslat(kullanici: string) {\n  return \`Merhaba \${kullanici}, ${data.name} hazır!\`;\n}\n\nconsole.log(baslat("${ownerName}"));\n`;

      await addDoc(collection(db, 'files'), {
        repoId: repoRef.id,
        ownerId: activeUser.uid,
        repoIsPublic: isPublic,
        path: starterPath,
        content: starterCode,
        language: data.language,
        commitMessage: 'İlk commit: başlangıç dosyası eklendi',
        updatedAt: now
      });

      await addDoc(collection(db, 'commits'), {
        repoId: repoRef.id,
        ownerId: activeUser.uid,
        authorName: ownerName,
        repoIsPublic: isPublic,
        sha: generateShortSha(),
        message: 'İlk commit: proje ve başlangıç dosyası oluşturuldu',
        filePath: starterPath,
        additions: starterCode.split('\n').length,
        deletions: 0,
        createdAt: now
      });

      playCommitSuccess();
      setSection('repos');
      setSelectedRepoId(repoRef.id);
      setRepoTab('code');
      notify(`${data.name} oluşturuldu!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'repos');
      setErrorBanner('Repo kaydedilirken bir hata oluştu.');
      throw err;
    }
  };

  // Fork public repo into current user's account
  const handleForkRepo = async (sourceRepo: Repo) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser || forking) return;
    setForking(true);

    const now = new Date().toISOString();
    const ownerName = getDisplayHandle(activeUser);
    const forkName = `${sourceRepo.name}-fork`.slice(0, 60);

    try {
      const forkedRef = await addDoc(collection(db, 'repos'), {
        name: forkName,
        description: sourceRepo.description,
        language: sourceRepo.language,
        tags: sourceRepo.tags || [],
        visibility: 'public',
        isPublic: true,
        defaultBranch: sourceRepo.defaultBranch,
        readme: sourceRepo.readme,
        forkedFrom: `${sourceRepo.ownerName}/${sourceRepo.name}`,
        ownerId: activeUser.uid,
        ownerName,
        ownerPhoto: activeUser.photoURL || '',
        createdAt: now,
        updatedAt: now
      });

      const srcFilesSnap = await getDocs(
        query(
          collection(db, 'files'),
          where('repoId', '==', sourceRepo.id),
          where('repoIsPublic', '==', true)
        )
      );

      for (const fDoc of srcFilesSnap.docs) {
        const f = fDoc.data() as Omit<RepoFile, 'id'>;
        await addDoc(collection(db, 'files'), {
          repoId: forkedRef.id,
          ownerId: activeUser.uid,
          repoIsPublic: true,
          path: f.path,
          content: f.content,
          language: f.language,
          commitMessage: `${sourceRepo.ownerName}/${sourceRepo.name} reposundan çatallandı`,
          updatedAt: now
        });
      }

      await addDoc(collection(db, 'commits'), {
        repoId: forkedRef.id,
        ownerId: activeUser.uid,
        authorName: ownerName,
        repoIsPublic: true,
        sha: generateShortSha(),
        message: `Fork: ${sourceRepo.ownerName}/${sourceRepo.name}`,
        filePath: 'README.md',
        additions: Math.max(1, srcFilesSnap.size),
        deletions: 0,
        createdAt: now
      });

      playCommitSuccess();
      setSelectedRepoId(forkedRef.id);
      setRepoTab('code');
      notify(`${forkName} hesabına çatallandı!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'repos');
      setErrorBanner('Repo çatallanırken bir hata oluştu.');
    } finally {
      setForking(false);
    }
  };

  // Seed complete Developer Library (Repos + Snippets + Resources)
  const handleSeedLibrary = async () => {
    const activeUser = await ensureSignedIn();
    if (!activeUser || seeding) return;
    setSeeding(true);

    const now = new Date().toISOString();
    const ownerName = getDisplayHandle(activeUser);

    try {
      if (allRepos.length === 0) {
        const starterRepos = [
          {
            name: 'mobil-ui-kit',
            description:
              '60fps yay animasyonları, dokunmatik kartlar ve mobil alt çekmece bileşen kütüphanesi.',
            language: 'TypeScript',
            tags: ['ui', 'animasyon', 'mobil'],
            readme:
              '# mobil-ui-kit\n\nMobilden tek elle kontrol edilebilen akışkan arayüz bileşenleri.\n\n## Kurulum\n\n```ts\nimport { hesaplaYay } from "./src/spring";\nconsole.log(hesaplaYay(100, 0, 0));\n```\n\n## Özellikler\n- Yay fiziği tabanlı akıcı geçişler\n- Koyu ve açık tema uyumu\n- Sıfır harici bağımlılık',
            filePath: 'src/spring.ts',
            fileContent: `// Yay fiziği animasyon yardımcısı\nexport interface SpringConfig {\n  stiffness: number;\n  damping: number;\n}\n\nexport function hesaplaYay(\n  hedef: number,\n  mevcut: number,\n  hiz: number,\n  cfg: SpringConfig = { stiffness: 220, damping: 24 }\n) {\n  const kuvvet = (hedef - mevcut) * cfg.stiffness;\n  const yeniHiz = (hiz + kuvvet * 0.016) * (1 - cfg.damping * 0.016);\n  return { konum: mevcut + yeniHiz, hiz: yeniHiz };\n}\n`,
            issueTitle: 'Dokunsal geri bildirim (haptic) desteği ekle',
            issueLabel: 'ozellik' as IssueLabel
          },
          {
            name: 'hizli-rest-sablonu',
            description:
              'Güvenli başlıklar, sağlık kontrolü ve JSON hata yönetimi içeren minimal HTTP sunucu şablonu.',
            language: 'JavaScript',
            tags: ['api', 'backend', 'http'],
            readme:
              '# hizli-rest-sablonu\n\nMinimal ve okunaklı API başlangıç şablonu.\n\n## Uç Noktalar\n- `GET /health` — Sağlık kontrolü\n- `GET /v1/durum` — Çalışma süresi raporu',
            filePath: 'server.js',
            fileContent: `import http from "node:http";\n\nconst port = Number(process.env.PORT || 8080);\n\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });\n  res.end(JSON.stringify({ durum: "aktif", yol: req.url, zaman: new Date().toISOString() }));\n});\n\nserver.listen(port, () => console.log("Hazır:", port));\n`,
            issueTitle: 'İstek hız sınırlaması (rate limit) middleware ekle',
            issueLabel: 'tasarim' as IssueLabel
          }
        ];

        for (const tpl of starterRepos) {
          const repoRef = await addDoc(collection(db, 'repos'), {
            name: tpl.name,
            description: tpl.description,
            language: tpl.language,
            tags: tpl.tags,
            visibility: 'public',
            isPublic: true,
            defaultBranch: 'main',
            readme: tpl.readme,
            forkedFrom: '',
            ownerId: activeUser.uid,
            ownerName,
            ownerPhoto: activeUser.photoURL || '',
            createdAt: now,
            updatedAt: now
          });

          await addDoc(collection(db, 'files'), {
            repoId: repoRef.id,
            ownerId: activeUser.uid,
            repoIsPublic: true,
            path: tpl.filePath,
            content: tpl.fileContent,
            language: tpl.language,
            commitMessage: `İlk commit: ${tpl.filePath} eklendi`,
            updatedAt: now
          });

          await addDoc(collection(db, 'commits'), {
            repoId: repoRef.id,
            ownerId: activeUser.uid,
            authorName: ownerName,
            repoIsPublic: true,
            sha: generateShortSha(),
            message: `İlk commit: ${tpl.name} kuruldu`,
            filePath: tpl.filePath,
            additions: tpl.fileContent.split('\n').length,
            deletions: 0,
            createdAt: now
          });

          await addDoc(collection(db, 'issues'), {
            repoId: repoRef.id,
            repoOwnerId: activeUser.uid,
            ownerId: activeUser.uid,
            authorName: ownerName,
            repoIsPublic: true,
            title: tpl.issueTitle,
            body: 'Sonraki sprintte eklenecek geliştirme maddesi.',
            label: tpl.issueLabel,
            status: 'open',
            createdAt: now
          });
        }
      }

      if (allSnippets.length === 0) {
        const starterSnippets: Array<{
          title: string;
          description: string;
          language: string;
          category: SnippetCategory;
          code: string;
        }> = [
          {
            title: 'useDebounce Hook',
            description: 'Arama kutularında gereksiz API isteklerini önleyen gecikmeli değer hook’u.',
            language: 'TypeScript',
            category: 'hook',
            code: `import { useEffect, useState } from "react";\n\nexport function useDebounce<T>(value: T, delayMs = 300): T {\n  const [debounced, setDebounced] = useState(value);\n  useEffect(() => {\n    const id = setTimeout(() => setDebounced(value), delayMs);\n    return () => clearTimeout(id);\n  }, [value, delayMs]);\n  return debounced;\n}`
          },
          {
            title: 'Retry + Timeout Fetch',
            description: 'Zaman aşımı ve üstel bekleme (exponential backoff) destekli güvenli fetch yardımcısı.',
            language: 'TypeScript',
            category: 'api',
            code: `export async function fetchWithRetry(url: string, retries = 3, timeoutMs = 5000) {\n  for (let i = 0; i < retries; i++) {\n    const ctrl = new AbortController();\n    const timer = setTimeout(() => ctrl.abort(), timeoutMs);\n    try {\n      const res = await fetch(url, { signal: ctrl.signal });\n      clearTimeout(timer);\n      if (res.ok) return res.json();\n    } catch (err) {\n      clearTimeout(timer);\n      if (i === retries - 1) throw err;\n    }\n    await new Promise((r) => setTimeout(r, 300 * 2 ** i));\n  }\n}`
          },
          {
            title: 'Glassmorphism & Spring Hover',
            description: 'Buzlu cam arka plan ve yumuşak yay efektli mobil kart CSS kuralı.',
            language: 'HTML/CSS',
            category: 'css',
            code: `.glass-card {\n  background: rgba(22, 27, 34, 0.72);\n  backdrop-filter: blur(12px);\n  border: 1px solid rgba(255, 255, 255, 0.08);\n  border-radius: 20px;\n  transition: transform 240ms cubic-bezier(0.34, 1.56, 0.64, 1);\n}\n.glass-card:active {\n  transform: scale(0.96);\n}`
          },
          {
            title: 'Hızlı Git Temizleme & Log',
            description: 'Son 10 commiti grafiksel görmek ve birleştirilmiş dalları temizlemek için shell komutları.',
            language: 'Bash',
            category: 'cli',
            code: `# Grafiksel son 10 commit\ngit log --oneline --graph --decorate -n 10\n\n# Çalışma dizini durum özeti\ngit status -sb`
          },
          {
            title: 'Python İkili Arama (Binary Search)',
            description: 'Sıralı dizide O(log n) karmaşıklıkla hedef eleman bulan temiz şablon.',
            language: 'Python',
            category: 'algoritma',
            code: `def binary_search(nums: list[int], target: int) -> int:\n    lo, hi = 0, len(nums) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if nums[mid] == target:\n            return mid\n        if nums[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid - 1\n    return -1`
          }
        ];

        for (const s of starterSnippets) {
          await addDoc(collection(db, 'snippets'), {
            ...s,
            isPublic: true,
            ownerId: activeUser.uid,
            authorName: ownerName,
            createdAt: now,
            updatedAt: now
          });
        }
      }

      if (allResources.length === 0) {
        const starterResources: Array<{
          title: string;
          url: string;
          note: string;
          category: ResourceCategory;
        }> = [
          {
            title: 'MDN Web Docs',
            url: 'https://developer.mozilla.org',
            note: 'HTML, CSS, JavaScript ve Web API için en kapsamlı referans dokümantasyonu.',
            category: 'dokuman'
          },
          {
            title: 'TypeScript Handbook',
            url: 'https://www.typescriptlang.org/docs/',
            note: 'Tip sistemi, generics ve ileri düzey TypeScript desenleri rehberi.',
            category: 'egitim'
          },
          {
            title: 'Can I Use',
            url: 'https://caniuse.com',
            note: 'Modern CSS ve tarayıcı API özelliklerinin mobil/masaüstü uyumluluk tablosu.',
            category: 'arac'
          },
          {
            title: 'Lucide Icons',
            url: 'https://lucide.dev',
            note: 'Temiz, hafif ve açık kaynaklı SVG geliştirici ikon kütüphanesi.',
            category: 'tasarim'
          }
        ];

        for (const r of starterResources) {
          await addDoc(collection(db, 'resources'), {
            ...r,
            isPublic: true,
            ownerId: activeUser.uid,
            authorName: ownerName,
            createdAt: now
          });
        }
      }

      playCommitSuccess();
      notify('Yazılımcı kütüphanesi hazır içeriklerle kuruldu!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'repos');
      setErrorBanner('Kütüphane kurulurken bir hata oluştu.');
    } finally {
      setSeeding(false);
    }
  };

  // Create Snippet
  const handleCreateSnippet = async (data: {
    title: string;
    description: string;
    code: string;
    language: string;
    category: SnippetCategory;
    isPublic: boolean;
  }) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'snippets'), {
        ...data,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        createdAt: now,
        updatedAt: now
      });
      playCommitSuccess();
      notify(`${data.title} kütüphaneye eklendi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'snippets');
      setErrorBanner('Snippet kaydedilemedi.');
    }
  };

  const handleUpdateSnippet = async (
    snippet: Snippet,
    patch: { title: string; description: string; code: string }
  ) => {
    if (!user || user.uid !== snippet.ownerId) return;
    try {
      await updateDoc(doc(db, 'snippets', snippet.id), {
        title: patch.title,
        description: patch.description,
        code: patch.code,
        updatedAt: new Date().toISOString()
      });
      playCommitSuccess();
      notify(`${patch.title} güncellendi`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `snippets/${snippet.id}`);
      setErrorBanner('Snippet güncellenemedi.');
    }
  };

  const handleDeleteSnippet = async (snippet: Snippet) => {
    if (!user || user.uid !== snippet.ownerId) return;
    try {
      await deleteDoc(doc(db, 'snippets', snippet.id));
      notify('Snippet silindi');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `snippets/${snippet.id}`);
      setErrorBanner('Snippet silinemedi.');
    }
  };

  // Create Resource
  const handleCreateResource = async (data: {
    title: string;
    url: string;
    note: string;
    category: ResourceCategory;
    isPublic: boolean;
  }) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'resources'), {
        ...data,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        createdAt: now
      });
      playCommitSuccess();
      notify(`${data.title} kaynaklara eklendi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'resources');
      setErrorBanner('Kaynak kaydedilemedi.');
    }
  };

  const handleDeleteResource = async (res: DevResource) => {
    if (!user || user.uid !== res.ownerId) return;
    try {
      await deleteDoc(doc(db, 'resources', res.id));
      notify('Kaynak kaldırıldı');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `resources/${res.id}`);
      setErrorBanner('Kaynak silinemedi.');
    }
  };

  // Toggle Star
  const handleToggleStar = async (repo: Repo, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const starId = `${repo.id}_${activeUser.uid}`;
    const alreadyStarred = userStarredRepoIds.has(repo.id);
    setPoppedStarRepo(repo.id);
    setTimeout(() => setPoppedStarRepo(null), 440);
    playStarSound(!alreadyStarred);

    try {
      if (alreadyStarred) {
        await deleteDoc(doc(db, 'stars', starId));
        notify(`${repo.name} yıldızı kaldırıldı`);
      } else {
        await setDoc(doc(db, 'stars', starId), {
          repoId: repo.id,
          ownerId: activeUser.uid,
          repoIsPublic: repo.isPublic,
          createdAt: new Date().toISOString()
        });
        notify(`${repo.name} yıldızlandı!`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `stars/${starId}`);
      setErrorBanner('Yıldız güncellenemedi.');
    }
  };

  // Create File
  const handleCreateFile = async (data: {
    path: string;
    content: string;
    language: string;
    commitMessage: string;
  }) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) {
      notify('Sadece repo sahibi dosya ekleyebilir');
      return;
    }

    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'files'), {
        repoId: selectedRepo.id,
        ownerId: activeUser.uid,
        repoIsPublic: selectedRepo.isPublic,
        path: data.path,
        content: data.content,
        language: data.language,
        commitMessage: data.commitMessage,
        updatedAt: now
      });

      const createDiff = computeLineDiff('', data.content);
      await addDoc(collection(db, 'commits'), {
        repoId: selectedRepo.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        sha: generateShortSha(),
        message: data.commitMessage,
        filePath: data.path,
        additions: createDiff.additions,
        deletions: 0,
        diffPatch: createDiff.patch,
        createdAt: now
      });

      await updateDoc(doc(db, 'repos', selectedRepo.id), { updatedAt: now });
      playCommitSuccess();
      notify(`${data.path} commit edildi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'files');
      setErrorBanner('Dosya kaydedilemedi.');
      throw err;
    }
  };

  // Edit File
  const handleSaveFileEdit = async (
    file: RepoFile,
    newContent: string,
    commitMessage: string
  ) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) return;

    const now = new Date().toISOString();
    const diff = computeLineDiff(file.content, newContent);

    try {
      await updateDoc(doc(db, 'files', file.id), {
        content: newContent,
        commitMessage,
        updatedAt: now
      });

      await addDoc(collection(db, 'commits'), {
        repoId: selectedRepo.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        sha: generateShortSha(),
        message: commitMessage,
        filePath: file.path,
        additions: diff.additions,
        deletions: diff.deletions,
        diffPatch: diff.patch,
        createdAt: now
      });

      await updateDoc(doc(db, 'repos', selectedRepo.id), { updatedAt: now });
      playCommitSuccess();
      notify(`Commit edildi (+${diff.additions} / -${diff.deletions})`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `files/${file.id}`);
      setErrorBanner('Dosya güncellenemedi.');
    }
  };

  // Import public GitHub repo
  const handleImportGitHubRepo = async (payload: ImportedGitHubRepoPayload) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    const ownerName = getDisplayHandle(activeUser);

    try {
      const repoRef = await addDoc(collection(db, 'repos'), {
        name: payload.name,
        description: payload.description,
        language: payload.language,
        tags: payload.tags,
        visibility: 'public',
        isPublic: true,
        defaultBranch: payload.defaultBranch,
        readme: payload.readme,
        forkedFrom: payload.forkedFrom,
        ownerId: activeUser.uid,
        ownerName,
        ownerPhoto: activeUser.photoURL || '',
        createdAt: now,
        updatedAt: now
      });

      let totalAddedLines = 0;
      for (const f of payload.files) {
        totalAddedLines += f.content.split('\n').length;
        await addDoc(collection(db, 'files'), {
          repoId: repoRef.id,
          ownerId: activeUser.uid,
          repoIsPublic: true,
          path: f.path,
          content: f.content,
          language: f.language,
          commitMessage: `GitHub’dan içe aktarıldı (${payload.forkedFrom})`,
          updatedAt: now
        });
      }

      const summaryPatch = payload.files
        .map((f) => `+ ${f.path} (${f.content.split('\n').length} satır)`)
        .join('\n')
        .slice(0, 7600);

      await addDoc(collection(db, 'commits'), {
        repoId: repoRef.id,
        ownerId: activeUser.uid,
        authorName: ownerName,
        repoIsPublic: true,
        sha: generateShortSha(),
        message: `GitHub’dan içe aktarıldı: ${payload.forkedFrom}`,
        filePath: payload.files[0]?.path || 'README.md',
        additions: Math.max(1, totalAddedLines),
        deletions: 0,
        diffPatch: summaryPatch || `+ README.md`,
        createdAt: now
      });

      playCommitSuccess();
      setSection('repos');
      setSelectedRepoId(repoRef.id);
      setRepoTab('code');
      notify(`${payload.name} (${payload.files.length} dosya) içe aktarıldı!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'repos');
      setErrorBanner('GitHub reposu kaydedilemedi.');
      throw err;
    }
  };

  // Save Developer Profile
  const handleSaveProfile = async (
    data: Omit<DeveloperProfile, 'uid' | 'isPublic' | 'updatedAt'>
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    try {
      await setDoc(doc(db, 'profiles', activeUser.uid), {
        uid: activeUser.uid,
        isPublic: true,
        ...data,
        updatedAt: new Date().toISOString()
      });
      playCommitSuccess();
      notify('Geliştirici profilin kaydedildi!');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `profiles/${activeUser.uid}`
      );
      setErrorBanner('Profil kaydedilemedi.');
      throw err;
    }
  };

  // Add Issue Comment
  const handleAddIssueComment = async (issue: IssueItem) => {
    const body = commentDraft.trim();
    if (!body) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    try {
      await addDoc(collection(db, 'issue_comments'), {
        issueId: issue.id,
        repoId: issue.repoId,
        repoOwnerId: issue.repoOwnerId,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: issue.repoIsPublic,
        body,
        createdAt: new Date().toISOString()
      });
      setCommentDraft('');
      playTap(660);
      notify('Yorum eklendi');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'issue_comments');
      setErrorBanner('Yorum gönderilemedi.');
    }
  };

  const handleDeleteIssueComment = async (comment: IssueComment) => {
    if (!user) return;
    if (user.uid !== comment.ownerId && user.uid !== comment.repoOwnerId) return;
    try {
      await deleteDoc(doc(db, 'issue_comments', comment.id));
      notify('Yorum silindi');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `issue_comments/${comment.id}`
      );
      setErrorBanner('Yorum silinemedi.');
    }
  };

  // Create & Delete Release
  const handleCreateRelease = async (data: {
    tagName: string;
    title: string;
    notes: string;
    prerelease: boolean;
  }) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) return;

    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'releases'), {
        repoId: selectedRepo.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        tagName: data.tagName,
        title: data.title,
        notes: data.notes,
        prerelease: data.prerelease,
        createdAt: now
      });
      await updateDoc(doc(db, 'repos', selectedRepo.id), { updatedAt: now });
      playCommitSuccess();
      notify(`${data.tagName} sürümü yayınlandı!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'releases');
      setErrorBanner('Sürüm yayınlanamadı.');
      throw err;
    }
  };

  const handleDeleteRelease = async (rel: ReleaseItem) => {
    if (!user || user.uid !== rel.ownerId) return;
    try {
      await deleteDoc(doc(db, 'releases', rel.id));
      notify(`${rel.tagName} sürümü silindi`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `releases/${rel.id}`);
      setErrorBanner('Sürüm silinemedi.');
    }
  };

  // Delete File
  const handleDeleteFile = async (file: RepoFile) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) return;

    const now = new Date().toISOString();
    try {
      await deleteDoc(doc(db, 'files', file.id));
      await addDoc(collection(db, 'commits'), {
        repoId: selectedRepo.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        sha: generateShortSha(),
        message: `${file.path} silindi`,
        filePath: file.path,
        additions: 0,
        deletions: file.content.split('\n').length,
        createdAt: now
      });
      setSelectedFileId(null);
      notify(`${file.path} silindi`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `files/${file.id}`);
      setErrorBanner('Dosya silinemedi.');
    }
  };

  // Create Issue
  const handleCreateIssue = async (data: {
    title: string;
    body: string;
    label: IssueLabel;
  }) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'issues'), {
        repoId: selectedRepo.id,
        repoOwnerId: selectedRepo.ownerId,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        title: data.title,
        body: data.body,
        label: data.label,
        status: 'open',
        createdAt: now
      });
      playCommitSuccess();
      notify('Yeni issue açıldı');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'issues');
      setErrorBanner('Issue açılamadı.');
    }
  };

  const handleToggleIssueStatus = async (issue: IssueItem) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    if (
      activeUser.uid !== issue.ownerId &&
      activeUser.uid !== issue.repoOwnerId
    ) {
      notify('Sadece issue veya repo sahibi durumu değiştirebilir');
      return;
    }

    const nextStatus = issue.status === 'open' ? 'closed' : 'open';
    playTap(nextStatus === 'closed' ? 680 : 480);
    try {
      await updateDoc(doc(db, 'issues', issue.id), { status: nextStatus });
      notify(nextStatus === 'closed' ? 'Issue kapatıldı' : 'Issue yeniden açıldı');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `issues/${issue.id}`);
      setErrorBanner('Issue durumu güncellenemedi.');
    }
  };

  // Pull Request handlers
  const handleCreatePullRequest = async (data: {
    title: string;
    description: string;
    sourceBranch: string;
    targetBranch: string;
    filePath: string;
    proposedContent: string;
    diffPatch: string;
    additions: number;
    deletions: number;
  }) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    try {
      await addDoc(collection(db, 'pull_requests'), {
        repoId: selectedRepo.id,
        repoOwnerId: selectedRepo.ownerId,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        title: data.title,
        description: data.description,
        sourceBranch: data.sourceBranch,
        targetBranch: data.targetBranch,
        filePath: data.filePath,
        proposedContent: data.proposedContent,
        diffPatch: data.diffPatch,
        additions: data.additions,
        deletions: data.deletions,
        status: 'open',
        createdAt: now,
        mergedAt: ''
      });
      playCommitSuccess();
      setPrFilter('open');
      notify('Pull Request açıldı!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'pull_requests');
      setErrorBanner('Pull Request açılamadı.');
      throw err;
    }
  };

  const handleMergePullRequest = async (pr: PullRequestItem) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) {
      notify('Sadece repo sahibi Merge yapabilir');
      return;
    }
    if (pr.status !== 'open' || mergingPrId) return;

    setMergingPrId(pr.id);
    const now = new Date().toISOString();
    const mergeMsg = `Merge PR (${pr.sourceBranch}): ${pr.title}`.slice(0, 140);

    try {
      const existingFile = repoFiles.find((f) => f.path === pr.filePath);
      if (existingFile) {
        await updateDoc(doc(db, 'files', existingFile.id), {
          content: pr.proposedContent,
          commitMessage: mergeMsg,
          updatedAt: now
        });
      } else {
        await addDoc(collection(db, 'files'), {
          repoId: selectedRepo.id,
          ownerId: activeUser.uid,
          repoIsPublic: selectedRepo.isPublic,
          path: pr.filePath,
          content: pr.proposedContent,
          language: detectLanguageFromPath(pr.filePath),
          commitMessage: mergeMsg,
          updatedAt: now
        });
      }

      await addDoc(collection(db, 'commits'), {
        repoId: selectedRepo.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: selectedRepo.isPublic,
        sha: generateShortSha(),
        message: mergeMsg,
        filePath: pr.filePath,
        additions: pr.additions,
        deletions: pr.deletions,
        diffPatch: pr.diffPatch,
        createdAt: now
      });

      await updateDoc(doc(db, 'pull_requests', pr.id), {
        status: 'merged',
        mergedAt: now
      });

      await updateDoc(doc(db, 'repos', selectedRepo.id), { updatedAt: now });
      playCommitSuccess();
      setPrFilter('merged');
      notify(`PR #${pr.sourceBranch} birleştirildi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pull_requests/${pr.id}`);
      setErrorBanner('Pull Request birleştirilemedi.');
    } finally {
      setMergingPrId(null);
    }
  };

  const handleClosePullRequest = async (pr: PullRequestItem) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    if (
      activeUser.uid !== pr.ownerId &&
      activeUser.uid !== pr.repoOwnerId
    ) {
      notify('Sadece PR veya repo sahibi kapatabilir');
      return;
    }
    const nextStatus = pr.status === 'closed' ? 'open' : 'closed';
    playTap(nextStatus === 'closed' ? 420 : 580);
    try {
      await updateDoc(doc(db, 'pull_requests', pr.id), {
        status: nextStatus,
        mergedAt: ''
      });
      notify(nextStatus === 'closed' ? 'PR kapatıldı' : 'PR yeniden açıldı');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pull_requests/${pr.id}`);
      setErrorBanner('PR durumu güncellenemedi.');
    }
  };

  const handleDeletePullRequest = async (pr: PullRequestItem) => {
    if (!user) return;
    if (user.uid !== pr.ownerId && user.uid !== pr.repoOwnerId) return;
    try {
      await deleteDoc(doc(db, 'pull_requests', pr.id));
      notify('Pull Request silindi');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `pull_requests/${pr.id}`);
      setErrorBanner('PR silinemedi.');
    }
  };

  // Commit staged files from GitHub-style Upload files page into selected repo
  const handleCommitStagedUpload = async ({
    files: prepared,
    commitTitle,
    commitDescription
  }: {
    files: PreparedUploadFile[];
    commitTitle: string;
    commitDescription: string;
  }) => {
    if (!prepared || prepared.length === 0 || !selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) {
      notify('Sadece repo sahibi dosya yükleyebilir');
      return;
    }

    setUploadingFiles(true);
    setUploadProgress(`Yükleme başlatılıyor (0/${prepared.length})...`);
    let uploadedCount = 0;
    let totalAdditions = 0;
    let totalDeletions = 0;
    const now = new Date().toISOString();
    const baseCommitMsg = (
      commitDescription
        ? `${commitTitle} — ${commitDescription}`
        : commitTitle
    ).slice(0, 140);

    try {
      const bulkMode = prepared.length > 3;
      const existingByPath = new Map(repoFiles.map((rf) => [rf.path, rf]));

      for (let i = 0; i < prepared.length; i++) {
        const item = prepared[i];
        setUploadProgress(`Yükleniyor (${i + 1}/${prepared.length}): ${item.path}`);
        const lang = detectLanguageFromPath(item.path);
        const existing = existingByPath.get(item.path);
        const fileCommitMsg = baseCommitMsg || (existing ? `${item.path} güncellendi` : `${item.path} yüklendi`).slice(0, 140);

        if (existing) {
          await updateDoc(doc(db, 'files', existing.id), {
            content: item.content,
            commitMessage: fileCommitMsg,
            updatedAt: now
          });
        } else {
          await addDoc(collection(db, 'files'), {
            repoId: selectedRepo.id,
            ownerId: activeUser.uid,
            repoIsPublic: selectedRepo.isPublic,
            path: item.path,
            content: item.content,
            language: lang,
            commitMessage: fileCommitMsg,
            updatedAt: now
          });
        }

        if (!bulkMode) {
          const diff = item.isBinary
            ? { additions: 1, deletions: existing ? 1 : 0, patch: '' }
            : computeLineDiff(existing?.content || '', item.content);
          await addDoc(collection(db, 'commits'), {
            repoId: selectedRepo.id,
            ownerId: activeUser.uid,
            authorName: getDisplayHandle(activeUser),
            repoIsPublic: selectedRepo.isPublic,
            sha: generateShortSha(),
            message: fileCommitMsg,
            filePath: item.path,
            additions: diff.additions,
            deletions: diff.deletions,
            diffPatch: diff.patch,
            createdAt: now
          });
        } else {
          totalAdditions += item.isBinary
            ? 1
            : Math.min(2000, item.content.split('\n').length);
          if (existing) totalDeletions += 1;
        }
        uploadedCount++;
      }

      if (uploadedCount > 0) {
        if (bulkMode) {
          const summaryMsg = (
            commitTitle || `${uploadedCount} dosya yüklendi`
          ).slice(0, 155);
          await addDoc(collection(db, 'commits'), {
            repoId: selectedRepo.id,
            ownerId: activeUser.uid,
            authorName: getDisplayHandle(activeUser),
            repoIsPublic: selectedRepo.isPublic,
            sha: generateShortSha(),
            message: summaryMsg,
            filePath: prepared[0].path,
            additions: Math.min(100000, totalAdditions),
            deletions: Math.min(100000, totalDeletions),
            createdAt: now
          });
        }

        await updateDoc(doc(db, 'repos', selectedRepo.id), { updatedAt: now });
        playCommitSuccess();
        setShowUploadView(false);
        notify(`${uploadedCount} dosya repoya commit edildi!`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'files');
      setErrorBanner('Dosya yükleme sırasında hata oluştu.');
    } finally {
      setUploadingFiles(false);
      setUploadProgress('');
    }
  };

  const handleCycleAccent = () => {
    const idx = ACCENT_CYCLE.findIndex((a) => a.id === accent);
    const next = ACCENT_CYCLE[(idx + 1) % ACCENT_CYCLE.length];
    playTap(600);
    setAccent(next.id);
    notify(`Renk teması: ${next.label}`);
  };

  const handleInstallPwa = async () => {
    playTap(620);
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        notify('SamedHub ana ekrana kuruluyor!');
      }
      setInstallPrompt(null);
      return;
    }
    notify('Tarayıcı menüsünden "Ana Ekrana Ekle" diyerek uygulama gibi kurabilirsin');
  };

  // Commit code directly from Kod Lab into an owned repo
  const handleCommitFromLab = async (payload: CommitFromLabPayload) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const targetRepo = allRepos.find(
      (r) => r.id === payload.repoId && r.ownerId === activeUser.uid
    );
    if (!targetRepo) {
      notify('Sadece kendi repona commit edebilirsin');
      return;
    }

    const now = new Date().toISOString();
    try {
      const existingSnap = await getDocs(
        query(
          collection(db, 'files'),
          where('repoId', '==', targetRepo.id),
          where('ownerId', '==', activeUser.uid)
        )
      );
      const existingDoc = existingSnap.docs.find(
        (d) => (d.data() as { path?: string }).path === payload.path
      );
      const prevContent = existingDoc
        ? String((existingDoc.data() as { content?: string }).content || '')
        : '';
      const diff = computeLineDiff(prevContent, payload.content);

      if (existingDoc) {
        await updateDoc(doc(db, 'files', existingDoc.id), {
          content: payload.content,
          commitMessage: payload.commitMessage,
          updatedAt: now
        });
      } else {
        await addDoc(collection(db, 'files'), {
          repoId: targetRepo.id,
          ownerId: activeUser.uid,
          repoIsPublic: targetRepo.isPublic,
          path: payload.path,
          content: payload.content,
          language: payload.language,
          commitMessage: payload.commitMessage,
          updatedAt: now
        });
      }

      await addDoc(collection(db, 'commits'), {
        repoId: targetRepo.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: targetRepo.isPublic,
        sha: generateShortSha(),
        message: payload.commitMessage,
        filePath: payload.path,
        additions: diff.additions,
        deletions: diff.deletions,
        diffPatch: diff.patch,
        createdAt: now
      });

      await updateDoc(doc(db, 'repos', targetRepo.id), { updatedAt: now });
      playCommitSuccess();
      notify(`${targetRepo.name}/${payload.path} commit edildi!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'files');
      setErrorBanner('Kod Lab’dan commit yapılamadı.');
    }
  };

  const handleSaveReadme = async (nextReadme: string) => {
    if (!selectedRepo || !user || user.uid !== selectedRepo.ownerId) return;
    const now = new Date().toISOString();
    const diff = computeLineDiff(selectedRepo.readme, nextReadme);
    try {
      await updateDoc(doc(db, 'repos', selectedRepo.id), {
        readme: nextReadme,
        updatedAt: now
      });
      await addDoc(collection(db, 'commits'), {
        repoId: selectedRepo.id,
        ownerId: user.uid,
        authorName: getDisplayHandle(user),
        repoIsPublic: selectedRepo.isPublic,
        sha: generateShortSha(),
        message: 'README.md güncellendi',
        filePath: 'README.md',
        additions: diff.additions,
        deletions: diff.deletions,
        diffPatch: diff.patch,
        createdAt: now
      });
      setEditingReadme(false);
      playCommitSuccess();
      notify('README güncellendi');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `repos/${selectedRepo.id}`);
      setErrorBanner('README kaydedilemedi.');
    }
  };

  const handleDeleteRepo = async (repo: Repo) => {
    if (!user || user.uid !== repo.ownerId) return;
    try {
      await deleteDoc(doc(db, 'repos', repo.id));
      setSelectedRepoId(null);
      notify(`${repo.name} silindi`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `repos/${repo.id}`);
      setErrorBanner('Repo silinemedi.');
    }
  };

  const handleExportRepo = (repo: Repo) => {
    playTap(600);
    const payload = {
      name: repo.name,
      owner: repo.ownerName,
      description: repo.description,
      language: repo.language,
      tags: repo.tags || [],
      defaultBranch: repo.defaultBranch,
      readme: repo.readme,
      exportedAt: new Date().toISOString(),
      files: repoFiles.map((f) => ({
        path: f.path,
        language: f.language,
        content: f.content,
        commitMessage: f.commitMessage,
        updatedAt: f.updatedAt
      })),
      commits: selectedRepoCommits.map((c) => ({
        sha: c.sha,
        message: c.message,
        filePath: c.filePath,
        additions: c.additions,
        deletions: c.deletions,
        createdAt: c.createdAt
      }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${repo.name}.samedhub.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    notify(`${repo.name}.samedhub.json indirildi`);
  };

  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    for (const r of allRepos) set.add(r.language);
    return ['Tümü', ...Array.from(set)];
  }, [allRepos]);

  const filteredRepos = useMemo(() => {
    return allRepos.filter((r) => {
      if (homeFilter === 'mine' && (!user || r.ownerId !== user.uid))
        return false;
      if (homeFilter === 'starred' && !userStarredRepoIds.has(r.id))
        return false;
      if (langFilter !== 'Tümü' && r.language !== langFilter) return false;
      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        return (
          r.name.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.language.toLowerCase().includes(q) ||
          (r.tags || []).some(
            (t) => typeof t === 'string' && t.toLowerCase().includes(q)
          )
        );
      }
      return true;
    });
  }, [allRepos, homeFilter, user, userStarredRepoIds, langFilter, searchText]);

  const contributionTimestamps = useMemo(
    () => [
      ...allCommits.map((c) => c.createdAt),
      ...allRepos.map((r) => r.createdAt),
      ...allSnippets.map((s) => s.createdAt)
    ],
    [allCommits, allRepos, allSnippets]
  );

  const selectedRepoCommits = useMemo(
    () => allCommits.filter((c) => c.repoId === selectedRepoId),
    [allCommits, selectedRepoId]
  );

  const selectedFile = useMemo(
    () => repoFiles.find((f) => f.id === selectedFileId) || null,
    [repoFiles, selectedFileId]
  );

  const isSelectedRepoOwner = Boolean(
    user && selectedRepo && selectedRepo.ownerId === user.uid
  );

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--mx', `${px.toFixed(1)}%`);
    el.style.setProperty('--my', `${py.toFixed(1)}%`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] pb-28">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/88 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8 py-3">
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setSection('repos');
              setSelectedRepoId(null);
              setSelectedFileId(null);
            }}
            className="btn-spring flex items-center gap-2.5 min-w-0 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[var(--accent-fg)]">
              <FolderGit2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-[var(--fg)] truncate">
                SamedHub
              </div>
              <div className="text-[11px] text-[var(--muted)] truncate">
                Yazılımcı Kütüphanesi
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTap(580);
                setShowPalette(true);
              }}
              className="btn-spring inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--muted)]"
              aria-label="Hızlı arama"
              title="Hızlı Arama (⌘K)"
            >
              <Search className="h-3.5 w-3.5 text-[var(--fg)]" />
              <span className="hidden sm:inline mono text-[11px]">⌘K</span>
            </button>

            <button
              type="button"
              onClick={handleCycleAccent}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]"
              aria-label="Vurgu rengini değiştir"
              title="Renk Teması (Zümrüt / Okyanus / Kehribar / Mercan)"
            >
              <Palette className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleAppFullscreen}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
              aria-label={appFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
              title={appFullscreen ? 'Tam ekrandan çık' : 'Siteyi tam ekran yap'}
            >
              {appFullscreen ? (
                <Minimize2 className="h-4 w-4 text-[var(--accent)]" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleInstallPwa}
              className="btn-spring hidden xs:inline-flex sm:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--link)]"
              aria-label="Uygulamayı telefona kur"
              title="Ana Ekrana Uygulama Gibi Kur (PWA)"
            >
              <Smartphone className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                setSoundEnabled(next);
                if (next) playTap(620);
              }}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
              aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
            >
              {soundOn ? (
                <Volume2 className="h-4 w-4 text-[var(--fg)]" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                playTap(560);
                setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
              }}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
              aria-label="Temayı değiştir"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={async () => {
                  playTap(400);
                  await signOutUser();
                  notify('Çıkış yapıldı');
                }}
                className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg)]"
                title="Çıkış yap"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-bold text-[var(--accent-fg)]">
                    {getDisplayHandle(user).charAt(0).toUpperCase()}
                  </span>
                )}
                <LogOut className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>
            ) : (
              <button
                id="sign-in-btn"
                type="button"
                onClick={async () => {
                  playTap(580);
                  await ensureSignedIn();
                }}
                className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Giriş</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1600px] px-3 sm:px-6 lg:px-8 pt-4 sm:pt-5 space-y-5">
        {errorBanner && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-xs text-[var(--danger)]"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="font-semibold underline shrink-0"
            >
              Kapat
            </button>
          </div>
        )}

        {authNotice && !user && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--link)]/35 bg-[var(--surface)] px-4 py-3 text-xs">
            <span className="text-[var(--muted)]">{authNotice.message}</span>
            {authNotice.showExternalLink && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--link)] no-underline hover:underline shrink-0"
              >
                <span>Open in Browser to Sign In</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {/* SECTION: SNIPPETS */}
        {section === 'snippets' && (
          <SnippetLibrary
            snippets={allSnippets}
            currentUid={user?.uid || null}
            seeding={seeding}
            onOpenNew={async () => {
              const activeUser = await ensureSignedIn();
              if (activeUser) setShowNewSnippet(true);
            }}
            onUpdate={handleUpdateSnippet}
            onDelete={handleDeleteSnippet}
            onSeedLibrary={handleSeedLibrary}
            onRunInLab={openInPlayground}
            onCodeShot={setCodeShotPayload}
            onNotify={notify}
          />
        )}

        {/* SECTION: DEVTOOLS & RESOURCES */}
        {section === 'tools' && (
          <DevToolsView
            resources={allResources}
            ownedRepos={allRepos.filter((r) => user && r.ownerId === user.uid)}
            currentUid={user?.uid || null}
            seeding={seeding}
            onOpenNewResource={async () => {
              const activeUser = await ensureSignedIn();
              if (activeUser) setShowNewResource(true);
            }}
            onDeleteResource={handleDeleteResource}
            onSeedLibrary={handleSeedLibrary}
            onNotify={notify}
            requestedTab={requestedToolTab}
            onConsumeRequestedTab={() => setRequestedToolTab(null)}
            playgroundPayload={playgroundPayload}
            onConsumePlaygroundPayload={() => setPlaygroundPayload(null)}
            onCommitToRepo={handleCommitFromLab}
            onCodeShot={setCodeShotPayload}
            onSaveAsSnippet={async (data) => {
              await handleCreateSnippet({
                title: data.title.slice(0, 90),
                description: 'Kod Lab Ultra üzerinden kaydedildi.',
                code: data.code.slice(0, 14800),
                language: data.language,
                category:
                  data.language === 'HTML/CSS'
                    ? 'css'
                    : data.language === 'Python'
                      ? 'algoritma'
                      : 'hook',
                isPublic: true
              });
            }}
          />
        )}

        {/* SECTION: REPOS */}
        {section === 'repos' && !selectedRepo && (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 animate-spring">
              <HeroWave theme={theme} />

              <div className="relative z-10 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <p className="mono text-xs text-[var(--accent)]">
                      @{activeProfile?.handle || (user ? getDisplayHandle(user) : 'samedhub')}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--fg)] leading-tight">
                      {activeProfile?.displayName
                        ? `${activeProfile.displayName} · Kod Kütüphanesi`
                        : 'Tam kapsamlı mobil yazılımcı kütüphanen.'}
                    </h1>
                    <p className="max-w-lg text-xs sm:text-sm leading-relaxed text-[var(--muted)]">
                      {activeProfile?.bio ||
                        'Repolarını yönet, GitHub’dan proje çek, hazır snippet’leri kopyala veya Kod Lab’da canlı çalıştır.'}
                    </p>

                    {activeProfile && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-[var(--muted)]">
                        {activeProfile.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                            {activeProfile.location}
                          </span>
                        )}
                        {activeProfile.githubHandle && (
                          <a
                            href={`https://github.com/${activeProfile.githubHandle}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mono inline-flex items-center gap-1 text-[var(--link)] no-underline hover:underline"
                          >
                            <span>github.com/{activeProfile.githubHandle}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {activeProfile.websiteUrl && (
                          <a
                            href={activeProfile.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mono inline-flex items-center gap-1 text-[var(--link)] no-underline hover:underline"
                          >
                            <span>
                              {activeProfile.websiteUrl.replace(/^https?:\/\//, '')}
                            </span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      playTap(560);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowProfileModal(true);
                    }}
                    className="btn-spring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/85 px-2.5 text-xs font-medium text-[var(--fg)] backdrop-blur-xs"
                    title="Geliştirici profilini düzenle"
                  >
                    <UserRound className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span className="hidden sm:inline">Profil</span>
                  </button>
                </div>

                {/* Live Library Metrics */}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 px-2.5 py-2.5 text-center backdrop-blur-xs">
                    <div className="mono text-base sm:text-lg font-bold text-[var(--fg)]">
                      {allRepos.length}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">Repo</div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 px-2.5 py-2.5 text-center backdrop-blur-xs">
                    <div className="mono text-base sm:text-lg font-bold text-[var(--accent)]">
                      {allSnippets.length}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">Snippet</div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 px-2.5 py-2.5 text-center backdrop-blur-xs">
                    <div className="mono text-base sm:text-lg font-bold text-[var(--link)]">
                      {allCommits.length}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">Commit</div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 px-2.5 py-2.5 text-center backdrop-blur-xs">
                    <div className="mono text-base sm:text-lg font-bold text-[var(--star)]">
                      {allResources.length}
                    </div>
                    <div className="text-[11px] text-[var(--muted)]">Kaynak</div>
                  </div>
                </div>

                {(allRepos.length > 0 || allSnippets.length > 0) && (
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)]/75 p-3 backdrop-blur-xs">
                    <LanguageBar
                      title="Kütüphane Dil Dağılımı"
                      languages={[
                        ...allRepos.map((r) => r.language),
                        ...allSnippets.map((s) => s.language)
                      ]}
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    id="open-new-repo-btn"
                    type="button"
                    onClick={async () => {
                      playTap(600);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewRepo(true);
                    }}
                    className="btn-spring inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--accent-fg)]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Yeni Repo</span>
                  </button>

                  <button
                    id="open-github-import-btn"
                    type="button"
                    onClick={async () => {
                      playTap(600);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowGitHubImport(true);
                    }}
                    className="btn-spring inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/85 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--fg)] backdrop-blur-xs"
                  >
                    <DownloadCloud className="h-4 w-4 text-[var(--link)]" />
                    <span>GitHub’dan Al</span>
                  </button>

                  {(allRepos.length === 0 || allSnippets.length === 0) && (
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={handleSeedLibrary}
                      className="btn-spring inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]/85 px-3.5 py-2 text-xs font-semibold text-[var(--fg)] backdrop-blur-xs disabled:opacity-60"
                    >
                      <Sparkles className="h-4 w-4 text-[var(--star)]" />
                      <span>
                        {seeding ? 'Kuruluyor...' : 'Hazır Kütüphaneyi Kur'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Pinned Repositories Strip */}
            {activeProfile &&
              activeProfile.pinnedRepoIds.length > 0 &&
              allRepos.some((r) => activeProfile.pinnedRepoIds.includes(r.id)) && (
                <section className="space-y-2.5 animate-spring">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
                    <Pin className="h-3.5 w-3.5 text-[var(--star)]" />
                    <span>Sabitlenmiş Repolar</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {allRepos
                      .filter((r) => activeProfile.pinnedRepoIds.includes(r.id))
                      .map((repo) => (
                        <button
                          key={`pin-${repo.id}`}
                          type="button"
                          onClick={() => {
                            playTap(540);
                            setSelectedRepoId(repo.id);
                            setRepoTab('code');
                          }}
                          className="repo-card text-left rounded-2xl border border-[var(--star)]/35 bg-[var(--surface)] p-3.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="mono text-sm font-semibold text-[var(--link)] truncate">
                              {repo.name}
                            </span>
                            <span className="text-[11px] text-[var(--muted)] shrink-0">
                              {repo.language}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--muted)] truncate m-0">
                            {repo.description}
                          </p>
                        </button>
                      ))}
                  </div>
                </section>
              )}

            <ContributionGraph timestamps={contributionTimestamps} />

            <ActivityFeed
              repos={allRepos}
              commits={allCommits}
              onOpenRepo={(repoId, tab) => {
                setSelectedRepoId(repoId);
                setRepoTab(tab || 'code');
                setSelectedFileId(null);
              }}
            />

            {/* Search & Filter Controls */}
            <section className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
                  <input
                    id="repo-search"
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Repo, etiket veya dil ara..."
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-10 pr-3.5 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
                  />
                </div>

                <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs shrink-0">
                  {(
                    [
                      ['all', 'Tümü'],
                      ['mine', 'Benimkiler'],
                      ['starred', 'Yıldızlı']
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        playTap(500);
                        setHomeFilter(id);
                      }}
                      className="btn-spring flex-1 sm:flex-none rounded-lg px-3 py-2 font-medium transition-colors"
                      style={{
                        backgroundColor:
                          homeFilter === id ? 'var(--surface-2)' : 'transparent',
                        color:
                          homeFilter === id ? 'var(--fg)' : 'var(--muted)'
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {availableLanguages.length > 2 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 whitespace-nowrap">
                  {availableLanguages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        playTap(480);
                        setLangFilter(lang);
                      }}
                      className="btn-spring inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium"
                      style={{
                        borderColor:
                          langFilter === lang ? 'var(--link)' : 'var(--border)',
                        backgroundColor:
                          langFilter === lang
                            ? 'var(--surface-2)'
                            : 'var(--surface)',
                        color:
                          langFilter === lang ? 'var(--fg)' : 'var(--muted)'
                      }}
                    >
                      {lang !== 'Tümü' && (
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor:
                              LANGUAGE_COLORS[lang] || 'var(--accent)'
                          }}
                        />
                      )}
                      <span>{lang}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Repo Cards Grid */}
            <section aria-label="Repolar" className="space-y-3">
              {!reposLoaded ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[0, 1].map((n) => (
                    <div
                      key={n}
                      className="skeleton h-36 rounded-2xl border border-[var(--border)]"
                    />
                  ))}
                </div>
              ) : filteredRepos.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 p-8 text-center space-y-3 animate-spring">
                  <FolderGit2 className="mx-auto h-9 w-9 text-[var(--muted)]" />
                  <h2 className="text-base font-semibold text-[var(--fg)]">
                    {allRepos.length === 0
                      ? 'Henüz hiç repo yok'
                      : 'Filtreye uyan repo bulunamadı'}
                  </h2>
                  <p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--muted)]">
                    {allRepos.length === 0
                      ? 'İlk reponu aç ya da tek tıkla örnek repolar, 5 hazır kod snippet’i ve kaynaklarla kütüphaneni kur.'
                      : 'Aramayı temizleyerek tüm repoları görebilirsin.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const activeUser = await ensureSignedIn();
                        if (activeUser) setShowNewRepo(true);
                      }}
                      className="btn-spring min-h-[42px] rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                    >
                      + Yeni Repo
                    </button>
                    {allRepos.length === 0 && (
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeedLibrary}
                        className="btn-spring min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
                      >
                        {seeding ? 'Kuruluyor...' : 'Hazır Kütüphaneyi Kur'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {filteredRepos.map((repo, idx) => {
                    const stars = starCountByRepo.get(repo.id) || 0;
                    const starred = userStarredRepoIds.has(repo.id);
                    return (
                      <div
                        key={repo.id}
                        role="button"
                        tabIndex={0}
                        onPointerMove={handleCardPointerMove}
                        onClick={() => {
                          playTap(520);
                          setSelectedRepoId(repo.id);
                          setRepoTab('code');
                          setSelectedFileId(null);
                          setEditingReadme(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedRepoId(repo.id);
                            setRepoTab('code');
                          }
                        }}
                        className="repo-card animate-spring cursor-pointer rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 flex flex-col justify-between gap-3"
                        style={{ animationDelay: `${idx * 50}ms` }}
                      >
                        <div className="space-y-2 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                                <span className="truncate">{repo.ownerName}</span>
                                <span>/</span>
                              </div>
                              <h3 className="mono text-base font-semibold text-[var(--link)] truncate">
                                {repo.name}
                              </h3>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--muted)]">
                              {repo.isPublic ? (
                                <Globe className="h-3 w-3 text-[var(--accent)]" />
                              ) : (
                                <Lock className="h-3 w-3 text-[var(--star)]" />
                              )}
                              <span>{repo.isPublic ? 'Açık' : 'Gizli'}</span>
                            </span>
                          </div>

                          <p className="text-xs leading-relaxed text-[var(--muted)] line-clamp-2">
                            {repo.description}
                          </p>

                          {repo.tags && repo.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {repo.tags.slice(0, 4).map((tag) => (
                                <span
                                  key={tag}
                                  className="mono rounded-md bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--link)]"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]/70 text-xs">
                          <div className="flex items-center gap-3 text-[var(--muted)] min-w-0">
                            <span className="inline-flex items-center gap-1.5 truncate">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor:
                                    LANGUAGE_COLORS[repo.language] ||
                                    'var(--accent)'
                                }}
                              />
                              <span className="truncate">{repo.language}</span>
                            </span>
                            <span className="text-[11px] shrink-0">
                              {formatRelativeTimeTr(repo.updatedAt)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => handleToggleStar(repo, e)}
                            className="btn-spring inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium"
                            style={{
                              color: starred ? 'var(--star)' : 'var(--muted)',
                              borderColor: starred
                                ? 'color-mix(in srgb, var(--star) 45%, var(--border))'
                                : 'var(--border)'
                            }}
                            aria-label="Repoyu yıldızla"
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                poppedStarRepo === repo.id ? 'star-pop' : ''
                              }`}
                              fill={starred ? 'currentColor' : 'none'}
                            />
                            <span className="mono">{stars}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* SECTION: REPO DETAIL VIEW */}
        {section === 'repos' && selectedRepo && (
          <div className="space-y-4 animate-spring">
            <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      playTap(440);
                      setSelectedRepoId(null);
                      setSelectedFileId(null);
                    }}
                    className="btn-spring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                    aria-label="Repolara dön"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                      <span className="truncate">{selectedRepo.ownerName}</span>
                      <span>/</span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-0.5 text-[10px]">
                        {selectedRepo.isPublic ? 'Açık' : 'Gizli'}
                      </span>
                    </div>
                    <h1 className="mono text-lg sm:text-xl font-bold text-[var(--fg)] truncate">
                      {selectedRepo.name}
                    </h1>
                    {selectedRepo.forkedFrom && (
                      <div className="text-[11px] text-[var(--muted)]">
                        Çatallandı: <span className="mono">{selectedRepo.forkedFrom}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playCommitSuccess();
                      downloadRepoAsZip(selectedRepo.name, selectedRepo.readme, repoFiles);
                      notify(`${selectedRepo.name}.zip indirildi!`);
                    }}
                    className="btn-spring inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg)]"
                    aria-label="Repoyu ZIP olarak indir"
                    title="Tüm repoyu ZIP olarak indir"
                  >
                    <FolderArchive className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span className="hidden sm:inline">ZIP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportRepo(selectedRepo)}
                    className="btn-spring inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                    aria-label="Repoyu JSON olarak indir"
                    title="Repoyu dışa aktar (JSON)"
                  >
                    <Download className="h-4 w-4" />
                  </button>

                  {selectedRepo.isPublic && (
                    <button
                      type="button"
                      disabled={forking}
                      onClick={() => handleForkRepo(selectedRepo)}
                      className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] disabled:opacity-60"
                    >
                      <GitFork className="h-3.5 w-3.5 text-[var(--link)]" />
                      <span>{forking ? '...' : 'Fork'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => handleToggleStar(selectedRepo, e)}
                    className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold"
                    style={{
                      color: userStarredRepoIds.has(selectedRepo.id)
                        ? 'var(--star)'
                        : 'var(--fg)'
                    }}
                  >
                    <Star
                      className={`h-4 w-4 ${
                        poppedStarRepo === selectedRepo.id ? 'star-pop' : ''
                      }`}
                      fill={
                        userStarredRepoIds.has(selectedRepo.id)
                          ? 'currentColor'
                          : 'none'
                      }
                    />
                    <span className="mono">
                      {starCountByRepo.get(selectedRepo.id) || 0}
                    </span>
                  </button>

                  {isSelectedRepoOwner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRepo(selectedRepo)}
                      className="btn-spring inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--danger)]"
                      aria-label="Repoyu sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[var(--muted)] leading-relaxed">
                {selectedRepo.description}
              </p>

              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--muted)]">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] px-2.5 py-1 mono text-[var(--fg)]">
                  <GitBranch className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {selectedRepo.defaultBranch}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        LANGUAGE_COLORS[selectedRepo.language] || 'var(--accent)'
                    }}
                  />
                  {selectedRepo.language}
                </span>
                {(selectedRepo.tags || []).map((tag) => (
                  <span
                    key={tag}
                    className="mono rounded-md bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 text-[11px] text-[var(--link)]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>

              {repoFiles.length > 0 && (
                <div className="pt-1">
                  <LanguageBar languages={repoFiles.map((f) => f.language)} />
                </div>
              )}
            </section>

            {/* Sliding-Pill Repo Tabs */}
            <div
              ref={tabBarRef}
              className="relative flex items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1 text-xs overflow-x-auto"
            >
              <div
                ref={tabIndicatorRef}
                className="tab-slider pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-[var(--surface-2)]"
                aria-hidden="true"
              />
              {(
                [
                  ['code', 'Kod', Code2, repoFiles.length],
                  ['commits', 'Commit', GitCommitHorizontal, selectedRepoCommits.length],
                  ['prs', 'PR', GitPullRequest, repoPullRequests.filter((p) => p.status === 'open').length],
                  ['issues', 'Issue', CircleDot, repoIssues.filter((i) => i.status === 'open').length],
                  ['releases', 'Sürüm', Tag, repoReleases.length],
                  ['readme', 'README', BookOpen, null]
                ] as const
              ).map(([id, label, Icon, count]) => (
                <button
                  key={id}
                  type="button"
                  data-tab={id}
                  onClick={() => {
                    playTap(520);
                    setRepoTab(id);
                    if (id !== 'code') {
                      setSelectedFileId(null);
                      setShowUploadView(false);
                    }
                  }}
                  className="relative z-10 flex flex-1 min-h-[40px] items-center justify-center gap-1 rounded-xl px-1.5 py-2 font-medium transition-colors whitespace-nowrap"
                  style={{
                    color: repoTab === id ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{label}</span>
                  {count !== null && (
                    <span className="mono text-[11px] opacity-80">{count}</span>
                  )}
                </button>
              ))}
            </div>

            {repoTab === 'code' && (
              <div className="space-y-4">
                {showUploadView ? (
                  <GitHubUploadView
                    repoName={selectedRepo.name}
                    defaultBranch={selectedRepo.defaultBranch || 'main'}
                    initialDir={repoDir}
                    uploading={uploadingFiles}
                    uploadProgress={uploadProgress}
                    onCancel={() => setShowUploadView(false)}
                    onCommitUpload={handleCommitStagedUpload}
                  />
                ) : selectedFile ? (
                  <CodeViewer
                    file={selectedFile}
                    canEdit={isSelectedRepoOwner}
                    onBack={() => setSelectedFileId(null)}
                    onSaveEdit={handleSaveFileEdit}
                    onDeleteFile={handleDeleteFile}
                    onRunInLab={openInPlayground}
                    onCodeShot={setCodeShotPayload}
                  />
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-5 items-start">
                    {/* Main Column: GitHub File Table + Inline README.md Card */}
                    <div className="space-y-4 min-w-0">
                      <FileTreeView
                        repoName={selectedRepo.name}
                        ownerName={selectedRepo.ownerName}
                        ownerPhoto={selectedRepo.ownerPhoto}
                        defaultBranch={selectedRepo.defaultBranch || 'main'}
                        files={repoFiles}
                        commits={selectedRepoCommits}
                        canEdit={isSelectedRepoOwner}
                        currentDir={repoDir}
                        onChangeDir={setRepoDir}
                        onOpenFile={(id) => setSelectedFileId(id)}
                        onCreateFile={() => setShowNewFile(true)}
                        onOpenUpload={(dir) => {
                          setRepoDir(dir);
                          setShowUploadView(true);
                        }}
                        onOpenCommits={() => setRepoTab('commits')}
                        onDownloadZip={() => {
                          downloadRepoAsZip(
                            selectedRepo.name,
                            selectedRepo.readme,
                            repoFiles
                          );
                          notify(`${selectedRepo.name}.zip indirildi!`);
                        }}
                        onNotify={notify}
                      />

                      {/* GitHub Inline README.md Box right below the file list */}
                      {!repoDir && (() => {
                        const readmeFile = repoFiles.find(
                          (f) => f.path.toLowerCase() === 'readme.md'
                        );
                        const readmeBody =
                          readmeFile?.content || selectedRepo.readme || '';
                        if (!readmeBody.trim() && !isSelectedRepoOwner) return null;
                        return (
                          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs">
                              <span className="flex items-center gap-2 font-semibold text-[var(--fg)] mono">
                                <BookOpen className="h-3.5 w-3.5 text-[var(--muted)]" />
                                <span>README.md</span>
                              </span>
                              {isSelectedRepoOwner && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTap(540);
                                    setRepoTab('readme');
                                    setEditingReadme(true);
                                  }}
                                  className="text-[11px] font-semibold text-[var(--link)] hover:underline"
                                >
                                  Düzenle
                                </button>
                              )}
                            </div>
                            <div className="p-4 sm:p-6">
                              {readmeBody.trim() ? (
                                <MarkdownView content={readmeBody} />
                              ) : (
                                <p className="m-0 text-xs text-[var(--muted)]">
                                  Henüz README.md yok. Projeni tanıtmak için sağ üstten düzenleyebilirsin.
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Right Sidebar: GitHub "About" + Topics + Stats + Languages */}
                    <aside className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4">
                      <div className="space-y-2">
                        <h3 className="m-0 text-xs font-bold uppercase tracking-wider text-[var(--fg)]">
                          Hakkında
                        </h3>
                        <p className="m-0 text-xs leading-relaxed text-[var(--muted)]">
                          {selectedRepo.description ||
                            'Bu repo için henüz açıklama eklenmedi.'}
                        </p>
                      </div>

                      {selectedRepo.tags && selectedRepo.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedRepo.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-[var(--link)]/12 border border-[var(--link)]/30 px-2.5 py-0.5 text-[11px] font-medium text-[var(--link)]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="space-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--muted)]">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5">
                            <Star className="h-3.5 w-3.5 text-[var(--star)]" />
                            <span>Yıldız</span>
                          </span>
                          <span className="mono font-semibold text-[var(--fg)]">
                            {starCountByRepo.get(selectedRepo.id) || 0}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5">
                            <GitCommitHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" />
                            <span>Commit</span>
                          </span>
                          <span className="mono font-semibold text-[var(--fg)]">
                            {selectedRepoCommits.length}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5">
                            <Tag className="h-3.5 w-3.5 text-[var(--link)]" />
                            <span>Sürüm</span>
                          </span>
                          <span className="mono font-semibold text-[var(--fg)]">
                            {repoReleases.length}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5">
                            {selectedRepo.isPublic ? (
                              <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-[var(--star)]" />
                            )}
                            <span>Görünürlük</span>
                          </span>
                          <span className="font-semibold text-[var(--fg)]">
                            {selectedRepo.isPublic ? 'Herkese Açık' : 'Gizli'}
                          </span>
                        </div>
                      </div>

                      {repoFiles.length > 0 && (
                        <div className="border-t border-[var(--border)] pt-3 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[var(--fg)]">
                            Diller
                          </div>
                          <LanguageBar languages={repoFiles.map((f) => f.language)} />
                        </div>
                      )}
                    </aside>
                  </div>
                )}
              </div>
            )}

            {repoTab === 'prs' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden animate-spring">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
                  <div className="flex items-center gap-1.5 text-xs">
                    {(
                      [
                        ['open', 'Açık'],
                        ['merged', 'Birleşti'],
                        ['closed', 'Kapalı']
                      ] as const
                    ).map(([st, label]) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          playTap(500);
                          setPrFilter(st);
                        }}
                        className="btn-spring rounded-lg px-2.5 py-1 font-medium"
                        style={{
                          backgroundColor:
                            prFilter === st ? 'var(--surface)' : 'transparent',
                          color: prFilter === st ? 'var(--fg)' : 'var(--muted)'
                        }}
                      >
                        {label} (
                        {repoPullRequests.filter((p) => p.status === st).length})
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      playTap(580);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewPr(true);
                    }}
                    className="btn-spring inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Yeni PR</span>
                  </button>
                </div>

                {repoPullRequests.filter((p) => p.status === prFilter).length ===
                0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)] space-y-2">
                    <p>
                      {prFilter === 'open'
                        ? 'Şu an açık Pull Request yok.'
                        : prFilter === 'merged'
                          ? 'Henüz birleştirilmiş Pull Request yok.'
                          : 'Kapatılmış Pull Request yok.'}
                    </p>
                    {prFilter === 'open' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const activeUser = await ensureSignedIn();
                          if (activeUser) setShowNewPr(true);
                        }}
                        className="btn-spring rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                      >
                        + İlk PR’ı Aç
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {repoPullRequests
                      .filter((p) => p.status === prFilter)
                      .map((pr) => {
                        const isExpanded = expandedPrId === pr.id;
                        const canManage = Boolean(
                          user &&
                            (user.uid === pr.ownerId ||
                              user.uid === pr.repoOwnerId)
                        );
                        return (
                          <div key={pr.id} className="p-4 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => {
                                  playTap(520);
                                  setExpandedPrId((prev) =>
                                    prev === pr.id ? null : pr.id
                                  );
                                }}
                                className="flex-1 min-w-0 text-left space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  {pr.status === 'merged' ? (
                                    <GitMerge className="h-4 w-4 text-[var(--link)] shrink-0" />
                                  ) : pr.status === 'closed' ? (
                                    <XCircle className="h-4 w-4 text-[var(--danger)] shrink-0" />
                                  ) : (
                                    <GitPullRequest className="h-4 w-4 text-[var(--accent)] shrink-0" />
                                  )}
                                  <span className="text-sm font-semibold text-[var(--fg)]">
                                    {pr.title}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                  <span className="mono rounded-md bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 text-[var(--link)]">
                                    {pr.sourceBranch}
                                  </span>
                                  <span className="text-[var(--muted)]">→</span>
                                  <span className="mono rounded-md bg-[var(--bg)] border border-[var(--border)] px-1.5 py-0.5 text-[var(--fg)]">
                                    {pr.targetBranch}
                                  </span>
                                  <span className="mono text-[var(--muted)]">
                                    · {pr.filePath}
                                  </span>
                                  <span className="mono text-[var(--accent)]">
                                    +{pr.additions}
                                  </span>
                                  <span className="mono text-[var(--danger)]">
                                    -{pr.deletions}
                                  </span>
                                </div>

                                {pr.description && (
                                  <p className="text-xs text-[var(--muted)] m-0">
                                    {pr.description}
                                  </p>
                                )}

                                <div className="text-[11px] text-[var(--muted)]">
                                  {pr.authorName} ·{' '}
                                  {formatRelativeTimeTr(pr.createdAt)} ·{' '}
                                  <span className="text-[var(--link)]">
                                    {isExpanded
                                      ? 'Diff’i gizle'
                                      : 'Diff’i incele'}
                                  </span>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {pr.status === 'open' && isSelectedRepoOwner && (
                                  <button
                                    type="button"
                                    disabled={mergingPrId === pr.id}
                                    onClick={() => handleMergePullRequest(pr)}
                                    className="btn-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-60"
                                  >
                                    <GitMerge className="h-3.5 w-3.5" />
                                    <span>
                                      {mergingPrId === pr.id
                                        ? 'Birleşiyor...'
                                        : 'Merge'}
                                    </span>
                                  </button>
                                )}
                                {pr.status !== 'merged' && canManage && (
                                  <button
                                    type="button"
                                    onClick={() => handleClosePullRequest(pr)}
                                    className="btn-spring rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
                                  >
                                    {pr.status === 'open' ? 'Kapat' : 'Aç'}
                                  </button>
                                )}
                                {canManage && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePullRequest(pr)}
                                    className="btn-spring inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--danger)]"
                                    aria-label="PR sil"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {isExpanded && (
                              <CommitDiffView
                                patch={pr.diffPatch}
                                filePath={pr.filePath}
                                additions={pr.additions}
                                deletions={pr.deletions}
                              />
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {repoTab === 'commits' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>Commit Geçmişi</span>
                  <span>Diff için commite dokun</span>
                </div>
                {selectedRepoCommits.length === 0 ? (
                  <p className="text-center text-xs text-[var(--muted)] py-6">
                    Henüz commit kaydı yok.
                  </p>
                ) : (
                  <ol className="relative border-l-2 border-[var(--border)] ml-2.5 space-y-5">
                    {selectedRepoCommits.map((c, idx) => {
                      const isExpanded = expandedCommitId === c.id;
                      return (
                        <li
                          key={c.id}
                          className="pl-5 relative animate-spring"
                          style={{ animationDelay: `${idx * 45}ms` }}
                        >
                          <span
                            className={`absolute -left-[9px] top-1.5 h-4 w-4 rounded-full border-2 border-[var(--surface)] bg-[var(--accent)] ${
                              idx === 0 ? 'commit-node-latest' : ''
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              playTap(520);
                              setExpandedCommitId((prev) =>
                                prev === c.id ? null : c.id
                              );
                            }}
                            className="w-full text-left flex flex-wrap items-start justify-between gap-2 rounded-xl p-1.5 -m-1.5 hover:bg-[var(--surface-2)]/60 transition-colors"
                          >
                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-semibold text-[var(--fg)] m-0">
                                {c.message}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                                <span>{c.authorName}</span>
                                <span>·</span>
                                <span className="mono text-[11px]">{c.filePath}</span>
                                <span>·</span>
                                <span>{formatRelativeTimeTr(c.createdAt)}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 mono text-[11px] shrink-0">
                              <span className="rounded-md bg-[var(--accent)]/15 px-1.5 py-0.5 text-[var(--accent)]">
                                +{c.additions}
                              </span>
                              {c.deletions > 0 && (
                                <span className="rounded-md bg-[var(--danger)]/15 px-1.5 py-0.5 text-[var(--danger)]">
                                  -{c.deletions}
                                </span>
                              )}
                              <span className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[var(--muted)]">
                                {c.sha}
                              </span>
                            </div>
                          </button>

                          {isExpanded && (
                            <CommitDiffView
                              patch={c.diffPatch}
                              filePath={c.filePath}
                              additions={c.additions}
                              deletions={c.deletions}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            )}

            {repoTab === 'issues' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setIssueFilter('open')}
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{
                        color:
                          issueFilter === 'open' ? 'var(--fg)' : 'var(--muted)'
                      }}
                    >
                      <CircleDot className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>
                        Açık ({repoIssues.filter((i) => i.status === 'open').length})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIssueFilter('closed')}
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{
                        color:
                          issueFilter === 'closed' ? 'var(--fg)' : 'var(--muted)'
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--link)]" />
                      <span>
                        Kapalı ({repoIssues.filter((i) => i.status === 'closed').length})
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      playTap(580);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewIssue(true);
                    }}
                    className="btn-spring inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Issue Aç</span>
                  </button>
                </div>

                {repoIssues.filter((i) => i.status === issueFilter).length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)]">
                    {issueFilter === 'open'
                      ? 'Açık issue yok. Yeni bir görev veya fikir ekleyebilirsin.'
                      : 'Henüz kapatılmış issue yok.'}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {repoIssues
                      .filter((i) => i.status === issueFilter)
                      .map((issue) => {
                        const labelMeta =
                          ISSUE_LABEL_META[issue.label] ||
                          ISSUE_LABEL_META.ozellik;
                        const canToggle = Boolean(
                          user &&
                            (user.uid === issue.ownerId ||
                              user.uid === issue.repoOwnerId)
                        );
                        const issueComments = repoComments.filter(
                          (cm) => cm.issueId === issue.id
                        );
                        const isOpenThread = expandedIssueId === issue.id;
                        return (
                          <div key={issue.id} className="px-4 py-3.5 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-semibold text-[var(--fg)]">
                                    {issue.title}
                                  </span>
                                  <span
                                    className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                                    style={{
                                      backgroundColor: labelMeta.bg,
                                      color: labelMeta.fg
                                    }}
                                  >
                                    {labelMeta.text}
                                  </span>
                                </div>
                                {issue.body && (
                                  <p className="text-xs text-[var(--muted)] leading-relaxed m-0">
                                    {issue.body}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--muted)] pt-0.5">
                                  <span>
                                    {issue.authorName} ·{' '}
                                    {formatRelativeTimeTr(issue.createdAt)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playTap(520);
                                      setExpandedIssueId((prev) =>
                                        prev === issue.id ? null : issue.id
                                      );
                                      setCommentDraft('');
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold text-[var(--link)] hover:underline"
                                  >
                                    <MessageSquare className="h-3 w-3" />
                                    <span>
                                      {isOpenThread
                                        ? 'Yorumları Gizle'
                                        : `Yorumlar (${issueComments.length})`}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              {canToggle && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleIssueStatus(issue)}
                                  className="btn-spring shrink-0 min-h-[34px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-medium text-[var(--fg)]"
                                >
                                  {issue.status === 'open' ? 'Kapat' : 'Yeniden Aç'}
                                </button>
                              )}
                            </div>

                            {isOpenThread && (
                              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2.5 animate-spring">
                                {issueComments.length === 0 ? (
                                  <p className="text-xs text-[var(--muted)] m-0">
                                    Henüz yorum yok. İlk yanıtı yaz!
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {issueComments.map((cm) => {
                                      const canDelComment = Boolean(
                                        user &&
                                          (user.uid === cm.ownerId ||
                                            user.uid === cm.repoOwnerId)
                                      );
                                      return (
                                        <div
                                          key={cm.id}
                                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs space-y-1"
                                        >
                                          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                                            <span>
                                              <strong className="text-[var(--fg)]">
                                                {cm.authorName}
                                              </strong>{' '}
                                              · {formatRelativeTimeTr(cm.createdAt)}
                                            </span>
                                            {canDelComment && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  handleDeleteIssueComment(cm)
                                                }
                                                className="text-[var(--danger)] hover:underline"
                                              >
                                                Sil
                                              </button>
                                            )}
                                          </div>
                                          <p className="text-xs text-[var(--fg)] leading-relaxed m-0 whitespace-pre-wrap">
                                            {cm.body}
                                          </p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleAddIssueComment(issue);
                                  }}
                                  className="flex items-center gap-2 pt-1"
                                >
                                  <input
                                    type="text"
                                    maxLength={2000}
                                    value={commentDraft}
                                    onChange={(e) =>
                                      setCommentDraft(e.target.value)
                                    }
                                    placeholder="Yorum yaz..."
                                    className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
                                  />
                                  <button
                                    type="submit"
                                    className="btn-spring inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    <span>Gönder</span>
                                  </button>
                                </form>
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {repoTab === 'releases' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
                  <span className="text-xs font-medium text-[var(--muted)]">
                    Sürümler ({repoReleases.length})
                  </span>
                  {isSelectedRepoOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        playTap(580);
                        setShowNewRelease(true);
                      }}
                      className="btn-spring inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-fg)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Yeni Sürüm</span>
                    </button>
                  )}
                </div>

                {repoReleases.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--muted)] space-y-2">
                    <p>Bu repo için henüz sürüm yayınlanmadı.</p>
                    {isSelectedRepoOwner && (
                      <button
                        type="button"
                        onClick={() => setShowNewRelease(true)}
                        className="btn-spring rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
                      >
                        + v1.0.0 Yayınla
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {repoReleases.map((rel, idx) => (
                      <article
                        key={rel.id}
                        className="p-4 sm:p-5 space-y-3 animate-spring"
                        style={{ animationDelay: `${idx * 45}ms` }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="mono inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--accent)]">
                                <Tag className="h-3 w-3" />
                                {rel.tagName}
                              </span>
                              {idx === 0 && !rel.prerelease && (
                                <span className="rounded-full bg-[var(--link)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--link)]">
                                  En Güncel
                                </span>
                              )}
                              {rel.prerelease && (
                                <span className="rounded-full bg-[var(--star)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--star)]">
                                  Ön Sürüm
                                </span>
                              )}
                            </div>
                            <h3 className="text-base font-bold text-[var(--fg)] m-0">
                              {rel.title}
                            </h3>
                            <div className="text-[11px] text-[var(--muted)]">
                              {rel.authorName} · {formatRelativeTimeTr(rel.createdAt)}
                            </div>
                          </div>

                          {isSelectedRepoOwner && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRelease(rel)}
                              className="btn-spring inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--danger)]"
                              aria-label="Sürümü sil"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        {rel.notes && (
                          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                            <MarkdownView content={rel.notes} />
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {repoTab === 'readme' && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
                  <span className="mono text-xs font-semibold text-[var(--fg)]">
                    README.md
                  </span>
                  {isSelectedRepoOwner && !editingReadme && (
                    <button
                      type="button"
                      onClick={() => {
                        playTap(560);
                        setEditingReadme(true);
                      }}
                      className="btn-spring rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--fg)]"
                    >
                      Canlı Düzenle
                    </button>
                  )}
                </div>

                <div className="p-5">
                  {editingReadme ? (
                    <ReadmeEditor
                      initialValue={selectedRepo.readme}
                      onSave={handleSaveReadme}
                      onCancel={() => setEditingReadme(false)}
                    />
                  ) : (
                    <MarkdownView content={selectedRepo.readme} />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Sliding-Pill Floating Bottom Navigation */}
      <nav
        aria-label="Ana bölümler"
        className="fixed bottom-3 left-0 right-0 z-30 px-4 pointer-events-none"
      >
        <div
          ref={bottomNavRef}
          className="pointer-events-auto relative mx-auto flex max-w-sm items-center rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)]/92 p-1.5 shadow-xl backdrop-blur-md"
        >
          <div
            ref={bottomIndicatorRef}
            className="tab-slider pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 rounded-xl bg-[var(--surface-2)]"
            aria-hidden="true"
          />
          {(
            [
              ['repos', 'Repolar', FolderGit2],
              ['snippets', 'Snippet', Code2],
              ['tools', 'Araçlar', Wrench]
            ] as const
          ).map(([id, label, Icon]) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                data-nav={id}
                onClick={() => {
                  playTap(540);
                  setSection(id);
                  if (id !== 'repos') setSelectedRepoId(null);
                }}
                className="relative z-10 flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors"
                style={{ color: active ? 'var(--fg)' : 'var(--muted)' }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{ color: active ? 'var(--accent)' : 'currentColor' }}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Command Palette & Modals */}
      <CommandPalette
        open={showPalette}
        onClose={() => setShowPalette(false)}
        repos={allRepos}
        snippets={allSnippets}
        resources={allResources}
        onSelectRepo={(id) => {
          setSection('repos');
          setSelectedRepoId(id);
          setRepoTab('code');
        }}
        onJumpSnippets={() => {
          setSection('snippets');
          setSelectedRepoId(null);
        }}
        onJumpTools={() => {
          setSection('tools');
          setSelectedRepoId(null);
        }}
      />

      <CreateRepoModal
        open={showNewRepo}
        onClose={() => setShowNewRepo(false)}
        onSubmit={handleCreateRepo}
      />
      <GitHubImportModal
        open={showGitHubImport}
        onClose={() => setShowGitHubImport(false)}
        onImport={handleImportGitHubRepo}
      />
      <ProfileModal
        open={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        initial={user ? profiles.find((p) => p.uid === user.uid) || null : null}
        defaultName={user ? getDisplayHandle(user) : 'Samed'}
        ownedRepos={allRepos.filter((r) => user && r.ownerId === user.uid)}
        onSave={handleSaveProfile}
      />
      <CreateFileModal
        open={showNewFile}
        onClose={() => setShowNewFile(false)}
        onSubmit={handleCreateFile}
      />
      <PullRequestModal
        open={showNewPr}
        onClose={() => setShowNewPr(false)}
        defaultBranch={selectedRepo?.defaultBranch || 'main'}
        files={repoFiles}
        onSubmit={handleCreatePullRequest}
      />
      <CreateIssueModal
        open={showNewIssue}
        onClose={() => setShowNewIssue(false)}
        onSubmit={handleCreateIssue}
      />
      <CreateReleaseModal
        open={showNewRelease}
        onClose={() => setShowNewRelease(false)}
        onSubmit={handleCreateRelease}
      />
      <CreateSnippetModal
        open={showNewSnippet}
        onClose={() => setShowNewSnippet(false)}
        onSubmit={handleCreateSnippet}
      />
      <CreateResourceModal
        open={showNewResource}
        onClose={() => setShowNewResource(false)}
        onSubmit={handleCreateResource}
      />
      <CodeShotModal
        payload={codeShotPayload}
        onClose={() => setCodeShotPayload(null)}
        onNotify={notify}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="toast-anim fixed left-1/2 top-16 z-50 rounded-full border border-[var(--border-strong)] bg-[var(--fg)] px-4 py-2 text-xs font-semibold text-[var(--bg)] shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
