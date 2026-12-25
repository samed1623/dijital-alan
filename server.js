import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, 'dist');

const app = express();
const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.get('/healthz', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

const GH_SEGMENT_RE = /^[a-zA-Z0-9._-]{1,100}$/;
const GH_BRANCH_RE = /^[a-zA-Z0-9._/-]{1,80}$/;
const MAX_GH_ZIP_BYTES = 15 * 1024 * 1024; // 15 MB cap

async function fetchCodeloadZip(owner, repo, branch) {
  const encodedBranch = branch
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/');
  const url = `https://codeload.github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zip/refs/heads/${encodedBranch}`;
  return fetch(url, {
    headers: { 'User-Agent': 'SamedHub-Importer/1.0' },
    signal: AbortSignal.timeout(20000)
  });
}

app.get('/api/github-zip', async (req, res) => {
  const owner = String(req.query.owner || '').trim();
  const repo = String(req.query.repo || '').trim();
  const requestedBranch = String(req.query.branch || '').trim();

  if (!GH_SEGMENT_RE.test(owner) || !GH_SEGMENT_RE.test(repo)) {
    res.status(400).json({ error: 'Geçersiz GitHub kullanıcı veya repo adı.' });
    return;
  }
  if (
    requestedBranch &&
    (!GH_BRANCH_RE.test(requestedBranch) || requestedBranch.includes('..'))
  ) {
    res.status(400).json({ error: 'Geçersiz dal (branch) adı.' });
    return;
  }

  try {
    const branchesToTry = requestedBranch ? [requestedBranch] : ['main', 'master'];
    let upstream = null;
    let resolvedBranch = branchesToTry[0];

    for (const br of branchesToTry) {
      const attempt = await fetchCodeloadZip(owner, repo, br);
      if (attempt.ok) {
        upstream = attempt;
        resolvedBranch = br;
        break;
      }
      if (attempt.status !== 404) {
        upstream = attempt;
        resolvedBranch = br;
        break;
      }
    }

    // Fallback: ask GitHub API for non-standard default branch (e.g., dev, v2)
    if (!upstream || upstream.status === 404) {
      if (!requestedBranch) {
        try {
          const metaRes = await fetch(
            `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
            {
              headers: {
                Accept: 'application/vnd.github+json',
                'User-Agent': 'SamedHub-Importer/1.0'
              },
              signal: AbortSignal.timeout(8000)
            }
          );
          if (metaRes.ok) {
            const meta = await metaRes.json();
            if (
              meta &&
              typeof meta.default_branch === 'string' &&
              GH_BRANCH_RE.test(meta.default_branch) &&
              !branchesToTry.includes(meta.default_branch)
            ) {
              const attempt = await fetchCodeloadZip(owner, repo, meta.default_branch);
              if (attempt.ok) {
                upstream = attempt;
                resolvedBranch = meta.default_branch;
              }
            }
          }
        } catch {
          // ignore fallback error
        }
      }
    }

    if (!upstream || !upstream.ok || !upstream.body) {
      const status = upstream ? upstream.status : 404;
      res.status(status === 404 ? 404 : 502).json({
        error:
          status === 404
            ? 'Repo veya dal bulunamadı (yalnızca herkese açık GitHub repoları çekilebilir).'
            : `GitHub arşivi indirilemedi (${status}).`
      });
      return;
    }

    const reader = upstream.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_GH_ZIP_BYTES) {
          reader.cancel().catch(() => {});
          res.status(413).json({
            error: 'GitHub reposu 15MB arşiv sınırını aştı.'
          });
          return;
        }
        chunks.push(Buffer.from(value));
      }
    }

    const zipBuf = Buffer.concat(chunks, total);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('X-GitHub-Branch', resolvedBranch);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(zipBuf);
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error
          ? `GitHub bağlantısı başarısız: ${err.message}`
          : 'GitHub arşivi indirilemedi.'
    });
  }
});

app.use(express.static(distDir, { maxAge: '1h', index: false }));

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`SamedHub server listening on http://localhost:${port}`);
});
