/**
 * GitHub Atomic Publisher Utility
 * -------------------------------
 * Allows Pradeep to add/edit/delete projects, certificates, and resume files
 * straight from the browser via `/#/admin` using his own Fine-Grained GitHub PAT.
 *
 * Security:
 * - Zero secrets are stored in source code or build bundles.
 * - The PAT is stored only in the user's browser `localStorage` and sent only to api.github.com.
 * - Users can disconnect & clear the token from localStorage at any time.
 */

export interface GithubRepoConfig {
  owner: string;
  repo: string;
  branch: string;
}

export const DEFAULT_REPO_CONFIG: GithubRepoConfig = {
  owner: 'pradeeprosy',
  repo: 'futuristic-portfolio-for-Pradeep-Kumar-S',
  branch: 'main',
};

export const GITHUB_TOKEN_STORAGE_KEY = 'pradeep_admin_gh_pat';

export interface CommitFileEntry {
  path: string;
  content: string;
  encoding: 'utf-8' | 'base64';
}

export interface PublishResult {
  sha: string;
  commitUrl: string;
}

function getHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export function getSavedToken(): string {
  try {
    return localStorage.getItem(GITHUB_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveToken(token: string): void {
  try {
    localStorage.setItem(GITHUB_TOKEN_STORAGE_KEY, token.trim());
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedToken(): void {
  try {
    localStorage.removeItem(GITHUB_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function verifyGithubToken(
  token: string,
  config: GithubRepoConfig = DEFAULT_REPO_CONFIG
): Promise<{ login: string; repoFullName: string; canPush: boolean }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('Please paste a GitHub Personal Access Token.');
  }

  const repoRes = await fetch(
    `https://api.github.com/repos/${config.owner}/${config.repo}`,
    { headers: getHeaders(cleanToken) }
  );

  if (repoRes.status === 401) {
    throw new Error('Invalid or expired GitHub token. Please generate a new token.');
  }
  if (repoRes.status === 404) {
    throw new Error(
      `Repository "${config.owner}/${config.repo}" not found or this token does not have access to it.`
    );
  }
  if (!repoRes.ok) {
    const errText = await repoRes.text().catch(() => '');
    throw new Error(`GitHub check failed (${repoRes.status}). ${errText}`);
  }

  const repoData = (await repoRes.json()) as {
    full_name: string;
    permissions?: { push?: boolean };
  };

  let login = config.owner;
  const userRes = await fetch('https://api.github.com/user', {
    headers: getHeaders(cleanToken),
  });
  if (userRes.ok) {
    const userData = (await userRes.json()) as { login?: string };
    if (userData.login) login = userData.login;
  }

  const canPush = repoData.permissions?.push !== false;
  if (!canPush) {
    throw new Error(
      'This token has read-only access. Enable "Contents: Read and write" on this repository.'
    );
  }

  return {
    login,
    repoFullName: repoData.full_name,
    canPush,
  };
}

function decodeBase64Utf8(base64Str: string): string {
  const clean = base64Str.replace(/\n/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8').decode(bytes);
}

export async function fetchRepoJsonFile<T>(
  token: string,
  filePath: string,
  config: GithubRepoConfig = DEFAULT_REPO_CONFIG
): Promise<T> {
  const res = await fetch(
    `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${filePath}?ref=${encodeURIComponent(
      config.branch
    )}`,
    { headers: getHeaders(token), cache: 'no-store' }
  );

  if (!res.ok) {
    throw new Error(`Could not load ${filePath} from GitHub (${res.status}).`);
  }

  const data = (await res.json()) as { content?: string; encoding?: string };
  if (!data.content) {
    throw new Error(`File ${filePath} returned empty content.`);
  }

  const jsonText = decodeBase64Utf8(data.content);
  return JSON.parse(jsonText) as T;
}

async function formatGithubWriteError(res: Response, action: string): Promise<string> {
  const errText = await res.text().catch(() => '');
  if (res.status === 403 && errText.includes('Resource not accessible by personal access token')) {
    return (
      `Permission denied while trying to ${action} (403). Your GitHub token does not have write access. ` +
      `Go to GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens, ` +
      `open your token, change Repository permissions → "Contents" to "Read and write", and click "Update token". ` +
      `(No need to re-paste the token!)`
    );
  }
  return `Failed to ${action} (${res.status}). ${errText}`;
}

/**
 * Commits 1 or more text/binary files atomically to GitHub using the Git Data API,
 * triggering a single clean Vercel deployment.
 */
export async function commitFilesAtomically(
  token: string,
  commitMessage: string,
  files: CommitFileEntry[],
  config: GithubRepoConfig = DEFAULT_REPO_CONFIG
): Promise<PublishResult> {
  if (files.length === 0) {
    throw new Error('No files to commit.');
  }

  const base = `https://api.github.com/repos/${config.owner}/${config.repo}`;
  const headers = getHeaders(token);

  // 1. Get latest commit SHA on branch
  const refRes = await fetch(
    `${base}/git/ref/heads/${encodeURIComponent(config.branch)}`,
    { headers, cache: 'no-store' }
  );
  if (!refRes.ok) {
    throw new Error(`Failed to read branch "${config.branch}" (${refRes.status}).`);
  }
  const refData = (await refRes.json()) as { object: { sha: string } };
  const parentSha = refData.object.sha;

  // 2. Get base tree SHA from latest commit
  const commitRes = await fetch(`${base}/git/commits/${parentSha}`, {
    headers,
    cache: 'no-store',
  });
  if (!commitRes.ok) {
    throw new Error(`Failed to read latest commit (${commitRes.status}).`);
  }
  const commitData = (await commitRes.json()) as { tree: { sha: string } };
  const baseTreeSha = commitData.tree.sha;

  // 3. Create blobs for each file
  const treeItems: Array<{
    path: string;
    mode: '100644';
    type: 'blob';
    sha: string;
  }> = [];

  for (const file of files) {
    const blobRes = await fetch(`${base}/git/blobs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        content: file.content,
        encoding: file.encoding,
      }),
    });
    if (!blobRes.ok) {
      throw new Error(await formatGithubWriteError(blobRes, `upload ${file.path}`));
    }
    const blobData = (await blobRes.json()) as { sha: string };
    treeItems.push({
      path: file.path.replace(/^\/+/, ''),
      mode: '100644',
      type: 'blob',
      sha: blobData.sha,
    });
  }

  // 4. Create new tree
  const treeRes = await fetch(`${base}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeItems,
    }),
  });
  if (!treeRes.ok) {
    throw new Error(await formatGithubWriteError(treeRes, 'create Git tree'));
  }
  const treeData = (await treeRes.json()) as { sha: string };

  // 5. Create commit
  const newCommitRes = await fetch(`${base}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: commitMessage,
      tree: treeData.sha,
      parents: [parentSha],
    }),
  });
  if (!newCommitRes.ok) {
    throw new Error(await formatGithubWriteError(newCommitRes, 'create commit'));
  }
  const newCommitData = (await newCommitRes.json()) as { sha: string; html_url?: string };

  // 6. Fast-forward branch ref
  const updateRefRes = await fetch(
    `${base}/git/refs/heads/${encodeURIComponent(config.branch)}`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        sha: newCommitData.sha,
        force: false,
      }),
    }
  );
  if (!updateRefRes.ok) {
    throw new Error(
      await formatGithubWriteError(updateRefRes, `update branch "${config.branch}"`)
    );
  }

  return {
    sha: newCommitData.sha,
    commitUrl:
      newCommitData.html_url ||
      `https://github.com/${config.owner}/${config.repo}/commit/${newCommitData.sha}`,
  };
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
