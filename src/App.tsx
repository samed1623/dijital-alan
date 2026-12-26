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
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Code2,
  Compass,
  Copy,
  Download,
  DownloadCloud,
  ExternalLink,
  Eye,
  FolderArchive,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  GitCompareArrows,
  GitFork,
  GitMerge,
  GitPullRequest,
  Globe,
  Heart,
  Kanban,
  Layers,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Maximize2,
  Menu,
  MessageSquare,
  MessagesSquare,
  Milestone,
  Minimize2,
  Moon,
  Package,
  Palette,
  Pin,
  PlayCircle,
  Plus,
  Quote,
  Rocket,
  Scale,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Tag,
  Terminal,
  Trash2,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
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
  RepoInsightsView,
  type CommunityFileType
} from './components/RepoInsightsView';
import { RepoSettingsView } from './components/RepoSettingsView';
import { RepoActionsView } from './components/RepoActionsView';
import { RepoProjectsView } from './components/RepoProjectsView';
import { RepoWikiView } from './components/RepoWikiView';
import { RepoSecurityView } from './components/RepoSecurityView';
import { RepoDiscussionsView } from './components/RepoDiscussionsView';
import { GitHubDevIde } from './components/GitHubDevIde';
import { ExploreView } from './components/ExploreView';
import { GitHubPagesModal } from './components/GitHubPagesModal';
import { RepoCompareView } from './components/RepoCompareView';
import { MarkdownCommentComposer } from './components/MarkdownCommentComposer';
import { PackagesView } from './components/PackagesView';
import { SponsorsModal } from './components/SponsorsModal';
import { PrReviewPanel, type MergeStrategy } from './components/PrReviewPanel';
import {
  IssueLabelsView,
  IssueMilestonesView
} from './components/IssueLabelsMilestones';
import {
  CiteAndBadgesModal,
  DeveloperCardModal,
  OrganizationsSection
} from './components/GitHubCommunityExtras';
import {
  EmojiReactionBar,
  NotificationsBell,
  ProfileAchievements,
  ProfileStatusBadge,
  ShortcutsHelpModal,
  StarListsPanel,
  type NotificationItem
} from './components/GitHubExtras';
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

