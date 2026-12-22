import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import {
  clearSavedVault,
  createEncryptedVault,
  getSavedVault,
  saveSessionToken,
  unlockEncryptedVault,
  type EncryptedVault,
} from '../utils/adminAuth';
import { DEFAULT_REPO_CONFIG, verifyGithubToken } from '../utils/githubPublisher';
import { soundFx } from '../utils/soundEffects';

interface AdminLoginGateProps {
  onAuthenticated: (token: string, githubLogin: string, adminUsername: string) => void;
  onReturnHome: () => void;
  onShowToast: (msg: string) => void;
}

type AuthMode = 'vault_login' | 'setup_vault' | 'token_only';

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 15;

export const AdminLoginGate: React.FC<AdminLoginGateProps> = ({
  onAuthenticated,
  onReturnHome,
  onShowToast,
}) => {
  const [vault, setVault] = useState<EncryptedVault | null>(() => getSavedVault());
  const [mode, setMode] = useState<AuthMode>(() => (getSavedVault() ? 'vault_login' : 'setup_vault'));

  const [username, setUsername] = useState(() => getSavedVault()?.username || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [tokenInput, setTokenInput] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Brute-force cooldown state
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);

  useEffect(() => {
    if (lockoutRemaining <= 0) return;
    const timer = window.setTimeout(() => {
      setLockoutRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [lockoutRemaining]);

  const registerFailure = (message: string) => {
    const next = failedAttempts + 1;
    setFailedAttempts(next);
    if (next >= MAX_ATTEMPTS) {
      setLockoutRemaining(LOCKOUT_SECONDS);
      setFailedAttempts(0);
      setError(`Too many failed attempts. Try again in ${LOCKOUT_SECONDS}s.`);
    } else {
      setError(message);
    }
  };

  // Mode 1: Unlock encrypted vault with Username + Password
  const handleVaultLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;
    setError(null);
    setIsLoading(true);
    try {
      const unlocked = await unlockEncryptedVault(username, password);
      const info = await verifyGithubToken(unlocked.token, DEFAULT_REPO_CONFIG);
      saveSessionToken(unlocked.token);
      setFailedAttempts(0);
      soundFx.playGoldSuccess();
      onAuthenticated(unlocked.token, info.login, unlocked.username);
    } catch (err) {
      registerFailure(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Mode 2: First-time setup (Username + Password + GitHub Token -> AES-GCM Encrypted Vault)
  const handleSetupVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;
    setError(null);

    if (username.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!tokenInput.trim()) {
      setError('Please paste your GitHub Fine-Grained Token.');
      return;
    }

    setIsLoading(true);
    try {
      const info = await verifyGithubToken(tokenInput, DEFAULT_REPO_CONFIG);
      const created = await createEncryptedVault(username, password, tokenInput);
      saveSessionToken(tokenInput);
      setVault(created);
      soundFx.playGoldSuccess();
      onShowToast('Encrypted admin login saved on this device!');
      onAuthenticated(tokenInput.trim(), info.login, created.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set up admin login.');
    } finally {
      setIsLoading(false);
    }
  };

  // Mode 3: One-time session login using GitHub Token only
  const handleTokenLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;
    setError(null);
    if (!tokenInput.trim()) {
      setError('Please paste your GitHub Personal Access Token.');
      return;
    }

    setIsLoading(true);
    try {
      const info = await verifyGithubToken(tokenInput, DEFAULT_REPO_CONFIG);
      saveSessionToken(tokenInput);
      soundFx.playGoldSuccess();
      onAuthenticated(tokenInput.trim(), info.login, info.login);
    } catch (err) {
      registerFailure(err instanceof Error ? err.message : 'Token verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetVault = () => {
    if (
      !window.confirm(
        'Remove the saved admin login from this browser? You will need your GitHub token to set it up again.'
      )
    ) {
      return;
    }
    clearSavedVault();
    setVault(null);
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setTokenInput('');
    setError(null);
    setMode('setup_vault');
    onShowToast('Saved login cleared from this browser.');
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-10">
      {/* Return Home Top-Left */}
      <div className="w-full max-w-md mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onReturnHome}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-slate-700 hover:border-amber-400/50 text-slate-300 hover:text-amber-300 bg-slate-900/70 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Portfolio</span>
        </button>

        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-400/90 px-2.5 py-1 rounded-full bg-amber-950/50 border border-amber-500/25">
          <Lock className="w-3 h-3" />
          <span>Admin Only</span>
        </span>
      </div>

      {/* Main Login Card */}
      <div className="w-full max-w-md glass-card rounded-3xl p-6 sm:p-8 border border-amber-500/35 shadow-[0_0_55px_rgba(255,184,0,0.16)]">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-yellow-400 to-orange-500 p-[2px] shadow-[0_0_25px_rgba(255,184,0,0.35)] mb-4">
            <div className="w-full h-full bg-[#07080d] rounded-[14px] flex items-center justify-center">
              <Crown className="w-7 h-7 text-amber-400" />
            </div>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-100">
            Admin <span className="bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">Login</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Sign in to manage projects, certificates &amp; resume
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-950/80 border border-slate-800 mb-5">
          {vault ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('vault_login');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'vault_login'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Password Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('token_only');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'token_only'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                GitHub Token
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('setup_vault');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'setup_vault'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                Create Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('token_only');
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all ${
                  mode === 'token_only'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                One-Time Token
              </button>
            </>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* FORM 1: VAULT PASSWORD LOGIN */}
        {mode === 'vault_login' && vault && (
          <form onSubmit={handleVaultLogin} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-xs font-mono text-slate-300 mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-mono text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || lockoutRemaining > 0}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.3)] disabled:opacity-45 transition-all"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Unlocking &amp; Verifying...</span>
                </>
              ) : lockoutRemaining > 0 ? (
                <span>Locked ({lockoutRemaining}s)</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Sign In to Studio</span>
                </>
              )}
            </button>

            <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-mono">AES-256 encrypted vault</span>
              <button
                type="button"
                onClick={handleResetVault}
                className="inline-flex items-center gap-1 text-rose-400 hover:text-rose-300"
              >
                <Trash2 className="w-3 h-3" />
                <span>Reset / Forgot</span>
              </button>
            </div>
          </form>
        )}

        {/* FORM 2: FIRST-TIME SETUP (ENCRYPTED USERNAME + PASSWORD + TOKEN) */}
        {mode === 'setup_vault' && (
          <form onSubmit={handleSetupVault} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
              Create your private username &amp; password for this device. Your GitHub token is encrypted with <strong className="text-amber-300">AES-256-GCM</strong> so you never need to paste it again here.
            </div>

            <div>
              <label htmlFor="setup-username" className="block text-xs font-mono text-slate-300 mb-1">
                Admin Username
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="setup-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. pradeep"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="setup-password" className="block text-xs font-mono text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="setup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    required
                    className="w-full pl-3.5 pr-9 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="setup-confirm" className="block text-xs font-mono text-slate-300 mb-1">
                  Confirm Password
                </label>
                <input
                  id="setup-confirm"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="setup-token" className="text-xs font-mono text-slate-300">
                  GitHub Token (one-time)
                </label>
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-mono text-amber-400 hover:text-yellow-300 inline-flex items-center gap-0.5"
                >
                  Create Token <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="setup-token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="off"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="github_pat_..."
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-xs font-mono bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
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
              <p className="text-[10px] text-slate-500 mt-1">
                Scope: <strong>{DEFAULT_REPO_CONFIG.repo}</strong> → Contents: <strong>Read &amp; write</strong>
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading || lockoutRemaining > 0}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.3)] disabled:opacity-45 transition-all"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Encrypting &amp; Verifying...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Create Login &amp; Sign In</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* FORM 3: ONE-TIME TOKEN LOGIN (NOT SAVED TO LOCALSTORAGE) */}
        {mode === 'token_only' && (
          <form onSubmit={handleTokenLogin} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
              Ideal for shared computers. Token is kept only for this browser tab session and automatically cleared when closed.
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="otp-token" className="text-xs font-mono text-slate-300">
                  GitHub Personal Access Token
                </label>
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-mono text-amber-400 hover:text-yellow-300 inline-flex items-center gap-0.5"
                >
                  Generate <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="otp-token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="off"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="github_pat_..."
                  required
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl text-xs font-mono bg-slate-950 border border-slate-700 focus:border-amber-400 focus:outline-none text-slate-100 placeholder-slate-500"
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
            </div>

            <button
              type="submit"
              disabled={isLoading || lockoutRemaining > 0}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.3)] disabled:opacity-45 transition-all"
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Verifying with GitHub...</span>
                </>
              ) : lockoutRemaining > 0 ? (
                <span>Locked ({lockoutRemaining}s)</span>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Verify &amp; Enter Studio</span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Footer Honesty Notice */}
        <p className="mt-6 pt-4 border-t border-slate-800/80 text-center text-[10px] font-mono text-slate-500 leading-relaxed">
          Public visitors never see this login screen.<br />
          Verified directly against GitHub API • Zero hardcoded secrets.
        </p>
      </div>
    </div>
  );
};
