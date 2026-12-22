import React, { useState, useRef } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderGit2,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';
import type {
  CertificateCategory,
  CertificateItem,
  ProjectItem,
  ProjectStatus,
} from '../types';
import { projectsData } from '../data/projects';
import { certificatesData } from '../data/certificates';
import { profileData } from '../data/profile';
import {
  DEFAULT_REPO_CONFIG,
  clearSavedToken,
  commitFilesAtomically,
  downloadTextFile,
  fetchRepoJsonFile,
  fileToBase64,
  getSavedToken,
  saveToken,
  slugifyId,
  verifyGithubToken,
  type CommitFileEntry,
  type PublishResult,
} from '../utils/githubPublisher';
import { soundFx } from '../utils/soundEffects';

interface AdminStudioPageProps {
  onReturnHome: () => void;
  onShowToast: (msg: string) => void;
}

type StudioTab = 'projects' | 'certificates' | 'resume';

const PROJECT_CATEGORIES: Array<ProjectItem['category']> = [
  'Web Apps',
  'AI & ML',
  'Systems & Core',
  'Platforms',
];

const PROJECT_STATUSES: ProjectStatus[] = [
  'In Development',
  'Prototype',
  'Academic Project',
  'Concept',
];

const PROJECT_ICONS = [
  'Code2',
  'ShieldAlert',
  'BotMessageSquare',
  'Utensils',
  'GraduationCap',
  'Briefcase',
  'Wallet',
];

const ACCENT_PRESETS = [
  { label: 'Solar Gold', value: 'from-amber-400 to-orange-600' },
  { label: 'Cyan Blue', value: 'from-cyan-500 to-blue-600' },
  { label: 'Violet Purple', value: 'from-violet-500 to-purple-600' },
  { label: 'Emerald Teal', value: 'from-emerald-500 to-teal-600' },
  { label: 'Blue Indigo', value: 'from-blue-500 to-indigo-600' },
  { label: 'Rose Pink', value: 'from-rose-500 to-pink-600' },
];

const CERT_CATEGORIES: Array<Exclude<CertificateCategory, 'All'>> = [
  'Internships',
  'Hackathons',
  'Technical & Courses',
  'Social Impact',
];

const CREDENTIAL_TYPE_SUGGESTIONS = [
  'Certificate of Completion',
  'Certificate of Participation',
  'Participation & Appreciation',
  'E-Certificate of Participation',
];

function createEmptyProject(): ProjectItem {
  return {
    id: '',
    title: '',
    tagline: '',
    shortDescription: '',
    fullDescription: '',
    category: 'Web Apps',
    technologies: [],
    features: [''],
    status: 'In Development',
    githubUrl: '',
    liveUrl: '',
    hasRepoConfigured: false,
    hasLiveDemoConfigured: false,
    accentColor: 'from-amber-400 to-orange-600',
    architectureHighlights: [],
    icon: 'Code2',
  };
}

function createEmptyCertificate(): CertificateItem {
  return {
    id: '',
    title: '',
    subtitle: '',
    category: 'Technical & Courses',
    credentialType: 'Certificate of Completion',
    issuer: '',
    partner: '',
    recipientName: profileData.fullName,
    dateLabel: '',
    eventPeriod: '',
    issuedOn: '',
    credentialId: '',
    description: '',
    tags: [],
    fileUrl: '',
    previewUrl: '',
    fileType: 'pdf',
    featured: false,
  };
}