type MainSection = 'repos' | 'explore' | 'packages' | 'snippets' | 'tools';
type HomeFilter = 'all' | 'mine' | 'starred';
type RepoTab =
  | 'code'
  | 'issues'
  | 'prs'
  | 'discussions'
  | 'actions'
  | 'projects'
  | 'wiki'
  | 'security'
  | 'commits'
  | 'compare'
  | 'releases'
  | 'insights'
  | 'settings'
  | 'readme';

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
  const [profileTab, setProfileTab] = useState<'overview' | 'repositories' | 'stars'>('overview');
  const [showCreateMenu, setShowCreateMenu] = useState(false);
  const [showSideDrawer, setShowSideDrawer] = useState(false);
  const [drawerFilter, setDrawerFilter] = useState('');
  const [watchedRepoIds, setWatchedRepoIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('samedhub-watched-repos');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [selectedLineRange, setSelectedLineRange] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [issueDraft, setIssueDraft] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const deepLinkAppliedRef = useRef(false);
  const pendingDeepFileRef = useRef<{
    filePath: string;
    lineRange: { start: number; end: number } | null;
  } | null>(null);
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
  const createMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRepoDir('');
    setShowUploadView(false);
  }, [selectedRepoId]);

  useEffect(() => {
    if (!showCreateMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (createMenuRef.current && !createMenuRef.current.contains(e.target as Node)) {
        setShowCreateMenu(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [showCreateMenu]);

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

  // Global Cmd/Ctrl+K, GitHub '/', '?', '.', and 'g + key' navigation shortcuts
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showDevIde, setShowDevIde] = useState(false);
  const [showPagesModal, setShowPagesModal] = useState(false);
  const [showCiteModal, setShowCiteModal] = useState(false);
  const [showSponsorsModal, setShowSponsorsModal] = useState(false);
  const [templating, setTemplating] = useState(false);
  const [inspectDevHandle, setInspectDevHandle] = useState<string | null>(null);
  const [issueSubView, setIssueSubView] = useState<'list' | 'labels' | 'milestones'>('list');
  const [issueLabelFilter, setIssueLabelFilter] = useState<IssueLabel | null>(null);
  const [followingHandles, setFollowingHandles] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('samedhub-following');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const gChordTimerRef = useRef<number | null>(null);
  const gChordArmedRef = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setShowShortcuts(false);
        setShowSideDrawer(false);
        return;
      }

      const isTyping =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable);

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        setShowPalette(true);
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
        return;
      }

      if (e.key === '.' && selectedRepoId && section === 'repos') {
        e.preventDefault();
        setShowDevIde(true);
        return;
      }

      const k = e.key.toLowerCase();
      if (gChordArmedRef.current) {
        gChordArmedRef.current = false;
        if (gChordTimerRef.current) window.clearTimeout(gChordTimerRef.current);
        if (selectedRepoId && section === 'repos') {
          const map: Record<string, RepoTab> = {
            c: 'code',
            i: 'issues',
            p: 'prs',
            d: 'discussions',
            a: 'actions',
            b: 'projects',
            w: 'wiki',
            e: 'security',
            s: 'settings'
          };
          if (map[k]) {
            e.preventDefault();
            setRepoTab(map[k]);
            setSelectedFileId(null);
            setShowUploadView(false);
          }
        }
        return;
      }

      if (k === 'g') {
        gChordArmedRef.current = true;
        if (gChordTimerRef.current) window.clearTimeout(gChordTimerRef.current);
        gChordTimerRef.current = window.setTimeout(() => {
          gChordArmedRef.current = false;
        }, 900);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedRepoId, section]);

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

  // Import public GitHub repo (all folders, files, binary assets & README)
  const handleImportGitHubRepo = async (
    payload: ImportedGitHubRepoPayload,
    onProgress?: (status: string) => void
  ) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;

    const now = new Date().toISOString();
    const ownerName = getDisplayHandle(activeUser);

    try {
      onProgress?.(`Repo oluşturuluyor: ${payload.name}...`);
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

      const fileCommitMsg = `GitHub’dan içe aktarıldı (${payload.forkedFrom})`.slice(0, 140);
      let totalAddedLines = 0;
      for (let i = 0; i < payload.files.length; i++) {
        const f = payload.files[i];
        onProgress?.(`Kaydediliyor (${i + 1}/${payload.files.length}): ${f.path}`);
        totalAddedLines += f.isBinary
          ? 1
          : Math.min(2000, f.content.split('\n').length);
        await addDoc(collection(db, 'files'), {
          repoId: repoRef.id,
          ownerId: activeUser.uid,
          repoIsPublic: true,
          path: f.path,
          content: f.content,
          language: f.language.slice(0, 32),
          commitMessage: fileCommitMsg,
          updatedAt: now
        });
      }

      const summaryPatch = payload.files
        .map((f) =>
          f.isBinary
            ? `+ ${f.path} (ikili/görsel)`
            : `+ ${f.path} (${f.content.split('\n').length} satır)`
        )
        .join('\n')
        .slice(0, 7600);

      await addDoc(collection(db, 'commits'), {
        repoId: repoRef.id,
        ownerId: activeUser.uid,
        authorName: ownerName,
        repoIsPublic: true,
        sha: generateShortSha(),
        message: `GitHub’dan içe aktarıldı: ${payload.forkedFrom} (${payload.files.length} dosya)`.slice(0, 155),
        filePath: payload.files[0]?.path || 'README.md',
        additions: Math.min(100000, Math.max(1, totalAddedLines)),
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

  const handleMergePullRequest = async (
    pr: PullRequestItem,
    strategy: MergeStrategy = 'merge'
  ) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) {
      notify('Sadece repo sahibi Merge yapabilir');
      return;
    }
    if (pr.status !== 'open' || mergingPrId) return;

    setMergingPrId(pr.id);
    const now = new Date().toISOString();
    const prefix =
      strategy === 'squash'
        ? 'Squash merge PR'
        : strategy === 'rebase'
          ? 'Rebase merge PR'
          : 'Merge PR';
    const mergeMsg = `${prefix} (${pr.sourceBranch}): ${pr.title}`.slice(0, 140);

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

  const handleUpdateRepoSettings = async (patch: {
    name: string;
    description: string;
    language: string;
    tags: string[];
    defaultBranch: string;
  }) => {
    if (!selectedRepo) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser || activeUser.uid !== selectedRepo.ownerId) return;
    try {
      await updateDoc(doc(db, 'repos', selectedRepo.id), {
        name: patch.name,
        description: patch.description,
        language: patch.language,
        tags: patch.tags,
        defaultBranch: patch.defaultBranch,
        updatedAt: new Date().toISOString()
      });
      playCommitSuccess();
      notify('Repo ayarları kaydedildi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `repos/${selectedRepo.id}`);
      setErrorBanner('Repo ayarları güncellenemedi.');
      throw err;
    }
  };

  const handleToggleWatchRepo = (repo: Repo) => {
    playTap(580);
    setWatchedRepoIds((prev) => {
      const exists = prev.includes(repo.id);
      const next = exists ? prev.filter((id) => id !== repo.id) : [...prev, repo.id];
      try {
        localStorage.setItem('samedhub-watched-repos', JSON.stringify(next));
      } catch {
        // ignore
      }
      notify(exists ? `${repo.name} takibi bırakıldı` : `${repo.name} takibe alındı`);
      return next;
    });
  };

  const handleTogglePinRepo = async (repo: Repo) => {
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    const existing = profiles.find((p) => p.uid === activeUser.uid);
    const currentPinned = existing?.pinnedRepoIds || [];
    const alreadyPinned = currentPinned.includes(repo.id);
    if (!alreadyPinned && currentPinned.length >= 4) {
      notify('En fazla 4 repo profile sabitlenebilir');
      return;
    }
    const nextPinned = alreadyPinned
      ? currentPinned.filter((id) => id !== repo.id)
      : [...currentPinned, repo.id];

    const fallbackHandle = getDisplayHandle(activeUser)
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .slice(0, 32) || 'samed1623';

    try {
      await setDoc(doc(db, 'profiles', activeUser.uid), {
        uid: activeUser.uid,
        isPublic: true,
        displayName: existing?.displayName || getDisplayHandle(activeUser),
        handle: existing?.handle || fallbackHandle,
        bio: existing?.bio || '',
        location: existing?.location || '',
        websiteUrl: existing?.websiteUrl || '',
        githubHandle: existing?.githubHandle || '',
        pinnedRepoIds: nextPinned,
        updatedAt: new Date().toISOString()
      });
      playTap(640);
      notify(alreadyPinned ? 'Repo sabitlemesi kaldırıldı' : 'Repo profile sabitlendi!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `profiles/${activeUser.uid}`);
      setErrorBanner('Sabitleme güncellenemedi.');
    }
  };

  const handleQuickCreateTemplateFile = async (type: 'license' | 'gitignore') => {
    if (!selectedRepo) return;
    const year = new Date().getFullYear();
    const author = selectedRepo.ownerName || 'Samed';
    if (type === 'license') {
      await handleCreateFile({
        path: 'LICENSE',
        language: 'Metin',
        commitMessage: 'Create LICENSE (MIT)',
        content: `MIT License\n\nCopyright (c) ${year} ${author}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the "Software"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.`
      });
    } else {
      await handleCreateFile({
        path: '.gitignore',
        language: 'Config',
        commitMessage: 'Create .gitignore',
        content: `# Dependencies\nnode_modules/\n.pnp\n\n# Build outputs\ndist/\nbuild/\n.next/\nout/\n\n# Environment & secrets\n.env\n.env.local\n.env.*.local\n\n# OS & IDE\n.DS_Store\nThumbs.db\n.vscode/\n.idea/\n*.log\n`
      });
    }
  };

  const handleToggleFollow = (handle: string) => {
    const clean = handle.trim();
    if (!clean) return;
    setFollowingHandles((prev) => {
      const exists = prev.some((x) => x.toLowerCase() === clean.toLowerCase());
      const next = exists
        ? prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())
        : [...prev, clean];
      try {
        localStorage.setItem('samedhub-following', JSON.stringify(next));
      } catch {
        // ignore
      }
      notify(exists ? `${clean} takibi bırakıldı` : `${clean} takip ediliyor`);
      return next;
    });
  };

  const handleUseRepoAsTemplate = async (sourceRepo: Repo) => {
    if (templating) return;
    const activeUser = await ensureSignedIn();
    if (!activeUser) return;
    setTemplating(true);
    const now = new Date().toISOString();
    const suffix = Math.floor(100 + Math.random() * 900);
    const newName = `${sourceRepo.name.slice(0, 46)}-app-${suffix}`;
    try {
      const repoRef = await addDoc(collection(db, 'repos'), {
        name: newName,
        description: sourceRepo.description || `${sourceRepo.name} şablonundan oluşturuldu.`,
        language: sourceRepo.language,
        tags: (sourceRepo.tags || []).slice(0, 6),
        visibility: 'public',
        isPublic: true,
        defaultBranch: sourceRepo.defaultBranch || 'main',
        readme: sourceRepo.readme,
        ownerId: activeUser.uid,
        ownerName: getDisplayHandle(activeUser),
        ownerPhoto: activeUser.photoURL || '',
        createdAt: now,
        updatedAt: now
      });

      const sourceFiles = repoFiles.filter((f) => f.repoId === sourceRepo.id);
      for (const f of sourceFiles) {
        await addDoc(collection(db, 'files'), {
          repoId: repoRef.id,
          ownerId: activeUser.uid,
          repoIsPublic: true,
          path: f.path,
          content: f.content,
          language: f.language,
          commitMessage: `Initial commit from template ${sourceRepo.name}`.slice(0, 140),
          updatedAt: now
        });
      }

      await addDoc(collection(db, 'commits'), {
        repoId: repoRef.id,
        ownerId: activeUser.uid,
        authorName: getDisplayHandle(activeUser),
        repoIsPublic: true,
        sha: generateShortSha(),
        message: `Initial commit from template ${sourceRepo.name} (${sourceFiles.length} dosya)`.slice(0, 155),
        filePath: sourceFiles[0]?.path || 'README.md',
        additions: Math.max(1, sourceFiles.length),
        deletions: 0,
        createdAt: now
      });

      playCommitSuccess();
      setSelectedRepoId(repoRef.id);
      setRepoTab('code');
      notify(`Şablondan yeni repo oluşturuldu: ${newName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'repos');
      setErrorBanner('Şablondan repo oluşturulamadı.');
    } finally {
      setTemplating(false);
    }
  };

  const handleForkSnippet = async (snip: Snippet) => {
    await handleCreateSnippet({
      title: `${snip.title.slice(0, 78)} (fork)`,
      description: snip.description || `${snip.authorName} Gist kopyası`,
      code: snip.code,
      language: snip.language,
      category: snip.category,
      isPublic: true
    });
  };

  const handleCreateCommunityFile = async (type: CommunityFileType) => {
    if (!selectedRepo) return;
    if (type === 'license') {
      await handleQuickCreateTemplateFile('license');
      return;
    }
    const templates: Record<
      Exclude<CommunityFileType, 'license'>,
      { path: string; commitMessage: string; content: string }
    > = {
      code_of_conduct: {
        path: 'CODE_OF_CONDUCT.md',
        commitMessage: 'Create CODE_OF_CONDUCT.md',
        content: `# Contributor Covenant Code of Conduct\n\n## Taahhüdümüz\n\n${selectedRepo.name} topluluğunda herkes için saygılı, kapsayıcı ve yapıcı bir açık kaynak ortamı sağlamayı taahhüt ediyoruz.\n\n## Standartlarımız\n\n- Yapıcı geri bildirim vermek ve nezaketle kabul etmek\n- Topluluk için en iyisine odaklanmak\n- Diğer katkıcılara empati göstermek\n`
      },
      contributing: {
        path: 'CONTRIBUTING.md',
        commitMessage: 'Create CONTRIBUTING.md',
        content: `# ${selectedRepo.name} Katkı Rehberi\n\nAçık kaynak katkın için teşekkürler!\n\n## Nasıl Katkı Sağlarsın?\n\n1. Repoyu **Fork** et veya bir Issue aç.\n2. Değişikliklerini temiz bir dal (branch) üzerinde yap.\n3. Kısa ve açıklayıcı bir **Pull Request** gönder.\n`
      },
      security: {
        path: 'SECURITY.md',
        commitMessage: 'Create SECURITY.md',
        content: `# Security Policy\n\n## Güvenlik Açığı Bildirimi\n\n${selectedRepo.name} projesinde bir güvenlik açığı fark edersen lütfen repo sahibine sorumlu şekilde bildir.\n`
      },
      issue_template: {
        path: '.github/ISSUE_TEMPLATE.md',
        commitMessage: 'Create .github/ISSUE_TEMPLATE.md',
        content: `### Sorun / Öneri Özeti\n\nKısa ve net bir açıklama yazın.\n\n### Tekrarlama Adımları\n1. \n2. \n\n### Beklenen Sonuç\n`
      },
      pr_template: {
        path: '.github/PULL_REQUEST_TEMPLATE.md',
        commitMessage: 'Create .github/PULL_REQUEST_TEMPLATE.md',
        content: `## Değişiklik Özeti\n\n- \n\n## Kontrol Listesi\n- [ ] Değişiklikler test edildi\n- [ ] Gerekli dokümantasyon güncellendi\n`
      }
    };
    const tpl = templates[type];
    await handleCreateFile({
      path: tpl.path,
      language: 'Markdown',
      commitMessage: tpl.commitMessage,
      content: tpl.content
    });
  };

  // Restore ?repo=<id|name>&file=<path>#L10-L20 permalink deep links
  useEffect(() => {
    if (deepLinkAppliedRef.current || !reposLoaded || allRepos.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const repoParam = params.get('repo');
    if (!repoParam) {
      deepLinkAppliedRef.current = true;
      return;
    }
    const target = allRepos.find(
      (r) => r.id === repoParam || r.name.toLowerCase() === repoParam.toLowerCase()
    );
    if (!target) {
      deepLinkAppliedRef.current = true;
      return;
    }

    deepLinkAppliedRef.current = true;
    setSection('repos');
    setSelectedRepoId(target.id);
    setRepoTab('code');

    const fileParam = params.get('file');
    if (fileParam) {
      const hashMatch = window.location.hash.match(/^#L(\d+)(?:-L(\d+))?$/);
      const parsedRange = hashMatch
        ? {
            start: Number.parseInt(hashMatch[1], 10),
            end: Number.parseInt(hashMatch[2] || hashMatch[1], 10)
          }
        : null;
      pendingDeepFileRef.current = {
        filePath: fileParam,
        lineRange: parsedRange
      };
    }
  }, [reposLoaded, allRepos]);

  useEffect(() => {
    const pending = pendingDeepFileRef.current;
    if (!pending || repoFiles.length === 0) return;
    const match = repoFiles.find((f) => f.path === pending.filePath);
    if (match) {
      setSelectedFileId(match.id);
      setSelectedLineRange(pending.lineRange);
      pendingDeepFileRef.current = null;
    }
  }, [repoFiles]);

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

  const displayProfileHandle =
    activeProfile?.handle || (user ? getDisplayHandle(user) : 'samed1623');
  const displayProfileName =
    activeProfile?.displayName || user?.displayName || 'SamedHub';

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] pb-12">
      {/* Authentic GitHub Global Header (#010409) + Underline Sub-Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--header-bg)]">
        {/* Global Top Row */}
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5 lg:px-6 h-14">
          {/* Left: GitHub Hamburger Drawer Trigger + Mark + Context Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                playTap(520);
                setShowSideDrawer(true);
              }}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)]"
              aria-label="Navigasyon menüsünü aç"
              title="Menü"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                playTap(520);
                setSection('repos');
                setSelectedRepoId(null);
                setSelectedFileId(null);
                setShowUploadView(false);
                setProfileTab('overview');
              }}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--fg)] hover:opacity-80 transition-opacity"
              aria-label="SamedHub Ana Sayfa"
              title="SamedHub Ana Sayfa"
            >
              <svg viewBox="0 0 24 24" className="h-7 w-7 fill-current" aria-hidden="true">
                <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.23.72-.5 0-.25-.01-1.08-.01-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.46 1.14 3.06.87.1-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.27-.47-1.34.1-2.79 0 0 .88-.28 2.89 1.08a10.04 10.04 0 0 1 5.26 0c2-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.79.67.73 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96 0 1.41-.01 2.55-.01 2.9 0 .28.19.61.73.5A10.5 10.5 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
              </svg>
            </button>

            <div className="flex items-center gap-1.5 text-sm min-w-0">
              {selectedRepo ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      playTap(480);
                      setSelectedRepoId(null);
                      setSelectedFileId(null);
                      setShowUploadView(false);
                    }}
                    className="font-normal text-[var(--fg)] hover:underline truncate max-w-[110px] sm:max-w-none"
                  >
                    {selectedRepo.ownerName}
                  </button>
                  <span className="text-[var(--muted)]">/</span>
                  <button
                    type="button"
                    onClick={() => {
                      playTap(480);
                      setRepoTab('code');
                      setSelectedFileId(null);
                      setShowUploadView(false);
                      setRepoDir('');
                    }}
                    className="font-semibold text-[var(--fg)] hover:underline truncate"
                  >
                    {selectedRepo.name}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    playTap(480);
                    setSection('repos');
                    setProfileTab('overview');
                  }}
                  className="font-semibold text-[var(--fg)] hover:underline truncate"
                >
                  {displayProfileHandle}
                </button>
              )}
            </div>
          </div>

          {/* Right: Type / to search + "+" Create Menu + Quick Controls + Avatar */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTap(580);
                setShowPalette(true);
              }}
              className="inline-flex h-8 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--muted)] hover:border-[var(--border-strong)] transition-colors sm:w-56 md:w-64 justify-between"
              aria-label="Hızlı arama"
              title="Hızlı Arama (⌘K)"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">Type / to search</span>
              </span>
              <kbd className="hidden sm:inline-flex h-4 items-center rounded border border-[var(--border)] px-1 mono text-[10px] text-[var(--muted)]">
                /
              </kbd>
            </button>

            {/* GitHub "+" Create New Dropdown */}
            <div className="relative" ref={createMenuRef}>
              <button
                type="button"
                onClick={() => {
                  playTap(540);
                  setShowCreateMenu((v) => !v);
                }}
                className="inline-flex h-8 items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--muted)] hover:text-[var(--fg)] hover:border-[var(--border-strong)]"
                aria-label="Yeni oluştur"
                title="Yeni repo, içe aktar veya gist"
              >
                <Plus className="h-3.5 w-3.5" />
                <ChevronDown className="h-3 w-3" />
              </button>

              {showCreateMenu && (
                <div className="absolute right-0 top-10 z-40 w-48 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-1 shadow-xl animate-spring">
                  <button
                    type="button"
                    onClick={async () => {
                      playTap(560);
                      setShowCreateMenu(false);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewRepo(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-[var(--fg)] hover:bg-[var(--surface-2)]"
                  >
                    <FolderGit2 className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>New repository</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      playTap(560);
                      setShowCreateMenu(false);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowGitHubImport(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-[var(--fg)] hover:bg-[var(--surface-2)]"
                  >
                    <DownloadCloud className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>Import repository</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      playTap(560);
                      setShowCreateMenu(false);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewSnippet(true);
                    }}
                    className="w-full flex items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-[var(--fg)] hover:bg-[var(--surface-2)]"
                  >
                    <Code2 className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>New gist (Snippet)</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleAppFullscreen}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
              aria-label={appFullscreen ? 'Tam ekrandan çık' : 'Tam ekran yap'}
              title={appFullscreen ? 'Tam ekrandan çık' : 'Tam ekran'}
            >
              {appFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-[var(--link)]" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleCycleAccent}
              className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
              aria-label="Vurgu rengi"
              title="Vurgu Rengi"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleInstallPwa}
              className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
              aria-label="Uygulamayı kur"
              title="Ana Ekrana Kur (PWA)"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                setSoundEnabled(next);
                if (next) playTap(620);
              }}
              className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
              aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}
            >
              {soundOn ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
            </button>

            <NotificationsBell
              items={(() => {
                const repoNameMap = new Map(allRepos.map((r) => [r.id, r.name]));
                const notifs: NotificationItem[] = [];
                for (const c of allCommits.slice(0, 10)) {
                  const rn = repoNameMap.get(c.repoId);
                  if (!rn) continue;
                  notifs.push({
                    id: `c-${c.id}`,
                    kind: 'commit',
                    title: `${c.authorName}: ${c.message}`,
                    repoId: c.repoId,
                    repoName: rn,
                    targetTab: 'commits',
                    createdAt: c.createdAt
                  });
                }
                for (const s of allStars.slice(0, 8)) {
                  const rn = repoNameMap.get(s.repoId);
                  if (!rn) continue;
                  notifs.push({
                    id: `s-${s.id}`,
                    kind: 'star',
                    title: `${rn} yıldızlandı ★`,
                    repoId: s.repoId,
                    repoName: rn,
                    targetTab: 'code',
                    createdAt: s.createdAt
                  });
                }
                for (const pr of repoPullRequests.slice(0, 6)) {
                  const rn = repoNameMap.get(pr.repoId);
                  if (!rn) continue;
                  notifs.push({
                    id: `pr-${pr.id}`,
                    kind: 'pr',
                    title: `PR (${pr.status}): ${pr.title}`,
                    repoId: pr.repoId,
                    repoName: rn,
                    targetTab: 'prs',
                    createdAt: pr.createdAt
                  });
                }
                for (const iss of repoIssues.slice(0, 6)) {
                  const rn = repoNameMap.get(iss.repoId);
                  if (!rn) continue;
                  notifs.push({
                    id: `iss-${iss.id}`,
                    kind: 'issue',
                    title: `Issue (${iss.status}): ${iss.title}`,
                    repoId: iss.repoId,
                    repoName: rn,
                    targetTab: 'issues',
                    createdAt: iss.createdAt
                  });
                }
                for (const rel of repoReleases.slice(0, 4)) {
                  const rn = repoNameMap.get(rel.repoId);
                  if (!rn) continue;
                  notifs.push({
                    id: `rel-${rel.id}`,
                    kind: 'release',
                    title: `Release ${rel.tagName}: ${rel.title}`,
                    repoId: rel.repoId,
                    repoName: rn,
                    targetTab: 'releases',
                    createdAt: rel.createdAt
                  });
                }
                return notifs.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
              })()}
              onSelect={(item) => {
                setSection('repos');
                setSelectedRepoId(item.repoId);
                setRepoTab(item.targetTab);
                setSelectedFileId(null);
              }}
            />

            <button
              type="button"
              onClick={() => {
                playTap(560);
                setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--fg)]"
              aria-label="Temayı değiştir"
              title="Koyu / Açık Tema"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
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
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] pl-1 pr-2 text-xs text-[var(--muted)] hover:text-[var(--fg)]"
                title="Çıkış yap"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--gh-green)] text-[11px] font-bold text-white">
                    {getDisplayHandle(user).charAt(0).toUpperCase()}
                  </span>
                )}
                <LogOut className="h-3 w-3" />
              </button>
            ) : (
              <button
                id="sign-in-btn"
                type="button"
                onClick={async () => {
                  playTap(580);
                  await ensureSignedIn();
                }}
                className="gh-btn-green h-8 px-3"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        {/* GitHub Signature Underline Sub-Navigation Strip */}
        <div className="mx-auto flex w-full max-w-[1440px] items-center gap-2 sm:gap-4 overflow-x-auto px-3 sm:px-5 lg:px-6">
          {selectedRepo && section === 'repos' ? (
            <>
              {(
                [
                  ['code', 'Code', Code2, null],
                  ['issues', 'Issues', CircleDot, repoIssues.filter((i) => i.status === 'open').length],
                  ['prs', 'Pull requests', GitPullRequest, repoPullRequests.filter((p) => p.status === 'open').length],
                  ['discussions', 'Discussions', MessagesSquare, null],
                  ['actions', 'Actions', PlayCircle, null],
                  ['projects', 'Projects', Kanban, null],
                  ['wiki', 'Wiki', BookOpen, repoFiles.filter((f) => /^wiki\/.+\.md$/i.test(f.path)).length || null],
                  ['security', 'Security', Shield, null],
                  ['commits', 'Commits', GitCommitHorizontal, selectedRepoCommits.length],
                  ['compare', 'Compare', GitCompareArrows, null],
                  ['releases', 'Releases', Tag, repoReleases.length],
                  ['insights', 'Insights', BarChart3, null],
                  ...(isSelectedRepoOwner
                    ? ([['settings', 'Settings', Settings, null]] as const)
                    : ([] as const)),
                  ['readme', 'README', BookOpen, null]
                ] as const
              ).map(([id, label, Icon, count]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setRepoTab(id);
                    if (id !== 'code') {
                      setSelectedFileId(null);
                      setSelectedLineRange(null);
                      setShowUploadView(false);
                    }
                  }}
                  className={`gh-tab ${repoTab === id ? 'gh-tab-active' : ''}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                  {count !== null && count > 0 && (
                    <span className="gh-counter">{count}</span>
                  )}
                </button>
              ))}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('repos');
                  setSelectedRepoId(null);
                  setProfileTab('overview');
                }}
                className={`gh-tab ${
                  section === 'repos' && profileTab === 'overview' ? 'gh-tab-active' : ''
                }`}
              >
                <BookOpen className="h-4 w-4 shrink-0" />
                <span>Overview</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('repos');
                  setSelectedRepoId(null);
                  setProfileTab('repositories');
                  setHomeFilter('all');
                }}
                className={`gh-tab ${
                  section === 'repos' && profileTab === 'repositories' ? 'gh-tab-active' : ''
                }`}
              >
                <FolderGit2 className="h-4 w-4 shrink-0" />
                <span>Repositories</span>
                <span className="gh-counter">{allRepos.length}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('explore');
                  setSelectedRepoId(null);
                }}
                className={`gh-tab ${section === 'explore' ? 'gh-tab-active' : ''}`}
              >
                <Compass className="h-4 w-4 shrink-0" />
                <span>Explore</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('packages');
                  setSelectedRepoId(null);
                }}
                className={`gh-tab ${section === 'packages' ? 'gh-tab-active' : ''}`}
              >
                <Package className="h-4 w-4 shrink-0" />
                <span>Packages</span>
                <span className="gh-counter">{allRepos.length}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('snippets');
                  setSelectedRepoId(null);
                }}
                className={`gh-tab ${section === 'snippets' ? 'gh-tab-active' : ''}`}
              >
                <Code2 className="h-4 w-4 shrink-0" />
                <span>Gists</span>
                <span className="gh-counter">{allSnippets.length}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('tools');
                  setSelectedRepoId(null);
                }}
                className={`gh-tab ${section === 'tools' ? 'gh-tab-active' : ''}`}
              >
                <Wrench className="h-4 w-4 shrink-0" />
                <span>Kod Lab &amp; Araçlar</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setSection('repos');
                  setSelectedRepoId(null);
                  setProfileTab('stars');
                  setHomeFilter('starred');
                }}
                className={`gh-tab ${
                  section === 'repos' && profileTab === 'stars' ? 'gh-tab-active' : ''
                }`}
              >
                <Star className="h-4 w-4 shrink-0" />
                <span>Stars</span>
                <span className="gh-counter">{userStarredRepoIds.size}</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1280px] px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-5">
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

        {/* SECTION: EXPLORE & TRENDING */}
        {section === 'explore' && (
          <ExploreView
            repos={allRepos}
            commits={allCommits}
            snippets={allSnippets}
            starCountByRepo={starCountByRepo}
            userStarredRepoIds={userStarredRepoIds}
            onOpenRepo={(repoId) => {
              setSection('repos');
              setSelectedRepoId(repoId);
              setRepoTab('code');
              setSelectedFileId(null);
            }}
            onToggleStar={handleToggleStar}
            onOpenGists={() => {
              setSection('snippets');
              setSelectedRepoId(null);
            }}
            onOpenGitHubImport={async () => {
              const activeUser = await ensureSignedIn();
              if (activeUser) setShowGitHubImport(true);
            }}
          />
        )}

        {/* SECTION: PACKAGES REGISTRY */}
        {section === 'packages' && (
          <PackagesView
            repos={allRepos}
            starCountByRepo={starCountByRepo}
            onOpenRepo={(repoId, tab) => {
              setSection('repos');
              setSelectedRepoId(repoId);
              setRepoTab(tab || 'code');
              setSelectedFileId(null);
            }}
            onNotify={notify}
          />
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
            onFork={handleForkSnippet}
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

        {/* SECTION: GITHUB PROFILE & REPOSITORIES */}
        {section === 'repos' && !selectedRepo && (
          <div className="grid grid-cols-1 md:grid-cols-[296px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
            {/* Left Column: Authentic GitHub Profile Sidebar */}
            <aside className="space-y-4">
              <div className="flex md:flex-col items-center md:items-start gap-4">
                <div className="relative shrink-0">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayProfileName}
                      className="h-20 w-20 md:h-[260px] md:w-[260px] rounded-full border-2 border-[var(--border)] object-cover bg-[var(--surface)]"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex h-20 w-20 md:h-[260px] md:w-[260px] items-center justify-center rounded-full border-2 border-[var(--border)] bg-[var(--surface)] text-3xl md:text-7xl font-bold text-[var(--fg)]">
                      {displayProfileHandle.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <h1 className="m-0 text-xl md:text-2xl font-bold tracking-tight text-[var(--fg)] leading-tight truncate">
                    {displayProfileName}
                  </h1>
                  <p className="m-0 text-base md:text-lg font-light text-[var(--muted)] truncate">
                    {displayProfileHandle}
                  </p>
                </div>
              </div>

              <ProfileStatusBadge />

              <p className="m-0 text-sm leading-relaxed text-[var(--fg)]/90">
                {activeProfile?.bio ||
                  'Açık kaynak projeler, topluluk araçları, paylaşılan kod parçacıkları ve canlı Kod Lab.'}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    playTap(560);
                    const activeUser = await ensureSignedIn();
                    if (activeUser) setShowProfileModal(true);
                  }}
                  className="gh-btn flex-1 h-8 px-3"
                >
                  <UserRound className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <span>Edit profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap(600);
                    setShowSponsorsModal(true);
                  }}
                  className="gh-btn h-8 px-2.5 shrink-0"
                  title="Açık kaynak destek & FUNDING.yml"
                >
                  <Heart className="h-3.5 w-3.5 text-[#DB61A2]" />
                  <span>Sponsor</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  <strong className="text-[var(--fg)]">{followingHandles.length}</strong> following
                </span>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    setProfileTab('repositories');
                    setHomeFilter('all');
                  }}
                  className="inline-flex items-center gap-1 hover:text-[var(--link)]"
                >
                  <FolderGit2 className="h-3.5 w-3.5" />
                  <strong className="text-[var(--fg)]">{allRepos.length}</strong> repositories
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => {
                    setProfileTab('stars');
                    setHomeFilter('starred');
                  }}
                  className="inline-flex items-center gap-1 hover:text-[var(--link)]"
                >
                  <Star className="h-3.5 w-3.5" />
                  <strong className="text-[var(--fg)]">{userStarredRepoIds.size}</strong> stars
                </button>
              </div>

              {activeProfile && (
                <div className="space-y-1.5 text-xs text-[var(--fg)]/90 pt-1">
                  {activeProfile.location && (
                    <div className="flex items-center gap-2 text-[var(--muted)]">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="text-[var(--fg)]">{activeProfile.location}</span>
                    </div>
                  )}
                  {activeProfile.githubHandle && (
                    <a
                      href={`https://github.com/${activeProfile.githubHandle}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-[var(--fg)] no-underline hover:text-[var(--link)] hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                      <span className="truncate">github.com/{activeProfile.githubHandle}</span>
                    </a>
                  )}
                  {activeProfile.websiteUrl && (
                    <a
                      href={activeProfile.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-[var(--fg)] no-underline hover:text-[var(--link)] hover:underline"
                    >
                      <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                      <span className="truncate">
                        {activeProfile.websiteUrl.replace(/^https?:\/\//, '')}
                      </span>
                    </a>
                  )}
                </div>
              )}

              {(allRepos.length > 0 || allSnippets.length > 0) && (
                <div className="border-t border-[var(--border)] pt-3">
                  <LanguageBar
                    title="Diller"
                    languages={[
                      ...allRepos.map((r) => r.language),
                      ...allSnippets.map((s) => s.language)
                    ]}
                  />
                </div>
              )}

              <ProfileAchievements
                repoCount={allRepos.length}
                starCount={allStars.length}
                commitCount={allCommits.length}
                snippetCount={allSnippets.length}
                languageCount={new Set(allRepos.map((r) => r.language)).size}
              />

              <OrganizationsSection onNotify={notify} />
            </aside>

            {/* Right Column: Overview OR Repositories / Stars */}
            <div className="min-w-0 space-y-6">
              {profileTab === 'overview' ? (
                <>
                  {/* Special GitHub Profile README Card (handle/handle or profile repo) */}
                  {(() => {
                    const specialRepo = allRepos.find(
                      (r) =>
                        r.readme.trim().length > 0 &&
                        (r.name.toLowerCase() === displayProfileHandle.toLowerCase() ||
                          r.name.toLowerCase() === 'profile')
                    );
                    if (!specialRepo) return null;
                    return (
                      <section className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
                        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2 text-xs mono text-[var(--muted)]">
                          <span>
                            {specialRepo.ownerName} /{' '}
                            <strong className="text-[var(--fg)]">README.md</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRepoId(specialRepo.id);
                              setRepoTab('readme');
                            }}
                            className="text-[11px] font-sans font-semibold text-[var(--link)] hover:underline"
                          >
                            Düzenle
                          </button>
                        </div>
                        <div className="p-4 sm:p-5">
                          <MarkdownView content={specialRepo.readme} />
                        </div>
                      </section>
                    );
                  })()}

                  {/* Pinned / Popular Repositories (2-column GitHub Grid) */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="m-0 flex items-center gap-1.5 text-base font-normal text-[var(--fg)]">
                        {activeProfile &&
                        activeProfile.pinnedRepoIds.length > 0 &&
                        allRepos.some((r) =>
                          activeProfile.pinnedRepoIds.includes(r.id)
                        ) ? (
                          <>
                            <Pin className="h-4 w-4 text-[var(--muted)]" />
                            <span>Pinned</span>
                          </>
                        ) : (
                          <span>Popular repositories</span>
                        )}
                      </h2>

                      <div className="flex items-center gap-2">
                        <button
                          id="open-new-repo-btn"
                          type="button"
                          onClick={async () => {
                            playTap(600);
                            const activeUser = await ensureSignedIn();
                            if (activeUser) setShowNewRepo(true);
                          }}
                          className="gh-btn-green h-7 px-2.5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>New</span>
                        </button>
                        <button
                          id="open-github-import-btn"
                          type="button"
                          onClick={async () => {
                            playTap(600);
                            const activeUser = await ensureSignedIn();
                            if (activeUser) setShowGitHubImport(true);
                          }}
                          className="gh-btn h-7 px-2.5"
                        >
                          <DownloadCloud className="h-3.5 w-3.5 text-[var(--muted)]" />
                          <span>Import</span>
                        </button>
                        {(allRepos.length === 0 || allSnippets.length === 0) && (
                          <button
                            type="button"
                            disabled={seeding}
                            onClick={handleSeedLibrary}
                            className="gh-btn h-7 px-2.5 disabled:opacity-60"
                          >
                            <Sparkles className="h-3.5 w-3.5 text-[var(--star)]" />
                            <span>{seeding ? 'Kuruluyor...' : 'Örnek Kur'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {!reposLoaded ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {[0, 1, 2, 3].map((n) => (
                          <div
                            key={n}
                            className="skeleton h-28 rounded-md border border-[var(--border)]"
                          />
                        ))}
                      </div>
                    ) : allRepos.length === 0 ? (
                      <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
                        <FolderGit2 className="mx-auto h-8 w-8 text-[var(--muted)]" />
                        <p className="m-0 text-sm text-[var(--muted)]">
                          Henüz bir repository yok. İlk reponu oluştur veya GitHub’dan içe aktar.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {(activeProfile &&
                        activeProfile.pinnedRepoIds.length > 0 &&
                        allRepos.some((r) =>
                          activeProfile.pinnedRepoIds.includes(r.id)
                        )
                          ? allRepos.filter((r) =>
                              activeProfile.pinnedRepoIds.includes(r.id)
                            )
                          : allRepos.slice(0, 6)
                        ).map((repo) => {
                          const stars = starCountByRepo.get(repo.id) || 0;
                          return (
                            <div
                              key={repo.id}
                              role="button"
                              tabIndex={0}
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
                              className="cursor-pointer rounded-md border border-[var(--border)] bg-[var(--bg)] p-4 flex flex-col justify-between gap-3 hover:border-[var(--border-strong)] transition-colors"
                            >
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                                    <span className="text-sm font-semibold text-[var(--link)] hover:underline truncate">
                                      {repo.name}
                                    </span>
                                  </div>
                                  <span className="shrink-0 rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                                    {repo.isPublic ? 'Public' : 'Private'}
                                  </span>
                                </div>
                                <p className="m-0 text-xs text-[var(--muted)] line-clamp-2 leading-relaxed">
                                  {repo.description || 'Açıklama yok'}
                                </p>
                              </div>

                              <div className="flex items-center gap-4 text-xs text-[var(--muted)]">
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{
                                      backgroundColor:
                                        LANGUAGE_COLORS[repo.language] ||
                                        'var(--link)'
                                    }}
                                  />
                                  <span>{repo.language}</span>
                                </span>
                                {stars > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3" />
                                    <span>{stars}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* GitHub Contributions Heatmap */}
                  <ContributionGraph timestamps={contributionTimestamps} />

                  {/* GitHub Contribution Activity */}
                  <ActivityFeed
                    repos={allRepos}
                    commits={allCommits}
                    onOpenRepo={(repoId, tab) => {
                      setSelectedRepoId(repoId);
                      setRepoTab(tab || 'code');
                      setSelectedFileId(null);
                    }}
                  />
                </>
              ) : (
                /* GitHub Repositories / Stars Tab */
                <section aria-label="Repositories" className="space-y-4">
                  {/* GitHub Find a repository bar */}
                  <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-4">
                    <div className="relative flex-1 min-w-[200px]">
                      <input
                        id="repo-search"
                        type="search"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Find a repository..."
                        className="w-full h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
                      />
                    </div>

                    {profileTab === 'repositories' && (
                      <select
                        value={homeFilter}
                        onChange={(e) =>
                          setHomeFilter(e.target.value as 'all' | 'mine' | 'starred')
                        }
                        aria-label="Repo filtresi"
                        className="gh-btn h-8 px-2.5 outline-none"
                      >
                        <option value="all">Type: All</option>
                        <option value="mine">Type: Mine</option>
                        <option value="starred">Type: Starred</option>
                      </select>
                    )}

                    {availableLanguages.length > 1 && (
                      <select
                        value={langFilter}
                        onChange={(e) => setLangFilter(e.target.value)}
                        aria-label="Dil filtresi"
                        className="gh-btn h-8 px-2.5 outline-none"
                      >
                        {availableLanguages.map((lang) => (
                          <option key={lang} value={lang}>
                            Language: {lang === 'Tümü' ? 'All' : lang}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        playTap(600);
                        const activeUser = await ensureSignedIn();
                        if (activeUser) setShowNewRepo(true);
                      }}
                      className="gh-btn-green h-8 px-3"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>New</span>
                    </button>
                  </div>

                  {profileTab === 'stars' && (
                    <StarListsPanel
                      starredRepos={allRepos
                        .filter((r) => userStarredRepoIds.has(r.id))
                        .map((r) => ({
                          id: r.id,
                          name: r.name,
                          ownerName: r.ownerName
                        }))}
                      onOpenRepo={(id) => {
                        setSelectedRepoId(id);
                        setRepoTab('code');
                        setSelectedFileId(null);
                      }}
                    />
                  )}

                  {/* Authentic GitHub Hairline-Divided Repository List */}
                  {!reposLoaded ? (
                    <div className="space-y-3">
                      {[0, 1, 2].map((n) => (
                        <div
                          key={n}
                          className="skeleton h-24 rounded-md border border-[var(--border)]"
                        />
                      ))}
                    </div>
                  ) : filteredRepos.length === 0 ? (
                    <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
                      <FolderGit2 className="mx-auto h-8 w-8 text-[var(--muted)]" />
                      <h2 className="m-0 text-sm font-semibold text-[var(--fg)]">
                        {profileTab === 'stars'
                          ? 'Henüz yıldızladığın repo yok'
                          : 'Eşleşen repository bulunamadı'}
                      </h2>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const activeUser = await ensureSignedIn();
                            if (activeUser) setShowNewRepo(true);
                          }}
                          className="gh-btn-green h-8 px-3"
                        >
                          + New repository
                        </button>
                        {allRepos.length === 0 && (
                          <button
                            type="button"
                            disabled={seeding}
                            onClick={handleSeedLibrary}
                            className="gh-btn h-8 px-3"
                          >
                            {seeding ? 'Kuruluyor...' : 'Hazır Kütüphaneyi Kur'}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {filteredRepos.map((repo) => {
                        const stars = starCountByRepo.get(repo.id) || 0;
                        const starred = userStarredRepoIds.has(repo.id);
                        return (
                          <div
                            key={repo.id}
                            className="py-5 first:pt-1 flex items-start justify-between gap-4"
                          >
                            <div className="space-y-2 min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTap(520);
                                    setSelectedRepoId(repo.id);
                                    setRepoTab('code');
                                    setSelectedFileId(null);
                                    setEditingReadme(false);
                                  }}
                                  className="text-lg font-semibold text-[var(--link)] hover:underline text-left truncate"
                                >
                                  {repo.name}
                                </button>
                                <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                                  {repo.isPublic ? 'Public' : 'Private'}
                                </span>
                              </div>

                              {repo.description && (
                                <p className="m-0 text-xs sm:text-sm text-[var(--muted)] max-w-2xl leading-relaxed">
                                  {repo.description}
                                </p>
                              )}

                              {repo.tags && repo.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {repo.tags.slice(0, 6).map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded-full bg-[var(--link)]/12 px-2.5 py-0.5 text-[11px] font-medium text-[var(--link)]"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)] pt-1">
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    className="h-3 w-3 rounded-full"
                                    style={{
                                      backgroundColor:
                                        LANGUAGE_COLORS[repo.language] ||
                                        'var(--link)'
                                    }}
                                  />
                                  <span>{repo.language}</span>
                                </span>
                                {stars > 0 && (
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3.5 w-3.5" />
                                    <span>{stars}</span>
                                  </span>
                                )}
                                <span>Updated {formatRelativeTimeTr(repo.updatedAt)}</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleToggleStar(repo, e)}
                              className="gh-btn h-7 px-3 shrink-0"
                              style={{
                                color: starred ? 'var(--star)' : 'var(--fg)'
                              }}
                              aria-label="Repoyu yıldızla"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  poppedStarRepo === repo.id ? 'star-pop' : ''
                                }`}
                                fill={starred ? 'currentColor' : 'none'}
                              />
                              <span>{starred ? 'Starred' : 'Star'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        )}

        {/* SECTION: GITHUB REPO DETAIL VIEW */}
        {section === 'repos' && selectedRepo && (
          <div className="space-y-4">
            {/* Authentic GitHub Repo Title & Segmented Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <BookOpen className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                <button
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setInspectDevHandle(selectedRepo.ownerName);
                  }}
                  className="text-base sm:text-lg font-normal text-[var(--link)] hover:underline truncate"
                  title={`${selectedRepo.ownerName} geliştirici profilini gör`}
                >
                  {selectedRepo.ownerName}
                </button>
                <span className="text-[var(--muted)]">/</span>
                <h1 className="m-0 text-base sm:text-lg font-bold text-[var(--link)] truncate">
                  {selectedRepo.name}
                </h1>
                <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--muted)]">
                  {selectedRepo.isPublic ? 'Public' : 'Private'}
                </span>
                {selectedRepo.forkedFrom && (
                  <span className="text-xs text-[var(--muted)]">
                    forked from <span className="text-[var(--link)]">{selectedRepo.forkedFrom}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {selectedRepo.isPublic && (
                  <button
                    type="button"
                    disabled={templating}
                    onClick={() => handleUseRepoAsTemplate(selectedRepo)}
                    className="gh-btn-green h-7 px-2.5 text-[11px] disabled:opacity-60"
                    title="Bu repoyu şablon alarak sıfırdan yeni repo oluştur"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{templating ? '...' : 'Use template'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    playTap(600);
                    setShowSponsorsModal(true);
                  }}
                  className="gh-btn h-7 px-2.5 text-[11px]"
                  title="Sponsor & FUNDING.yml"
                >
                  <Heart className="h-3.5 w-3.5 text-[#DB61A2]" />
                  <span>Sponsor</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playTap(600);
                    setShowDevIde(true);
                  }}
                  className="gh-btn h-7 px-2.5 mono text-[11px]"
                  title="SamedHub.dev tam ekran Web IDE aç (kısayol: .)"
                >
                  <Terminal className="h-3.5 w-3.5 text-[#58A6FF]" />
                  <span>.dev IDE</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleWatchRepo(selectedRepo)}
                  className="gh-btn h-7 px-2.5"
                  title="Bu repodaki değişiklikleri takip et"
                >
                  <Eye className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <span>
                    {watchedRepoIds.includes(selectedRepo.id) ? 'Unwatch' : 'Watch'}
                  </span>
                  <span className="gh-counter ml-0.5">
                    {watchedRepoIds.includes(selectedRepo.id) ? 1 : 0}
                  </span>
                </button>

                {isSelectedRepoOwner && (
                  <button
                    type="button"
                    onClick={() => handleTogglePinRepo(selectedRepo)}
                    className="gh-btn h-7 px-2.5"
                    title="Profilde sabitle"
                  >
                    <Pin className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>
                      {(user &&
                        profiles
                          .find((p) => p.uid === user.uid)
                          ?.pinnedRepoIds.includes(selectedRepo.id))
                        ? 'Pinned'
                        : 'Pin'}
                    </span>
                  </button>
                )}

                {selectedRepo.isPublic && (
                  <button
                    type="button"
                    disabled={forking}
                    onClick={() => handleForkRepo(selectedRepo)}
                    className="gh-btn h-7 px-2.5 disabled:opacity-60"
                  >
                    <GitFork className="h-3.5 w-3.5 text-[var(--muted)]" />
                    <span>{forking ? '...' : 'Fork'}</span>
                    <span className="gh-counter ml-0.5">
                      {
                        allRepos.filter(
                          (r) =>
                            r.forkedFrom ===
                            `${selectedRepo.ownerName}/${selectedRepo.name}`
                        ).length
                      }
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => handleToggleStar(selectedRepo, e)}
                  className="gh-btn h-7 px-2.5"
                  style={{
                    color: userStarredRepoIds.has(selectedRepo.id)
                      ? 'var(--star)'
                      : 'var(--fg)'
                  }}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      poppedStarRepo === selectedRepo.id ? 'star-pop' : ''
                    }`}
                    fill={
                      userStarredRepoIds.has(selectedRepo.id)
                        ? 'currentColor'
                        : 'none'
                    }
                  />
                  <span>
                    {userStarredRepoIds.has(selectedRepo.id) ? 'Starred' : 'Star'}
                  </span>
                  <span className="gh-counter ml-0.5">
                    {starCountByRepo.get(selectedRepo.id) || 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playCommitSuccess();
                    downloadRepoAsZip(selectedRepo.name, selectedRepo.readme, repoFiles);
                    notify(`${selectedRepo.name}.zip indirildi!`);
                  }}
                  className="gh-btn h-7 px-2"
                  title="Tüm repoyu ZIP olarak indir"
                  aria-label="ZIP indir"
                >
                  <FolderArchive className="h-3.5 w-3.5 text-[var(--muted)]" />
                </button>

                <button
                  type="button"
                  onClick={() => handleExportRepo(selectedRepo)}
                  className="gh-btn h-7 px-2"
                  aria-label="JSON indir"
                  title="JSON olarak dışa aktar"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--muted)]" />
                </button>
              </div>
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
                    repoId={selectedRepo.id}
                    repoName={selectedRepo.name}
                    ownerName={selectedRepo.ownerName}
                    file={selectedFile}
                    commits={selectedRepoCommits}
                    initialLineRange={selectedLineRange}
                    canEdit={isSelectedRepoOwner}
                    onBack={() => {
                      setSelectedFileId(null);
                      setSelectedLineRange(null);
                    }}
                    onNavigateDir={(dir) => setRepoDir(dir)}
                    onSaveEdit={handleSaveFileEdit}
                    onDeleteFile={handleDeleteFile}
                    onReferenceInIssue={async (draft) => {
                      const activeUser = await ensureSignedIn();
                      if (!activeUser) return;
                      setIssueDraft(draft);
                      setShowNewIssue(true);
                    }}
                    onRunInLab={openInPlayground}
                    onCodeShot={setCodeShotPayload}
                    onNotify={notify}
                  />
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-5 items-start">
                    {/* Main Column: GitHub File Table + Inline README.md Card */}
                    <div className="space-y-4 min-w-0">
                      <FileTreeView
                        repoId={selectedRepo.id}
                        repoName={selectedRepo.name}
                        ownerName={selectedRepo.ownerName}
                        ownerPhoto={selectedRepo.ownerPhoto}
                        defaultBranch={selectedRepo.defaultBranch || 'main'}
                        branches={Array.from(
                          new Set(
                            repoPullRequests
                              .filter((p) => p.status === 'open')
                              .map((p) => p.sourceBranch)
                          )
                        )}
                        releases={repoReleases}
                        files={repoFiles}
                        commits={selectedRepoCommits}
                        canEdit={isSelectedRepoOwner}
                        currentDir={repoDir}
                        onChangeDir={setRepoDir}
                        onOpenFile={(id, lineNo) => {
                          setSelectedFileId(id);
                          setSelectedLineRange(
                            lineNo ? { start: lineNo, end: lineNo } : null
                          );
                        }}
                        onCreateFile={() => setShowNewFile(true)}
                        onOpenUpload={(dir) => {
                          setRepoDir(dir);
                          setShowUploadView(true);
                        }}
                        onQuickCreateTemplate={handleQuickCreateTemplateFile}
                        onOpenCommits={() => setRepoTab('commits')}
                        onOpenReleases={() => setRepoTab('releases')}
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

                        {(() => {
                          const licenseFile = repoFiles.find((f) =>
                            f.path.toLowerCase().startsWith('license')
                          );
                          if (!licenseFile) return null;
                          return (
                            <button
                              type="button"
                              onClick={() => setSelectedFileId(licenseFile.id)}
                              className="w-full flex items-center justify-between text-left hover:text-[var(--link)]"
                            >
                              <span className="inline-flex items-center gap-1.5">
                                <Scale className="h-3.5 w-3.5 text-[var(--muted)]" />
                                <span>Lisans</span>
                              </span>
                              <span className="font-semibold text-[var(--fg)]">
                                MIT License
                              </span>
                            </button>
                          );
                        })()}

                        {repoFiles.some(
                          (f) => f.path.toLowerCase() === 'security.md'
                        ) && (
                          <button
                            type="button"
                            onClick={() => setRepoTab('security')}
                            className="w-full flex items-center justify-between text-left hover:text-[var(--link)]"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Shield className="h-3.5 w-3.5 text-[#3FB950]" />
                              <span>Security policy</span>
                            </span>
                            <span className="text-[11px] text-[var(--link)]">
                              SECURITY.md
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Authentic GitHub Deployments / SamedHub Pages Section */}
                      <div className="border-t border-[var(--border)] pt-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold text-[var(--fg)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Rocket className="h-3.5 w-3.5 text-[#3FB950]" />
                            <span>Deployments (Pages)</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] text-[#3FB950]">
                            <span className="h-2 w-2 rounded-full bg-[#3FB950]" />
                            Active
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTap(600);
                            setShowPagesModal(true);
                          }}
                          className="gh-btn w-full h-7 justify-between px-2.5 text-[11px]"
                        >
                          <span className="truncate">github-pages · Visit site</span>
                          <ExternalLink className="h-3 w-3 text-[var(--muted)] shrink-0" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playTap(560);
                            setShowCiteModal(true);
                          }}
                          className="gh-btn w-full h-7 justify-between px-2.5 text-[11px]"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Quote className="h-3 w-3 text-[var(--muted)]" />
                            <span>Cite &amp; README Badges</span>
                          </span>
                        </button>
                      </div>

                      {/* Latest Release Quick Link */}
                      {repoReleases.length > 0 && (
                        <div className="border-t border-[var(--border)] pt-3 space-y-1.5">
                          <button
                            type="button"
                            onClick={() => setRepoTab('releases')}
                            className="text-xs font-semibold text-[var(--fg)] hover:text-[var(--link)] flex items-center gap-1.5"
                          >
                            <span>Releases</span>
                            <span className="gh-counter">{repoReleases.length}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRepoTab('releases')}
                            className="w-full flex items-center gap-2 text-left text-xs text-[var(--fg)] hover:text-[var(--link)]"
                          >
                            <Tag className="h-3.5 w-3.5 text-[#3FB950] shrink-0" />
                            <span className="mono font-semibold truncate">
                              {repoReleases[0].tagName}
                            </span>
                            <span className="rounded-full border border-[#3FB950]/50 px-1.5 py-0.2 text-[10px] text-[#3FB950]">
                              Latest
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Contributors Avatars Stack */}
                      {selectedRepoCommits.length > 0 && (() => {
                        const authors = Array.from(
                          new Set(selectedRepoCommits.map((c) => c.authorName))
                        );
                        return (
                          <div className="border-t border-[var(--border)] pt-3 space-y-2">
                            <button
                              type="button"
                              onClick={() => setRepoTab('insights')}
                              className="text-xs font-semibold text-[var(--fg)] hover:text-[var(--link)] flex items-center gap-1.5"
                            >
                              <span>Contributors</span>
                              <span className="gh-counter">{authors.length}</span>
                            </button>
                            <div className="flex flex-wrap gap-1.5">
                              {authors.slice(0, 8).map((name) => (
                                <span
                                  key={name}
                                  title={name}
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[11px] font-bold text-[var(--fg)]"
                                >
                                  {name.charAt(0).toUpperCase()}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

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
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                    <span className="mono rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1">
                      is:pr is:{prFilter}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      playTap(580);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewPr(true);
                    }}
                    className="gh-btn-green h-8 px-3"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New pull request</span>
                  </button>
                </div>

                <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          playTap(500);
                          setPrFilter('open');
                        }}
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: prFilter === 'open' ? 'var(--fg)' : 'var(--muted)' }}
                      >
                        <GitPullRequest className="h-3.5 w-3.5 text-[#3FB950]" />
                        <span>
                          {repoPullRequests.filter((p) => p.status === 'open').length} Open
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap(500);
                          setPrFilter('merged');
                        }}
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: prFilter === 'merged' ? 'var(--fg)' : 'var(--muted)' }}
                      >
                        <GitMerge className="h-3.5 w-3.5 text-[#A371F7]" />
                        <span>
                          {repoPullRequests.filter((p) => p.status === 'merged').length} Merged
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap(500);
                          setPrFilter('closed');
                        }}
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: prFilter === 'closed' ? 'var(--fg)' : 'var(--muted)' }}
                      >
                        <XCircle className="h-3.5 w-3.5 text-[var(--danger)]" />
                        <span>
                          {repoPullRequests.filter((p) => p.status === 'closed').length} Closed
                        </span>
                      </button>
                    </div>
                  </div>

                  {repoPullRequests.filter((p) => p.status === prFilter).length === 0 ? (
                    <div className="p-10 text-center text-xs text-[var(--muted)] space-y-2.5">
                      <GitPullRequest className="mx-auto h-7 w-7 opacity-60" />
                      <p className="m-0 text-sm font-semibold text-[var(--fg)]">
                        {prFilter === 'open'
                          ? 'Şu an açık Pull Request yok'
                          : prFilter === 'merged'
                            ? 'Henüz birleştirilmiş Pull Request yok'
                            : 'Kapatılmış Pull Request yok'}
                      </p>
                      {prFilter === 'open' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const activeUser = await ensureSignedIn();
                            if (activeUser) setShowNewPr(true);
                          }}
                          className="gh-btn-green h-8 px-3.5"
                        >
                          New pull request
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
                            <div key={pr.id} className="px-4 py-3 hover:bg-[var(--surface-2)]/40 space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTap(520);
                                    setExpandedPrId((prev) =>
                                      prev === pr.id ? null : pr.id
                                    );
                                  }}
                                  className="flex-1 min-w-0 text-left space-y-1"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    {pr.status === 'merged' ? (
                                      <GitMerge className="h-4 w-4 text-[#A371F7] shrink-0" />
                                    ) : pr.status === 'closed' ? (
                                      <XCircle className="h-4 w-4 text-[var(--danger)] shrink-0" />
                                    ) : (
                                      <GitPullRequest className="h-4 w-4 text-[#3FB950] shrink-0" />
                                    )}
                                    <span className="text-sm font-semibold text-[var(--fg)] hover:text-[var(--link)]">
                                      {pr.title}
                                    </span>
                                    <span className="mono rounded-md bg-[var(--surface-2)] border border-[var(--border)] px-1.5 py-0.5 text-[10px] text-[var(--link)]">
                                      {pr.sourceBranch} → {pr.targetBranch}
                                    </span>
                                  </div>

                                  {pr.description && (
                                    <p className="text-xs text-[var(--muted)] m-0 pl-6">
                                      {pr.description}
                                    </p>
                                  )}

                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)] pl-6">
                                    <span>
                                      opened {formatRelativeTimeTr(pr.createdAt)} by{' '}
                                      <strong className="text-[var(--fg)]/80">{pr.authorName}</strong>
                                    </span>
                                    <span>·</span>
                                    <span className="mono">{pr.filePath}</span>
                                    <span className="mono text-[#3FB950]">+{pr.additions}</span>
                                    <span className="mono text-[var(--danger)]">-{pr.deletions}</span>
                                    <span>·</span>
                                    <span className="text-[var(--link)] hover:underline">
                                      {isExpanded ? 'Hide diff' : 'Files changed'}
                                    </span>
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {pr.status === 'open' && isSelectedRepoOwner && (
                                    <button
                                      type="button"
                                      disabled={mergingPrId === pr.id}
                                      onClick={() => handleMergePullRequest(pr)}
                                      className="gh-btn-green h-7 px-2.5 disabled:opacity-60"
                                    >
                                      <GitMerge className="h-3.5 w-3.5" />
                                      <span>
                                        {mergingPrId === pr.id ? 'Merging...' : 'Merge pull request'}
                                      </span>
                                    </button>
                                  )}
                                  {pr.status !== 'merged' && canManage && (
                                    <button
                                      type="button"
                                      onClick={() => handleClosePullRequest(pr)}
                                      className="gh-btn h-7 px-2.5"
                                    >
                                      {pr.status === 'open' ? 'Close' : 'Reopen'}
                                    </button>
                                  )}
                                  {canManage && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePullRequest(pr)}
                                      className="gh-btn h-7 w-7 text-[var(--danger)]"
                                      aria-label="PR sil"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="pl-6">
                                <EmojiReactionBar targetKey={`pr-${pr.id}`} />
                              </div>

                              <PrReviewPanel
                                pr={pr}
                                currentAuthor={
                                  user ? getDisplayHandle(user) : displayProfileHandle
                                }
                                canMerge={isSelectedRepoOwner}
                                merging={mergingPrId === pr.id}
                                onMerge={(strategy) =>
                                  handleMergePullRequest(pr, strategy)
                                }
                                onNotify={notify}
                              />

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
              </div>
            )}

            {repoTab === 'commits' && (() => {
              const grouped = new Map<string, CommitEntry[]>();
              for (const c of selectedRepoCommits) {
                const d = new Date(c.createdAt);
                const dayLabel = Number.isNaN(d.getTime())
                  ? 'Tarih bilinmiyor'
                  : d.toLocaleDateString('tr-TR', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    });
                const list = grouped.get(dayLabel) || [];
                list.push(c);
                grouped.set(dayLabel, list);
              }
              const groups = Array.from(grouped.entries());

              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 mono text-xs font-semibold text-[var(--fg)]">
                      <GitBranch className="h-3.5 w-3.5 text-[var(--muted)]" />
                      <span>{selectedRepo.defaultBranch || 'main'}</span>
                    </span>
                    <span className="text-xs text-[var(--muted)]">
                      {selectedRepoCommits.length} commits · Diff için satıra tıkla
                    </span>
                  </div>

                  {groups.length === 0 ? (
                    <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-8 text-center text-xs text-[var(--muted)]">
                      Henüz commit kaydı yok.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {groups.map(([dayLabel, dayCommits]) => (
                        <div key={dayLabel} className="space-y-2">
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                            <GitCommitHorizontal className="h-4 w-4 shrink-0" />
                            <span>Commits on {dayLabel}</span>
                          </div>

                          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)] overflow-hidden">
                            {dayCommits.map((c) => {
                              const isExpanded = expandedCommitId === c.id;
                              return (
                                <div key={c.id} className="px-4 py-3 hover:bg-[var(--surface-2)]/40 space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playTap(520);
                                        setExpandedCommitId((prev) =>
                                          prev === c.id ? null : c.id
                                        );
                                      }}
                                      className="flex-1 min-w-0 text-left space-y-1"
                                    >
                                      <p className="m-0 text-sm font-semibold text-[var(--fg)] hover:text-[var(--link)] truncate">
                                        {c.message}
                                      </p>
                                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--muted)]">
                                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[9px] font-bold text-[var(--fg)]">
                                          {c.authorName.charAt(0).toUpperCase()}
                                        </span>
                                        <strong className="font-medium text-[var(--fg)]/85">
                                          {c.authorName}
                                        </strong>
                                        <span>committed {formatRelativeTimeTr(c.createdAt)}</span>
                                        <span>·</span>
                                        <span className="mono text-[11px] truncate">{c.filePath}</span>
                                        <span className="mono text-[11px] text-[#3FB950]">+{c.additions}</span>
                                        {c.deletions > 0 && (
                                          <span className="mono text-[11px] text-[var(--danger)]">
                                            -{c.deletions}
                                          </span>
                                        )}
                                      </div>
                                    </button>

                                    {/* GitHub Segmented Copy + SHA Pill */}
                                    <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--gh-btn-bg)] divide-x divide-[var(--border)] overflow-hidden shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          playTap(580);
                                          navigator.clipboard
                                            ?.writeText(c.sha)
                                            .then(() => notify(`SHA kopyalandı: ${c.sha}`))
                                            .catch(() => {});
                                        }}
                                        className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                                        title="Commit SHA kopyala"
                                        aria-label="Commit SHA kopyala"
                                      >
                                        <Copy className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          playTap(520);
                                          setExpandedCommitId((prev) =>
                                            prev === c.id ? null : c.id
                                          );
                                        }}
                                        className="h-7 px-2.5 mono text-[11px] font-semibold text-[var(--link)] hover:bg-[var(--gh-btn-hover)]"
                                      >
                                        {c.sha}
                                      </button>
                                    </div>
                                  </div>

                                  {isExpanded && (
                                    <CommitDiffView
                                      patch={c.diffPatch}
                                      filePath={c.filePath}
                                      additions={c.additions}
                                      deletions={c.deletions}
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {repoTab === 'issues' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--muted)]">
                      is:issue is:{issueFilter}
                      {issueLabelFilter ? ` label:${issueLabelFilter}` : ''}
                    </span>

                    {issueLabelFilter && (
                      <button
                        type="button"
                        onClick={() => setIssueLabelFilter(null)}
                        className="gh-btn h-7 px-2 text-[11px]"
                      >
                        <X className="h-3 w-3" />
                        <span>Filtreyi temizle</span>
                      </button>
                    )}

                    {/* Authentic GitHub Segmented Labels | Milestones Buttons */}
                    <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--gh-btn-bg)] divide-x divide-[var(--border)] overflow-hidden text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          playTap(520);
                          setIssueSubView('list');
                        }}
                        className="inline-flex h-8 items-center gap-1.5 px-2.5 hover:bg-[var(--gh-btn-hover)]"
                        style={{
                          color: issueSubView === 'list' ? 'var(--fg)' : 'var(--muted)'
                        }}
                      >
                        <CircleDot className="h-3.5 w-3.5" />
                        <span>Issues</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap(520);
                          setIssueSubView('labels');
                        }}
                        className="inline-flex h-8 items-center gap-1.5 px-2.5 hover:bg-[var(--gh-btn-hover)]"
                        style={{
                          color: issueSubView === 'labels' ? 'var(--fg)' : 'var(--muted)'
                        }}
                      >
                        <Tag className="h-3.5 w-3.5" />
                        <span>Labels</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTap(520);
                          setIssueSubView('milestones');
                        }}
                        className="inline-flex h-8 items-center gap-1.5 px-2.5 hover:bg-[var(--gh-btn-hover)]"
                        style={{
                          color:
                            issueSubView === 'milestones' ? 'var(--fg)' : 'var(--muted)'
                        }}
                      >
                        <Milestone className="h-3.5 w-3.5" />
                        <span>Milestones</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      playTap(580);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewIssue(true);
                    }}
                    className="gh-btn-green h-8 px-3"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New issue</span>
                  </button>
                </div>

                {issueSubView === 'labels' ? (
                  <IssueLabelsView
                    issues={repoIssues}
                    onFilterByLabel={(lbl) => {
                      setIssueLabelFilter(lbl);
                      setIssueSubView('list');
                    }}
                  />
                ) : issueSubView === 'milestones' ? (
                  <IssueMilestonesView
                    repoId={selectedRepo.id}
                    canEdit={isSelectedRepoOwner}
                    onNotify={notify}
                  />
                ) : (
                <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
                  <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setIssueFilter('open')}
                      className="inline-flex items-center gap-1.5 font-semibold"
                      style={{
                        color: issueFilter === 'open' ? 'var(--fg)' : 'var(--muted)'
                      }}
                    >
                      <CircleDot className="h-3.5 w-3.5 text-[#3FB950]" />
                      <span>
                        {repoIssues.filter((i) => i.status === 'open').length} Open
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIssueFilter('closed')}
                      className="inline-flex items-center gap-1.5 font-semibold"
                      style={{
                        color: issueFilter === 'closed' ? 'var(--fg)' : 'var(--muted)'
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#A371F7]" />
                      <span>
                        {repoIssues.filter((i) => i.status === 'closed').length} Closed
                      </span>
                    </button>
                  </div>

                  {repoIssues.filter(
                    (i) =>
                      i.status === issueFilter &&
                      (!issueLabelFilter || i.label === issueLabelFilter)
                  ).length === 0 ? (
                    <div className="p-10 text-center text-xs text-[var(--muted)] space-y-2">
                      <CircleDot className="mx-auto h-7 w-7 opacity-60" />
                      <p className="m-0 text-sm font-semibold text-[var(--fg)]">
                        {issueFilter === 'open'
                          ? 'Açık issue bulunamadı'
                          : 'Kapatılmış issue yok'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border)]">
                      {repoIssues
                        .filter(
                          (i) =>
                            i.status === issueFilter &&
                            (!issueLabelFilter || i.label === issueLabelFilter)
                        )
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
                            <div key={issue.id} className="px-4 py-3 hover:bg-[var(--surface-2)]/40 space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                  {issue.status === 'open' ? (
                                    <CircleDot className="h-4 w-4 text-[#3FB950] shrink-0 mt-0.5" />
                                  ) : (
                                    <CheckCircle2 className="h-4 w-4 text-[#A371F7] shrink-0 mt-0.5" />
                                  )}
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
                                        opened {formatRelativeTimeTr(issue.createdAt)} by{' '}
                                        <strong className="text-[var(--fg)]/80">{issue.authorName}</strong>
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
                                        className="inline-flex items-center gap-1 font-medium text-[var(--link)] hover:underline"
                                      >
                                        <MessageSquare className="h-3 w-3" />
                                        <span>
                                          {isOpenThread
                                            ? 'Yorumları gizle'
                                            : `${issueComments.length} yorum`}
                                        </span>
                                      </button>
                                    </div>
                                    <EmojiReactionBar targetKey={`issue-${issue.id}`} />
                                  </div>
                                </div>

                                {canToggle && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleIssueStatus(issue)}
                                    className="gh-btn h-7 px-2.5 shrink-0"
                                  >
                                    {issue.status === 'open' ? 'Close' : 'Reopen'}
                                  </button>
                                )}
                              </div>

                              {isOpenThread && (
                                <div className="ml-6 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2.5">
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
                                            className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden text-xs"
                                          >
                                            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
                                              <span>
                                                <strong className="text-[var(--fg)]">
                                                  {cm.authorName}
                                                </strong>{' '}
                                                commented {formatRelativeTimeTr(cm.createdAt)}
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
                                            <p className="p-3 text-xs text-[var(--fg)] leading-relaxed m-0 whitespace-pre-wrap">
                                              {cm.body}
                                            </p>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                  <MarkdownCommentComposer
                                    value={commentDraft}
                                    onChange={setCommentDraft}
                                    onSubmit={() => {
                                      void handleAddIssueComment(issue);
                                    }}
                                    placeholder="Leave a comment (Markdown desteklenir)..."
                                    submitLabel="Comment"
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
                )}
              </div>
            )}

            {repoTab === 'releases' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="m-0 text-base font-semibold text-[var(--fg)]">
                    Releases ({repoReleases.length})
                  </h2>
                  {isSelectedRepoOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        playTap(580);
                        setShowNewRelease(true);
                      }}
                      className="gh-btn-green h-8 px-3"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Draft a new release</span>
                    </button>
                  )}
                </div>

                {repoReleases.length === 0 ? (
                  <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-10 text-center text-xs text-[var(--muted)] space-y-2.5">
                    <Tag className="mx-auto h-7 w-7 opacity-60" />
                    <p className="m-0 text-sm font-semibold text-[var(--fg)]">
                      There aren’t any releases here
                    </p>
                    {isSelectedRepoOwner && (
                      <button
                        type="button"
                        onClick={() => setShowNewRelease(true)}
                        className="gh-btn-green h-8 px-3.5"
                      >
                        Create a new release
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {repoReleases.map((rel, idx) => (
                      <article
                        key={rel.id}
                        className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="m-0 text-lg font-bold text-[var(--link)]">
                                {rel.title}
                              </h3>
                              {idx === 0 && !rel.prerelease && (
                                <span className="rounded-full border border-[#3FB950] px-2 py-0.5 text-[11px] font-semibold text-[#3FB950]">
                                  Latest
                                </span>
                              )}
                              {rel.prerelease && (
                                <span className="rounded-full border border-[var(--star)] px-2 py-0.5 text-[11px] font-semibold text-[var(--star)]">
                                  Pre-release
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                              <span className="mono inline-flex items-center gap-1 text-[var(--fg)]">
                                <Tag className="h-3 w-3 text-[var(--muted)]" />
                                {rel.tagName}
                              </span>
                              <span>·</span>
                              <span>
                                {rel.authorName} released this {formatRelativeTimeTr(rel.createdAt)}
                              </span>
                            </div>
                          </div>

                          {isSelectedRepoOwner && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRelease(rel)}
                              className="gh-btn h-7 w-7 text-[var(--danger)]"
                              aria-label="Sürümü sil"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="p-4 sm:p-5 space-y-4">
                          {rel.notes && <MarkdownView content={rel.notes} />}

                          {/* Authentic GitHub Release Assets Box */}
                          <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                            <div className="border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)]">
                              Assets
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                playCommitSuccess();
                                downloadRepoAsZip(
                                  `${selectedRepo.name}-${rel.tagName}`,
                                  selectedRepo.readme,
                                  repoFiles
                                );
                                notify(`${selectedRepo.name}-${rel.tagName}.zip indirildi!`);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[var(--surface-2)]/60"
                            >
                              <span className="inline-flex items-center gap-2 text-[var(--link)] font-medium">
                                <FolderArchive className="h-3.5 w-3.5 text-[var(--muted)]" />
                                <span>Source code (zip)</span>
                              </span>
                              <span className="mono text-[11px] text-[var(--muted)]">
                                {repoFiles.length} dosya
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {repoTab === 'discussions' && (
              <RepoDiscussionsView
                repo={selectedRepo}
                issues={repoIssues}
                comments={repoComments}
                canMarkAnswer={isSelectedRepoOwner}
                onCreateDiscussion={handleCreateIssue}
                onAddReply={async (issue, body) => {
                  const activeUser = await ensureSignedIn();
                  if (!activeUser) return;
                  await addDoc(collection(db, 'issue_comments'), {
                    issueId: issue.id,
                    repoId: issue.repoId,
                    repoOwnerId: issue.repoOwnerId,
                    ownerId: activeUser.uid,
                    authorName: getDisplayHandle(activeUser),
                    repoIsPublic: issue.repoIsPublic,
                    body: body.slice(0, 2000),
                    createdAt: new Date().toISOString()
                  });
                  playTap(660);
                  notify('Tartışma yanıtı eklendi');
                }}
                onNotify={notify}
              />
            )}

            {repoTab === 'actions' && (
              <RepoActionsView
                repo={selectedRepo}
                files={repoFiles}
                onNotify={notify}
              />
            )}

            {repoTab === 'projects' && (
              <RepoProjectsView
                repo={selectedRepo}
                issues={repoIssues}
                pullRequests={repoPullRequests}
                onConvertDraftToIssue={async (title) => {
                  const activeUser = await ensureSignedIn();
                  if (!activeUser) return;
                  setIssueDraft({
                    title,
                    body: `Projects panosundan dönüştürüldü (${selectedRepo.name}).`
                  });
                  setShowNewIssue(true);
                }}
                onJumpIssues={() => setRepoTab('issues')}
                onJumpPrs={() => setRepoTab('prs')}
                onNotify={notify}
              />
            )}

            {repoTab === 'wiki' && (
              <RepoWikiView
                repo={selectedRepo}
                files={repoFiles}
                canEdit={isSelectedRepoOwner}
                onCreateWikiPage={async (slug, content, commitMessage) => {
                  await handleCreateFile({
                    path: `wiki/${slug}.md`,
                    language: 'Markdown',
                    commitMessage,
                    content
                  });
                }}
                onSaveWikiPage={handleSaveFileEdit}
                onDeleteWikiPage={handleDeleteFile}
              />
            )}

            {repoTab === 'security' && (
              <RepoSecurityView
                repo={selectedRepo}
                files={repoFiles}
                canEdit={isSelectedRepoOwner}
                onOpenFileAtLine={(fileId, lineNo) => {
                  setRepoTab('code');
                  setSelectedFileId(fileId);
                  setSelectedLineRange(
                    lineNo ? { start: lineNo, end: lineNo } : null
                  );
                }}
                onCreateSecurityPolicy={async () => {
                  await handleCreateFile({
                    path: 'SECURITY.md',
                    language: 'Markdown',
                    commitMessage: 'Create SECURITY.md',
                    content: `# Security Policy\n\n## Supported Versions\n\n| Version | Supported |\n| ------- | --------- |\n| latest  | ✅        |\n\n## Reporting a Vulnerability\n\n${selectedRepo.name} reposunda bir güvenlik açığı bulursanız lütfen repo sahibine Issues / Discussions üzerinden sorumlu şekilde bildirin.\n`
                  });
                }}
              />
            )}

            {repoTab === 'compare' && <RepoCompareView files={repoFiles} />}

            <GitHubDevIde
              open={showDevIde}
              repo={selectedRepo}
              files={repoFiles}
              canEdit={isSelectedRepoOwner}
              initialFileId={selectedFileId}
              onClose={() => setShowDevIde(false)}
              onSaveFile={handleSaveFileEdit}
              onNotify={notify}
            />

            <GitHubPagesModal
              open={showPagesModal}
              repo={selectedRepo}
              files={repoFiles}
              onClose={() => setShowPagesModal(false)}
              onNotify={notify}
            />

            <CiteAndBadgesModal
              open={showCiteModal}
              repo={selectedRepo}
              starCount={starCountByRepo.get(selectedRepo.id) || 0}
              commitCount={selectedRepoCommits.length}
              onClose={() => setShowCiteModal(false)}
              onNotify={notify}
            />

            {repoTab === 'insights' && (
              <RepoInsightsView
                repo={selectedRepo}
                files={repoFiles}
                commits={selectedRepoCommits}
                issues={repoIssues}
                pullRequests={repoPullRequests}
                releases={repoReleases}
                starCount={starCountByRepo.get(selectedRepo.id) || 0}
                canEdit={isSelectedRepoOwner}
                onOpenFile={(fileId) => {
                  setRepoTab('code');
                  setSelectedFileId(fileId);
                  setSelectedLineRange(null);
                }}
                onCreateCommunityFile={handleCreateCommunityFile}
              />
            )}

            {repoTab === 'settings' && isSelectedRepoOwner && (
              <RepoSettingsView
                repo={selectedRepo}
                isPinned={Boolean(
                  user &&
                    profiles
                      .find((p) => p.uid === user.uid)
                      ?.pinnedRepoIds.includes(selectedRepo.id)
                )}
                htmlFileCount={
                  repoFiles.filter(
                    (f) =>
                      !f.content.startsWith('data:') && /\.(html?|htm)$/i.test(f.path)
                  ).length
                }
                onOpenPages={() => setShowPagesModal(true)}
                onUpdateRepo={handleUpdateRepoSettings}
                onTogglePin={() => handleTogglePinRepo(selectedRepo)}
                onDeleteRepo={() => handleDeleteRepo(selectedRepo)}
              />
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

      {/* Authentic Minimal GitHub Footer */}
      <footer className="mx-auto mt-10 flex w-full max-w-[1280px] flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[var(--border)] px-4 pt-6 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current opacity-80" aria-hidden="true">
            <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.23.72-.5 0-.25-.01-1.08-.01-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.46 1.14 3.06.87.1-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.27-.47-1.34.1-2.79 0 0 .88-.28 2.89 1.08a10.04 10.04 0 0 1 5.26 0c2-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.79.67.73 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96 0 1.41-.01 2.55-.01 2.9 0 .28.19.61.73.5A10.5 10.5 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
          </svg>
          <span>© 2026 SamedHub</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setSection('repos');
            setSelectedRepoId(null);
            setProfileTab('repositories');
          }}
          className="hover:text-[var(--link)] hover:underline"
        >
          Repositories
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('snippets');
            setSelectedRepoId(null);
          }}
          className="hover:text-[var(--link)] hover:underline"
        >
          Gists
        </button>
        <button
          type="button"
          onClick={() => {
            setSection('tools');
            setSelectedRepoId(null);
          }}
          className="hover:text-[var(--link)] hover:underline"
        >
          Kod Lab
        </button>
        <button
          type="button"
          onClick={() => {
            playTap(520);
            setShowShortcuts(true);
          }}
          className="hover:text-[var(--link)] hover:underline"
        >
          Kısayollar (?)
        </button>
      </footer>

      {/* Authentic GitHub Left Slide-Over Navigation Drawer */}
      {showSideDrawer && (
        <div
          className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="GitHub Navigasyon Menüsü"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSideDrawer(false);
          }}
        >
          <aside className="flex h-full w-[300px] max-w-[85vw] flex-col border-r border-[var(--border)] bg-[var(--surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current" aria-hidden="true">
                  <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.52.1.72-.23.72-.5 0-.25-.01-1.08-.01-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.46 1.14 3.06.87.1-.68.37-1.14.67-1.4-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.27-.47-1.34.1-2.79 0 0 .88-.28 2.89 1.08a10.04 10.04 0 0 1 5.26 0c2-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.79.67.73 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.72.97.72 1.96 0 1.41-.01 2.55-.01 2.9 0 .28.19.61.73.5A10.5 10.5 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
                </svg>
                <span>SamedHub</span>
              </div>
              <button
                type="button"
                onClick={() => setShowSideDrawer(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
                aria-label="Menüyü kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4 code-scroll">
              <nav className="space-y-0.5 text-xs">
                {[
                  {
                    label: 'Home (Overview)',
                    Icon: BookOpen,
                    active: section === 'repos' && !selectedRepo && profileTab === 'overview',
                    onClick: () => {
                      setSection('repos');
                      setSelectedRepoId(null);
                      setProfileTab('overview');
                      setShowSideDrawer(false);
                    }
                  },
                  {
                    label: `Repositories (${allRepos.length})`,
                    Icon: FolderGit2,
                    active: section === 'repos' && !selectedRepo && profileTab === 'repositories',
                    onClick: () => {
                      setSection('repos');
                      setSelectedRepoId(null);
                      setProfileTab('repositories');
                      setHomeFilter('all');
                      setShowSideDrawer(false);
                    }
                  },
                  {
                    label: 'Explore & Trending',
                    Icon: Compass,
                    active: section === 'explore',
                    onClick: () => {
                      setSection('explore');
                      setSelectedRepoId(null);
                      setShowSideDrawer(false);
                    }
                  },
                  {
                    label: `Packages (${allRepos.length})`,
                    Icon: Package,
                    active: section === 'packages',
                    onClick: () => {
                      setSection('packages');
                      setSelectedRepoId(null);
                      setShowSideDrawer(false);
                    }
                  },
                  {
                    label: `Gists (${allSnippets.length})`,
                    Icon: Code2,
                    active: section === 'snippets',
                    onClick: () => {
                      setSection('snippets');
                      setSelectedRepoId(null);
                      setShowSideDrawer(false);
                    }
                  },
                  {
                    label: 'Kod Lab & Araçlar',
                    Icon: Wrench,
                    active: section === 'tools',
                    onClick: () => {
                      setSection('tools');
                      setSelectedRepoId(null);
                      setShowSideDrawer(false);
                    }
                  },
                  {
                    label: `Stars (${userStarredRepoIds.size})`,
                    Icon: Star,
                    active: section === 'repos' && !selectedRepo && profileTab === 'stars',
                    onClick: () => {
                      setSection('repos');
                      setSelectedRepoId(null);
                      setProfileTab('stars');
                      setHomeFilter('starred');
                      setShowSideDrawer(false);
                    }
                  }
                ].map(({ label, Icon, active, onClick }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      playTap(520);
                      onClick();
                    }}
                    className="w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-left font-medium transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                      color: active ? 'var(--fg)' : 'var(--muted)'
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </nav>

              <div className="border-t border-[var(--border)] pt-3 space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-[var(--muted)]">
                    Repositories
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowSideDrawer(false);
                      const activeUser = await ensureSignedIn();
                      if (activeUser) setShowNewRepo(true);
                    }}
                    className="gh-btn-green h-6 px-2 text-[11px]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>New</span>
                  </button>
                </div>

                {allRepos.length > 4 && (
                  <input
                    type="search"
                    value={drawerFilter}
                    onChange={(e) => setDrawerFilter(e.target.value)}
                    placeholder="Find a repository..."
                    className="w-full h-7 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
                  />
                )}

                <div className="space-y-0.5">
                  {allRepos
                    .filter((r) =>
                      !drawerFilter.trim()
                        ? true
                        : r.name.toLowerCase().includes(drawerFilter.trim().toLowerCase())
                    )
                    .slice(0, 12)
                    .map((r) => (
                      <button
                        key={`drawer-${r.id}`}
                        type="button"
                        onClick={() => {
                          playTap(520);
                          setSection('repos');
                          setSelectedRepoId(r.id);
                          setRepoTab('code');
                          setSelectedFileId(null);
                          setShowUploadView(false);
                          setShowSideDrawer(false);
                        }}
                        className="w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-[var(--fg)] hover:bg-[var(--surface-2)] truncate"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              LANGUAGE_COLORS[r.language] || 'var(--link)'
                          }}
                        />
                        <span className="truncate">
                          <span className="text-[var(--muted)]">{r.ownerName}/</span>
                          <span className="font-medium">{r.name}</span>
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            </div>

            <div className="border-t border-[var(--border)] p-3 flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setShowSideDrawer(false);
                  const activeUser = await ensureSignedIn();
                  if (activeUser) setShowGitHubImport(true);
                }}
                className="gh-btn flex-1 h-8 px-2.5"
              >
                <DownloadCloud className="h-3.5 w-3.5 text-[var(--link)]" />
                <span>Import repo</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowSideDrawer(false);
                  const activeUser = await ensureSignedIn();
                  if (activeUser) setShowProfileModal(true);
                }}
                className="gh-btn h-8 px-2.5"
                title="Profili düzenle"
              >
                <UserRound className="h-3.5 w-3.5" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Command Palette & Modals */}
      <CommandPalette
        open={showPalette}
        onClose={() => setShowPalette(false)}
        repos={allRepos}
        snippets={allSnippets}
        resources={allResources}
        activeRepoFiles={selectedRepo ? repoFiles : []}
        starredRepoIds={userStarredRepoIds}
        onSelectRepo={(id) => {
          setSection('repos');
          setSelectedRepoId(id);
          setRepoTab('code');
        }}
        onSelectActiveFile={(fileId, lineNo) => {
          setRepoTab('code');
          setSelectedFileId(fileId);
          setSelectedLineRange(lineNo ? { start: lineNo, end: lineNo } : null);
        }}
        onJumpExplore={() => {
          setSection('explore');
          setSelectedRepoId(null);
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
        initialDraft={issueDraft}
        onClose={() => {
          setShowNewIssue(false);
          setIssueDraft(null);
        }}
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
      <ShortcutsHelpModal
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
      <DeveloperCardModal
        handle={inspectDevHandle}
        repos={allRepos}
        starCountByRepo={starCountByRepo}
        isFollowing={Boolean(
          inspectDevHandle &&
            followingHandles.some(
              (h) => h.toLowerCase() === inspectDevHandle.toLowerCase()
            )
        )}
        onToggleFollow={handleToggleFollow}
        onOpenRepo={(id) => {
          setSection('repos');
          setSelectedRepoId(id);
          setRepoTab('code');
          setSelectedFileId(null);
        }}
        onClose={() => setInspectDevHandle(null)}
      />
      <SponsorsModal
        open={showSponsorsModal}
        targetName={selectedRepo ? selectedRepo.name : displayProfileHandle}
        canCreateFunding={Boolean(selectedRepo && isSelectedRepoOwner)}
        onCreateFundingFile={
          selectedRepo && isSelectedRepoOwner
            ? async () => {
                await handleCreateFile({
                  path: '.github/FUNDING.yml',
                  language: 'Config',
                  commitMessage: 'Create .github/FUNDING.yml',
                  content: `# Açık kaynak destek bağlantıları\ngithub: [${selectedRepo.ownerName}]\ncustom: ["https://samedbinay.cloud.run"]\n`
                });
              }
            : undefined
        }
        onClose={() => setShowSponsorsModal(false)}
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