export const AdminStudioPage: React.FC<AdminStudioPageProps> = ({
  onReturnHome,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('projects');

  // GitHub auth state
  const [tokenInput, setTokenInput] = useState(() => getSavedToken());
  const [connectedToken, setConnectedToken] = useState('');
  const [connectedUser, setConnectedUser] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Publishing state
  const [isPublishing, setIsPublishing] = useState(false);
  const [lastPublish, setLastPublish] = useState<PublishResult | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  // Projects state
  const [projects, setProjects] = useState<ProjectItem[]>(() =>
    projectsData.map((p) => ({
      ...p,
      technologies: [...p.technologies],
      features: [...p.features],
      architectureHighlights: p.architectureHighlights ? [...p.architectureHighlights] : [],
    }))
  );
  const [projectsDirty, setProjectsDirty] = useState(false);
  const [editingProjectIndex, setEditingProjectIndex] = useState<number | null>(null);
  const [projectDraft, setProjectDraft] = useState<ProjectItem | null>(null);
  const [techInput, setTechInput] = useState('');
  const [highlightText, setHighlightText] = useState('');

  // Certificates state
  const [certificates, setCertificates] = useState<CertificateItem[]>(() =>
    certificatesData.map((c) => ({ ...c, tags: [...c.tags] }))
  );
  const [certsDirty, setCertsDirty] = useState(false);
  const [editingCertIndex, setEditingCertIndex] = useState<number | null>(null);
  const [certDraft, setCertDraft] = useState<CertificateItem | null>(null);
  const [certTagInput, setCertTagInput] = useState('');
  const [stagedCertFiles, setStagedCertFiles] = useState<Record<string, CommitFileEntry>>({});
  const certFileInputRef = useRef<HTMLInputElement>(null);
  const certPreviewInputRef = useRef<HTMLInputElement>(null);

  // Resume upload state
  const [resumePdfFile, setResumePdfFile] = useState<File | null>(null);
  const [resumePreviewFile, setResumePreviewFile] = useState<File | null>(null);

  const isConnected = Boolean(connectedToken);

  // ---- GitHub Connect & Sync ----
  const handleConnect = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError(null);
    setPublishError(null);
    setIsConnecting(true);
    try {
      const info = await verifyGithubToken(tokenInput, DEFAULT_REPO_CONFIG);
      saveToken(tokenInput);
      setConnectedToken(tokenInput.trim());
      setConnectedUser(info.login);

      // Pull latest live JSON files from GitHub so edits never overwrite newer commits
      const [liveProjects, liveCerts] = await Promise.all([
        fetchRepoJsonFile<ProjectItem[]>(tokenInput, 'src/data/projects.json', DEFAULT_REPO_CONFIG),
        fetchRepoJsonFile<CertificateItem[]>(
          tokenInput,
          'src/data/certificates.json',
          DEFAULT_REPO_CONFIG
        ),
      ]);
      setProjects(liveProjects);
      setCertificates(liveCerts);
      setProjectsDirty(false);
      setCertsDirty(false);
      setStagedCertFiles({});
      soundFx.playGoldSuccess();
      onShowToast(`Connected as @${info.login} & synced latest live data!`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to connect to GitHub.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSyncLatest = async () => {
    if (!connectedToken) return;
    setIsConnecting(true);
    setPublishError(null);
    try {
      const [liveProjects, liveCerts] = await Promise.all([
        fetchRepoJsonFile<ProjectItem[]>(connectedToken, 'src/data/projects.json', DEFAULT_REPO_CONFIG),
        fetchRepoJsonFile<CertificateItem[]>(
          connectedToken,
          'src/data/certificates.json',
          DEFAULT_REPO_CONFIG
        ),
      ]);
      setProjects(liveProjects);
      setCertificates(liveCerts);
      setProjectsDirty(false);
      setCertsDirty(false);
      setStagedCertFiles({});
      onShowToast('Synced latest projects & certificates from GitHub.');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = () => {
    clearSavedToken();
    setConnectedToken('');
    setConnectedUser('');
    setTokenInput('');
    setLastPublish(null);
    setPublishError(null);
    onShowToast('Disconnected & cleared token from this browser.');
  };

  // ---- Project Handlers ----
  const openNewProjectForm = () => {
    setProjectDraft(createEmptyProject());
    setEditingProjectIndex(-1);
    setTechInput('');
    setHighlightText('');
  };

  const openEditProjectForm = (index: number) => {
    const target = projects[index];
    setProjectDraft({
      ...target,
      technologies: [...target.technologies],
      features: target.features.length > 0 ? [...target.features] : [''],
      architectureHighlights: target.architectureHighlights
        ? [...target.architectureHighlights]
        : [],
    });
    setEditingProjectIndex(index);
    setTechInput('');
    setHighlightText((target.architectureHighlights || []).join('\n'));
  };

  const handleSaveProjectDraft = () => {
    if (!projectDraft) return;
    const title = projectDraft.title.trim();
    if (!title) {
      onShowToast('Please enter a project title.');
      return;
    }
    const id = projectDraft.id.trim() ? slugifyId(projectDraft.id) : slugifyId(title);
    if (!id) {
      onShowToast('Please enter a valid project ID.');
      return;
    }

    const cleanedFeatures = projectDraft.features.map((f) => f.trim()).filter(Boolean);
    const cleanedHighlights = highlightText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const finalized: ProjectItem = {
      ...projectDraft,
      id,
      title,
      tagline: projectDraft.tagline.trim(),
      shortDescription: projectDraft.shortDescription.trim(),
      fullDescription: projectDraft.fullDescription.trim() || projectDraft.shortDescription.trim(),
      features: cleanedFeatures.length > 0 ? cleanedFeatures : ['Core implementation features'],
      architectureHighlights: cleanedHighlights.length > 0 ? cleanedHighlights : undefined,
      githubUrl: projectDraft.githubUrl?.trim() || undefined,
      liveUrl: projectDraft.liveUrl?.trim() || undefined,
    };

    const next = [...projects];
    if (editingProjectIndex === -1) {
      if (next.some((p) => p.id === id)) {
        onShowToast(`A project with ID "${id}" already exists. Please use a unique ID.`);
        return;
      }
      next.unshift(finalized);
    } else if (editingProjectIndex !== null) {
      next[editingProjectIndex] = finalized;
    }

    setProjects(next);
    setProjectsDirty(true);
    setProjectDraft(null);
    setEditingProjectIndex(null);
    soundFx.playHoverChime();
    onShowToast('Project saved to draft. Click "Publish Live" to update the website.');
  };

  const handleDeleteProject = (index: number) => {
    const target = projects[index];
    if (!window.confirm(`Delete project "${target.title}"?`)) return;
    setProjects((prev) => prev.filter((_, i) => i !== index));
    setProjectsDirty(true);
    onShowToast(`Removed "${target.title}" from draft.`);
  };

  const moveProject = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= projects.length) return;
    const next = [...projects];
    [next[index], next[target]] = [next[target], next[index]];
    setProjects(next);
    setProjectsDirty(true);
  };

  const publishProjects = async () => {
    if (!connectedToken) {
      onShowToast('Connect your GitHub token above to publish live.');
      return;
    }
    setIsPublishing(true);
    setPublishError(null);
    try {
      const jsonContent = JSON.stringify(projects, null, 2) + '\n';
      const result = await commitFilesAtomically(
        connectedToken,
        `content: update projects via Portfolio Studio (${projects.length} projects)`,
        [
          {
            path: 'src/data/projects.json',
            content: jsonContent,
            encoding: 'utf-8',
          },
        ],
        DEFAULT_REPO_CONFIG
      );
      setLastPublish(result);
      setProjectsDirty(false);
      soundFx.playGoldSuccess();
      onShowToast('Published projects live! Vercel will rebuild in ~30 seconds.');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setIsPublishing(false);
    }
  };

  // ---- Certificate Handlers ----
  const openNewCertForm = () => {
    setCertDraft(createEmptyCertificate());
    setEditingCertIndex(-1);
    setCertTagInput('');
  };

  const openEditCertForm = (index: number) => {
    const target = certificates[index];
    setCertDraft({ ...target, tags: [...target.tags] });
    setEditingCertIndex(index);
    setCertTagInput('');
  };

  const handleCertFileSelected = async (file: File | undefined) => {
    if (!file || !certDraft) return;
    if (file.size > 10 * 1024 * 1024) {
      onShowToast('Please choose a file smaller than 10 MB.');
      return;
    }
    const baseId = slugifyId(certDraft.id || certDraft.title || file.name.replace(/\.[^.]+$/, ''));
    if (!baseId) {
      onShowToast('Please enter a Certificate Title first.');
      return;
    }
    const ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
    const isPdf = ext === 'pdf' || file.type === 'application/pdf';
    const safeExt = isPdf ? 'pdf' : ext === 'jpeg' ? 'jpg' : ext;
    const base64 = await fileToBase64(file);
    const repoPath = `public/certificates/${baseId}.${safeExt}`;
    const publicUrl = `/certificates/${baseId}.${safeExt}`;

    setStagedCertFiles((prev) => ({
      ...prev,
      [repoPath]: { path: repoPath, content: base64, encoding: 'base64' },
    }));

    setCertDraft({
      ...certDraft,
      id: certDraft.id || baseId,
      fileType: isPdf ? 'pdf' : 'image',
      fileUrl: publicUrl,
      previewUrl: isPdf ? certDraft.previewUrl : publicUrl,
    });
    soundFx.playHoverChime();
    onShowToast(`Staged file: ${file.name}`);
  };

  const handleCertPreviewSelected = async (file: File | undefined) => {
    if (!file || !certDraft) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Preview must be an image (.jpg, .png, .webp).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onShowToast('Preview image must be smaller than 5 MB.');
      return;
    }
    const baseId = slugifyId(certDraft.id || certDraft.title || 'certificate');
    const rawExt = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const safeExt = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const base64 = await fileToBase64(file);
    const repoPath = `public/certificates/previews/${baseId}.${safeExt}`;
    const publicUrl = `/certificates/previews/${baseId}.${safeExt}`;

    setStagedCertFiles((prev) => ({
      ...prev,
      [repoPath]: { path: repoPath, content: base64, encoding: 'base64' },
    }));

    setCertDraft({
      ...certDraft,
      id: certDraft.id || baseId,
      previewUrl: publicUrl,
    });
    soundFx.playHoverChime();
    onShowToast(`Staged preview image: ${file.name}`);
  };

  const handleSaveCertDraft = () => {
    if (!certDraft) return;
    const title = certDraft.title.trim();
    if (!title) {
      onShowToast('Please enter a certificate title.');
      return;
    }
    const id = certDraft.id.trim() ? slugifyId(certDraft.id) : slugifyId(title);
    if (!id) {
      onShowToast('Please enter a valid certificate ID.');
      return;
    }
    if (!certDraft.fileUrl.trim()) {
      onShowToast('Please upload a certificate PDF/image or enter its file URL.');
      return;
    }

    const finalized: CertificateItem = {
      ...certDraft,
      id,
      title,
      subtitle: certDraft.subtitle.trim() || certDraft.credentialType,
      issuer: certDraft.issuer.trim(),
      partner: certDraft.partner?.trim() || undefined,
      recipientName: certDraft.recipientName.trim() || profileData.fullName,
      dateLabel: certDraft.dateLabel.trim(),
      eventPeriod: certDraft.eventPeriod.trim() || certDraft.dateLabel.trim(),
      issuedOn: certDraft.issuedOn?.trim() || undefined,
      credentialId: certDraft.credentialId?.trim() || undefined,
      description: certDraft.description.trim(),
      fileUrl: certDraft.fileUrl.trim(),
      previewUrl:
        certDraft.fileType === 'image'
          ? certDraft.previewUrl.trim() || certDraft.fileUrl.trim()
          : certDraft.previewUrl.trim(),
    };

    const next = [...certificates];
    if (editingCertIndex === -1) {
      if (next.some((c) => c.id === id)) {
        onShowToast(`A certificate with ID "${id}" already exists. Use a unique ID.`);
        return;
      }
      next.unshift(finalized);
    } else if (editingCertIndex !== null) {
      next[editingCertIndex] = finalized;
    }

    setCertificates(next);
    setCertsDirty(true);
    setCertDraft(null);
    setEditingCertIndex(null);
    soundFx.playHoverChime();
    onShowToast('Certificate saved to draft. Click "Publish Live" to update the website.');
  };

  const handleDeleteCert = (index: number) => {
    const target = certificates[index];
    if (!window.confirm(`Remove certificate "${target.title}" from the portfolio?`)) return;
    setCertificates((prev) => prev.filter((_, i) => i !== index));
    setCertsDirty(true);
    onShowToast(`Removed "${target.title}" from draft.`);
  };

  const moveCert = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= certificates.length) return;
    const next = [...certificates];
    [next[index], next[target]] = [next[target], next[index]];
    setCertificates(next);
    setCertsDirty(true);
  };

  const publishCertificates = async () => {
    if (!connectedToken) {
      onShowToast('Connect your GitHub token above to publish live.');
      return;
    }
    setIsPublishing(true);
    setPublishError(null);
    try {
      const jsonContent = JSON.stringify(certificates, null, 2) + '\n';
      const files: CommitFileEntry[] = [
        ...Object.values(stagedCertFiles),
        {
          path: 'src/data/certificates.json',
          content: jsonContent,
          encoding: 'utf-8',
        },
      ];
      const result = await commitFilesAtomically(
        connectedToken,
        `content: update certificates via Portfolio Studio (${certificates.length} certificates)`,
        files,
        DEFAULT_REPO_CONFIG
      );
      setLastPublish(result);
      setCertsDirty(false);
      setStagedCertFiles({});
      soundFx.playGoldSuccess();
      onShowToast('Published certificates live! Vercel will rebuild in ~30 seconds.');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setIsPublishing(false);
    }
  };

  // ---- Resume Publisher ----
  const publishResume = async () => {
    if (!connectedToken) {
      onShowToast('Connect your GitHub token above to publish live.');
      return;
    }
    if (!resumePdfFile) {
      onShowToast('Please select a new Resume PDF first.');
      return;
    }
    setIsPublishing(true);
    setPublishError(null);
    try {
      const files: CommitFileEntry[] = [];
      const pdfBase64 = await fileToBase64(resumePdfFile);
      files.push({
        path: 'public/documents/Pradeep_Kumar_S_Resume.pdf',
        content: pdfBase64,
        encoding: 'base64',
      });
      if (resumePreviewFile) {
        const prevBase64 = await fileToBase64(resumePreviewFile);
        files.push({
          path: 'public/documents/Pradeep_Kumar_S_Resume_preview.jpg',
          content: prevBase64,
          encoding: 'base64',
        });
      }
      const result = await commitFilesAtomically(
        connectedToken,
        'content: update resume PDF via Portfolio Studio',
        files,
        DEFAULT_REPO_CONFIG
      );
      setLastPublish(result);
      setResumePdfFile(null);
      setResumePreviewFile(null);
      soundFx.playGoldSuccess();
      onShowToast('Updated resume published live! Vercel will rebuild in ~30 seconds.');
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Resume publish failed.');
    } finally {
      setIsPublishing(false);
    }
  };

  const stagedCount = Object.keys(stagedCertFiles).length;

  return (
    <div className="relative z-10 min-h-screen px-4 sm:px-6 lg:px-8 py-8 sm:py-12 max-w-6xl mx-auto">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            onClick={onReturnHome}
            className="w-fit whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-slate-700 hover:border-amber-400/50 text-slate-300 hover:text-amber-300 bg-slate-900/60 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Portfolio</span>
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
              <span>Portfolio Studio</span>
            </h1>
            <p className="text-xs font-mono text-amber-400/80">
              Visual Form Editor • Publishes straight to GitHub &amp; Vercel
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {isConnected ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono bg-emerald-950/70 text-emerald-300 border border-emerald-500/35">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                @{connectedUser} • {DEFAULT_REPO_CONFIG.branch}
              </span>
              <button
                onClick={handleSyncLatest}
                disabled={isConnecting}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-700 hover:border-amber-400/40 text-slate-300 hover:text-amber-300 bg-slate-900/60 transition-colors"
                title="Pull latest data from GitHub"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isConnecting ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
              <button
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-rose-500/30 hover:bg-rose-500/10 text-rose-300 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono bg-amber-950/60 text-amber-300 border border-amber-500/30">
              <Lock className="w-3.5 h-3.5" />
              Draft Mode (Connect token to publish)
            </span>
          )}
        </div>
      </div>

      {/* GitHub Connection Card (shown until connected) */}
      {!isConnected && (
        <div className="glass-card rounded-3xl p-5 sm:p-7 border border-amber-500/30 mb-8 shadow-[0_0_40px_rgba(255,184,0,0.08)]">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-100">
                Connect Your GitHub Account to Publish Live
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Every save commits straight to{' '}
                <code className="text-amber-300 font-mono">
                  {DEFAULT_REPO_CONFIG.owner}/{DEFAULT_REPO_CONFIG.repo}
                </code>{' '}
                so Vercel automatically updates your live site. Your token stays{' '}
                <strong className="text-slate-200">only inside your browser</strong>.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-6 p-4 rounded-2xl bg-slate-900/70 border border-slate-800 text-xs text-slate-300 space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-amber-400 font-semibold">
                One-time 1-minute setup
              </p>
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>
                  Open{' '}
                  <a
                    href="https://github.com/settings/personal-access-tokens/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-300 underline hover:text-yellow-200 inline-flex items-center gap-0.5"
                  >
                    GitHub Fine-Grained Tokens <ExternalLink className="w-3 h-3" />
                  </a>
                </li>
                <li>
                  Under <strong>Repository access</strong>, select <em>Only select repositories</em>{' '}
                  → <code className="text-slate-100">{DEFAULT_REPO_CONFIG.repo}</code>
                </li>
                <li>
                  Under <strong>Permissions → Repository → Contents</strong>, pick{' '}
                  <strong className="text-emerald-300">Read and write</strong>, then generate &amp;
                  paste below.
                </li>
              </ol>
            </div>

            <form onSubmit={handleConnect} className="lg:col-span-6 space-y-3">
              <label
                htmlFor="admin-gh-token"
                className="block text-xs font-mono text-slate-300"
              >
                GitHub Personal Access Token
              </label>
              <div className="relative">
                <input
                  id="admin-gh-token"
                  type={showToken ? 'text' : 'password'}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="github_pat_..."
                  autoComplete="off"
                  className="w-full pl-4 pr-10 py-2.5 rounded-xl text-xs font-mono bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300"
                  aria-label={showToken ? 'Hide token' : 'Show token'}
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {authError && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isConnecting || !tokenInput.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.25)] disabled:opacity-45 transition-all"
              >
                {isConnecting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying &amp; Syncing...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Connect &amp; Sync Live Data</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Publish Success / Error Banners */}
      {lastPublish && (
        <div className="mb-6 p-4 rounded-2xl bg-emerald-950/50 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <strong>Published to GitHub!</strong> Vercel is rebuilding your live portfolio (~30–45s).{' '}
              <span className="font-mono text-emerald-300">Commit {lastPublish.sha.slice(0, 7)}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={lastPublish.commitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/10"
            >
              <span>View Commit</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              onClick={() => setLastPublish(null)}
              className="p-1 text-emerald-300 hover:text-white"
              aria-label="Dismiss publish banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {publishError && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-950/50 border border-rose-500/40 flex items-start justify-between gap-3 text-xs text-rose-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{publishError}</span>
          </div>
          <button
            onClick={() => setPublishError(null)}
            className="p-1 text-rose-300 hover:text-white"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Editor Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-6 p-1.5 rounded-2xl glass-panel border border-slate-800 w-fit">
        <button
          onClick={() => setActiveTab('projects')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'projects'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <FolderGit2 className="w-4 h-4" />
          <span>Projects ({projects.length})</span>
          {projectsDirty && <span className="w-2 h-2 rounded-full bg-amber-400" />}
        </button>

        <button
          onClick={() => setActiveTab('certificates')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'certificates'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Certificates ({certificates.length})</span>
          {(certsDirty || stagedCount > 0) && (
            <span className="w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('resume')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'resume'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'text-slate-400 hover:text-slate-200 border border-transparent'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Resume PDF</span>
          {resumePdfFile && <span className="w-2 h-2 rounded-full bg-amber-400" />}
        </button>
      </div>

      {/* ============ TAB 1: PROJECTS ============ */}
      {activeTab === 'projects' && (
        <div className="space-y-6">
          {/* Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              onClick={openNewProjectForm}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/40 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Project</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() =>
                  downloadTextFile('projects.json', JSON.stringify(projects, null, 2) + '\n')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-slate-700 hover:border-amber-400/40 text-slate-300 hover:text-amber-300 bg-slate-900/60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download projects.json</span>
              </button>

              <button
                onClick={publishProjects}
                disabled={!isConnected || isPublishing || !projectsDirty}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.25)] disabled:opacity-40 transition-all"
              >
                {isPublishing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{projectsDirty ? 'Save & Publish Live' : 'All Changes Published'}</span>
              </button>
            </div>
          </div>

          {/* Project Editor Modal/Panel */}
          {projectDraft && (
            <div className="glass-card rounded-3xl p-5 sm:p-7 border border-amber-500/40 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-100">
                  {editingProjectIndex === -1 ? 'Add New Project' : `Edit: ${projectDraft.title}`}
                </h3>
                <button
                  onClick={() => {
                    setProjectDraft(null);
                    setEditingProjectIndex(null);
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Project Title *
                  </label>
                  <input
                    type="text"
                    value={projectDraft.title}
                    onChange={(e) =>
                      setProjectDraft({
                        ...projectDraft,
                        title: e.target.value,
                      })
                    }
                    placeholder="e.g. Smart Attendance Tracker"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={projectDraft.tagline}
                    onChange={(e) => setProjectDraft({ ...projectDraft, tagline: e.target.value })}
                    placeholder="Short crisp subtitle"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Category</label>
                  <select
                    value={projectDraft.category}
                    onChange={(e) =>
                      setProjectDraft({
                        ...projectDraft,
                        category: e.target.value as ProjectItem['category'],
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  >
                    {PROJECT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Status</label>
                  <select
                    value={projectDraft.status}
                    onChange={(e) =>
                      setProjectDraft({
                        ...projectDraft,
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  >
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Icon</label>
                  <select
                    value={projectDraft.icon}
                    onChange={(e) => setProjectDraft({ ...projectDraft, icon: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  >
                    {PROJECT_ICONS.map((ic) => (
                      <option key={ic} value={ic}>
                        {ic}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Accent Color Gradient
                  </label>
                  <select
                    value={projectDraft.accentColor}
                    onChange={(e) =>
                      setProjectDraft({ ...projectDraft, accentColor: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  >
                    {ACCENT_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Short Description (shown on card)
                </label>
                <textarea
                  rows={2}
                  value={projectDraft.shortDescription}
                  onChange={(e) =>
                    setProjectDraft({ ...projectDraft, shortDescription: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Full Description (shown inside modal)
                </label>
                <textarea
                  rows={3}
                  value={projectDraft.fullDescription}
                  onChange={(e) =>
                    setProjectDraft({ ...projectDraft, fullDescription: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                />
              </div>

              {/* Technologies Chips */}
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Technologies (press Enter or click Add)
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && techInput.trim()) {
                        e.preventDefault();
                        setProjectDraft({
                          ...projectDraft,
                          technologies: [...projectDraft.technologies, techInput.trim()],
                        });
                        setTechInput('');
                      }
                    }}
                    placeholder="e.g. FastAPI, React, SQLite"
                    className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!techInput.trim()) return;
                      setProjectDraft({
                        ...projectDraft,
                        technologies: [...projectDraft.technologies, techInput.trim()],
                      });
                      setTechInput('');
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/35"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {projectDraft.technologies.map((tech, idx) => (
                    <span
                      key={`${tech}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-900 border border-slate-700 text-amber-300"
                    >
                      {tech}
                      <button
                        type="button"
                        onClick={() =>
                          setProjectDraft({
                            ...projectDraft,
                            technologies: projectDraft.technologies.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Features List */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-mono text-slate-300">Key Features</label>
                  <button
                    type="button"
                    onClick={() =>
                      setProjectDraft({
                        ...projectDraft,
                        features: [...projectDraft.features, ''],
                      })
                    }
                    className="text-[11px] font-mono text-amber-400 hover:text-amber-300"
                  >
                    + Add Feature
                  </button>
                </div>
                <div className="space-y-2">
                  {projectDraft.features.map((feat, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={feat}
                        onChange={(e) => {
                          const nextF = [...projectDraft.features];
                          nextF[idx] = e.target.value;
                          setProjectDraft({ ...projectDraft, features: nextF });
                        }}
                        placeholder={`Feature ${idx + 1}`}
                        className="flex-1 px-3 py-2 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setProjectDraft({
                            ...projectDraft,
                            features: projectDraft.features.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-400 border border-slate-800"
                        aria-label="Remove feature"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Architecture Highlights */}
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Architecture Highlights (one per line, optional)
                </label>
                <textarea
                  rows={2}
                  value={highlightText}
                  onChange={(e) => setHighlightText(e.target.value)}
                  placeholder="RESTful API endpoints structured with FastAPI"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                />
              </div>

              {/* Links & Visibility */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-mono text-slate-300">
                    GitHub Repo URL (optional)
                  </label>
                  <input
                    type="url"
                    value={projectDraft.githubUrl || ''}
                    onChange={(e) =>
                      setProjectDraft({ ...projectDraft, githubUrl: e.target.value })
                    }
                    placeholder="https://github.com/pradeeprosy/..."
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projectDraft.hasRepoConfigured}
                      onChange={(e) =>
                        setProjectDraft({ ...projectDraft, hasRepoConfigured: e.target.checked })
                      }
                      className="accent-amber-400"
                    />
                    <span>Show public GitHub button</span>
                  </label>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-mono text-slate-300">
                    Live Demo URL (optional)
                  </label>
                  <input
                    type="url"
                    value={projectDraft.liveUrl || ''}
                    onChange={(e) => setProjectDraft({ ...projectDraft, liveUrl: e.target.value })}
                    placeholder="https://your-project.vercel.app"
                    className="w-full px-3.5 py-2 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={projectDraft.hasLiveDemoConfigured}
                      onChange={(e) =>
                        setProjectDraft({
                          ...projectDraft,
                          hasLiveDemoConfigured: e.target.checked,
                        })
                      }
                      className="accent-amber-400"
                    />
                    <span>Show Live Demo button</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setProjectDraft(null);
                    setEditingProjectIndex(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProjectDraft}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950"
                >
                  Apply to Draft
                </button>
              </div>
            </div>
          )}

          {/* Projects List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((proj, idx) => (
              <div
                key={proj.id}
                className="glass-card rounded-2xl p-5 border border-slate-800 hover:border-amber-500/35 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-950/70 text-amber-300 border border-amber-500/30">
                      {proj.category} • {proj.status}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveProject(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded-lg text-slate-400 hover:text-amber-300 disabled:opacity-25"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => moveProject(idx, 1)}
                        disabled={idx === projects.length - 1}
                        className="p-1 rounded-lg text-slate-400 hover:text-amber-300 disabled:opacity-25"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-base font-bold text-slate-100">{proj.title}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{proj.shortDescription}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                  <span className="text-[10px] font-mono text-slate-500 truncate max-w-[160px]">
                    {proj.hasRepoConfigured ? 'Repo Public' : 'Repo Private/Pending'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditProjectForm(idx)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDeleteProject(idx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/30"
                      aria-label={`Delete ${proj.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============ TAB 2: CERTIFICATES ============ */}
      {activeTab === 'certificates' && (
        <div className="space-y-6">
          {/* Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              onClick={openNewCertForm}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/40 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Certificate</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {stagedCount > 0 && (
                <span className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono bg-amber-950/70 text-amber-300 border border-amber-500/30">
                  {stagedCount} file{stagedCount > 1 ? 's' : ''} ready to upload
                </span>
              )}
              <button
                onClick={() =>
                  downloadTextFile(
                    'certificates.json',
                    JSON.stringify(certificates, null, 2) + '\n'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-slate-700 hover:border-amber-400/40 text-slate-300 hover:text-amber-300 bg-slate-900/60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download certificates.json</span>
              </button>

              <button
                onClick={publishCertificates}
                disabled={!isConnected || isPublishing || (!certsDirty && stagedCount === 0)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.25)] disabled:opacity-40 transition-all"
              >
                {isPublishing ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {certsDirty || stagedCount > 0 ? 'Save & Publish Live' : 'All Changes Published'}
                </span>
              </button>
            </div>
          </div>

          {/* Certificate Form */}
          {certDraft && (
            <div className="glass-card rounded-3xl p-5 sm:p-7 border border-amber-500/40 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-100">
                  {editingCertIndex === -1
                    ? 'Add New Certificate'
                    : `Edit: ${certDraft.title}`}
                </h3>
                <button
                  onClick={() => {
                    setCertDraft(null);
                    setEditingCertIndex(null);
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Certificate Title *
                  </label>
                  <input
                    type="text"
                    value={certDraft.title}
                    onChange={(e) =>
                      setCertDraft({
                        ...certDraft,
                        title: e.target.value,
                      })
                    }
                    placeholder="e.g. AWS Cloud Practitioner"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Subtitle</label>
                  <input
                    type="text"
                    value={certDraft.subtitle}
                    onChange={(e) => setCertDraft({ ...certDraft, subtitle: e.target.value })}
                    placeholder="e.g. National Level Workshop"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Category</label>
                  <select
                    value={certDraft.category}
                    onChange={(e) =>
                      setCertDraft({
                        ...certDraft,
                        category: e.target.value as CertificateItem['category'],
                      })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  >
                    {CERT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Credential Type
                  </label>
                  <input
                    list="credential-types"
                    value={certDraft.credentialType}
                    onChange={(e) => setCertDraft({ ...certDraft, credentialType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                  <datalist id="credential-types">
                    {CREDENTIAL_TYPE_SUGGESTIONS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Issuing Organization *
                  </label>
                  <input
                    type="text"
                    value={certDraft.issuer}
                    onChange={(e) => setCertDraft({ ...certDraft, issuer: e.target.value })}
                    placeholder="e.g. C-DAC Bangalore"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Partner / Co-Organizer (optional)
                  </label>
                  <input
                    type="text"
                    value={certDraft.partner || ''}
                    onChange={(e) => setCertDraft({ ...certDraft, partner: e.target.value })}
                    placeholder="e.g. Powered by IBM"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Date Label (e.g. Jan 2027)
                  </label>
                  <input
                    type="text"
                    value={certDraft.dateLabel}
                    onChange={(e) => setCertDraft({ ...certDraft, dateLabel: e.target.value })}
                    placeholder="Jan 2027"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">
                    Credential ID (optional)
                  </label>
                  <input
                    type="text"
                    value={certDraft.credentialId || ''}
                    onChange={(e) => setCertDraft({ ...certDraft, credentialId: e.target.value })}
                    placeholder="e.g. CERT-2027-001"
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={certDraft.description}
                  onChange={(e) => setCertDraft({ ...certDraft, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                />
              </div>

              {/* File Upload Zone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-900/70 border border-dashed border-amber-500/40 space-y-2">
                  <div className="text-xs font-mono text-amber-300 font-semibold">
                    Certificate File (PDF or Image) *
                  </div>
                  <input
                    ref={certFileInputRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    onChange={(e) => handleCertFileSelected(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => certFileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload PDF / JPG / PNG</span>
                  </button>
                  {certDraft.fileUrl && (
                    <p className="text-[11px] font-mono text-emerald-300 truncate">
                      {certDraft.fileUrl}
                    </p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 space-y-2">
                  <div className="text-xs font-mono text-slate-300 font-semibold">
                    Preview Image (optional for PDFs)
                  </div>
                  <input
                    ref={certPreviewInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleCertPreviewSelected(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => certPreviewInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Thumbnail</span>
                  </button>
                  <p className="text-[10px] text-slate-500">
                    For images, this is set automatically. For PDFs, skipping this shows a clean PDF card.
                  </p>
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">
                  Tags (press Enter or Add)
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={certTagInput}
                    onChange={(e) => setCertTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && certTagInput.trim()) {
                        e.preventDefault();
                        setCertDraft({ ...certDraft, tags: [...certDraft.tags, certTagInput.trim()] });
                        setCertTagInput('');
                      }
                    }}
                    placeholder="e.g. Python, Cloud, Hackathon"
                    className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!certTagInput.trim()) return;
                      setCertDraft({ ...certDraft, tags: [...certDraft.tags, certTagInput.trim()] });
                      setCertTagInput('');
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/35"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {certDraft.tags.map((tag, idx) => (
                    <span
                      key={`${tag}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-900 border border-slate-700 text-amber-300"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          setCertDraft({
                            ...certDraft,
                            tags: certDraft.tags.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(certDraft.featured)}
                    onChange={(e) => setCertDraft({ ...certDraft, featured: e.target.checked })}
                    className="accent-amber-400"
                  />
                  <Star className="w-3.5 h-3.5 text-amber-400" />
                  <span>Mark as Featured credential</span>
                </label>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCertDraft(null);
                      setEditingCertIndex(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-medium border border-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCertDraft}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950"
                  >
                    Apply to Draft
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Certificates List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert, idx) => (
              <div
                key={cert.id}
                className="glass-card rounded-2xl p-4 border border-slate-800 hover:border-amber-500/35 flex gap-3.5 items-start"
              >
                <div className="w-20 h-16 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                  {cert.previewUrl ? (
                    <img
                      src={cert.previewUrl}
                      alt={cert.title}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <FileText className="w-6 h-6 text-amber-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-mono text-amber-400">
                      {cert.category} • {cert.dateLabel}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => moveCert(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-amber-300 disabled:opacity-25"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => moveCert(idx, 1)}
                        disabled={idx === certificates.length - 1}
                        className="p-1 text-slate-400 hover:text-amber-300 disabled:opacity-25"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <h4 className="text-sm font-bold text-slate-100 truncate">{cert.title}</h4>
                  <p className="text-[11px] text-slate-400 truncate">{cert.issuer}</p>

                  <div className="flex items-center gap-2 mt-2.5">
                    <button
                      onClick={() => openEditCertForm(idx)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleDeleteCert(idx)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-400 border border-slate-800"
                      aria-label={`Delete ${cert.title}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                    {cert.featured && (
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 ml-auto" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============ TAB 3: RESUME ============ */}
      {activeTab === 'resume' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 border border-amber-500/25 max-w-2xl space-y-5">
          <div>
            <h3 className="text-lg font-bold text-slate-100">Update Your Resume PDF</h3>
            <p className="text-xs text-slate-400 mt-1">
              Upload your latest resume PDF directly from your computer or phone. It replaces{' '}
              <code className="text-amber-300 font-mono">
                public/documents/Pradeep_Kumar_S_Resume.pdf
              </code>{' '}
              and auto-deploys on Vercel.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-dashed border-amber-500/40 space-y-3">
            <label className="block text-xs font-mono text-amber-300 font-semibold">
              1. Resume PDF File *
            </label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setResumePdfFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border file:border-amber-500/40 file:text-xs file:font-semibold file:bg-amber-500/15 file:text-amber-300 hover:file:bg-amber-500/25"
            />
            {resumePdfFile && (
              <p className="text-xs font-mono text-emerald-300">
                Selected: {resumePdfFile.name} ({Math.round(resumePdfFile.size / 1024)} KB)
              </p>
            )}
          </div>

          <div className="p-5 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 space-y-3">
            <label className="block text-xs font-mono text-slate-300 font-semibold">
              2. Preview Screenshot (optional JPG/PNG)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => setResumePreviewFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border file:border-slate-600 file:text-xs file:font-medium file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
            />
            {resumePreviewFile && (
              <p className="text-xs font-mono text-emerald-300">
                Selected: {resumePreviewFile.name} ({Math.round(resumePreviewFile.size / 1024)} KB)
              </p>
            )}
          </div>

          <button
            onClick={publishResume}
            disabled={!isConnected || isPublishing || !resumePdfFile}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.25)] disabled:opacity-40 transition-all"
          >
            {isPublishing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>Publish Updated Resume Live</span>
          </button>
        </div>
      )}
    </div>
  );
};
