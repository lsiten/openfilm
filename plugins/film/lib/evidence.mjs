import { createHash } from 'node:crypto';
import { createReadStream, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, sep } from 'node:path';

/** @typedef {{severity: 'error' | 'warning', kind: string, message: string, from?: number, to?: number}} Diagnostic */
/** @typedef {{at: number | null, range: number[] | null, count?: number, fps?: number, ranges?: number[][], moments?: (number | number[])[]}} Request */
/** @typedef {{times?: number[], range?: number[], ranges?: number[][], fps?: number | null, fpsExact?: string, frames?: number, width: number, height: number, duration: number | null}} Actual */

/** A lexical relative path. @param {string} root @param {string} file */
function evidencePath(root, file) {
  const name = relative(root, file);
  return !name || isAbsolute(name) || name === '..' || name.startsWith(`..${sep}`) ? null : name.split(sep).join('/');
}

/** @param {string} file */
export function evidenceRevision(file) {
  try {
    const st = statSync(file, { bigint: true });
    return st.isFile() ? `${st.dev}:${st.ino}:${st.size}:${st.mtimeNs}:${st.ctimeNs}` : null;
  } catch { return null; }
}

/** @param {string} file */
async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

/** Track local bytes read by an opt-in look/render. @param {'look' | 'render'} kind @param {string} root @param {string} source @param {Request} requested */
export function evidence(kind, root, source, requested) {
  /** @type {Map<string, {file: string, present: boolean, revision: string | null}>} */
  const inputs = new Map();
  /** @type {Diagnostic[]} */
  const diagnostics = [];
  const name = evidencePath(root, source);
  if (!name) diagnostics.push({ severity: 'error', kind: 'source', message: 'Source is outside the project' });

  /** @param {string} file @param {boolean} [present] @param {string} [expected] */
  function remember(file, present = true, expected = undefined) {
    const path = evidencePath(root, file);
    if (!path) {
      if (relative(root, file)) diagnostics.push({ severity: 'error', kind: 'dependency', message: 'Input is outside the project' });
      return;
    }
    const previous = inputs.get(path);
    if (previous) {
      if (previous.present !== present || (expected !== undefined && (previous.revision ?? '') !== expected)) {
        diagnostics.push({ severity: 'error', kind: 'unstable-file', message: 'Input changed between reads: ' + path });
      }
      return;
    }
    const before = present ? (expected ?? evidenceRevision(file)) : null;
    if (present && !before) {
      try { if (statSync(file).isDirectory()) return; } catch { /* report a missing input below */ }
      diagnostics.push({ severity: 'error', kind: 'dependency', message: 'Unavailable input: ' + path });
    }
    inputs.set(path, { file, present, revision: before });
  }

  remember(source);
  return {
    remember,
    /** @param {{actual: Actual | null, files: string[], diagnostics?: Diagnostic[], seek?: {performed: boolean, passed: boolean | null}}} state */
    async finish(state) {
      const artifacts = [];
      const artifactHashes = Object.create(null);
      const dependencies = [];
      const realRoot = realpathSync(root);
      /** @param {string} file @param {string} path @param {string | null} before */
      const stableDigest = async (file, path, before) => {
        let digest;
        try {
          if (before && evidencePath(realRoot, realpathSync(file)) && before === evidenceRevision(file)) digest = await sha256(file);
        } catch { /* Replaced, removed, or no longer readable. */ }
        if (digest && before === evidenceRevision(file)) return digest;
        diagnostics.push({ severity: 'error', kind: 'unstable-file', message: `Could not establish stable project bytes for ${path}` });
        return undefined;
      };
      for (const [path, input] of [...inputs].sort(([a], [b]) => a.localeCompare(b))) {
        if (!input.present && evidenceRevision(input.file)) {
          diagnostics.push({ severity: 'error', kind: 'unstable-file', message: `Previously unavailable dependency appeared: ${path}` });
        }
        const digest = input.present ? await stableDigest(input.file, path, input.revision) : undefined;
        dependencies.push({ path, present: input.present, ...(digest ? { sha256: digest } : {}) });
      }
      for (const file of state.files) {
        const path = evidencePath(root, file);
        if (!path) {
          diagnostics.push({ severity: 'error', kind: 'artifact', message: 'Artifact is outside the project' });
          continue;
        }
        const digest = await stableDigest(file, path, evidenceRevision(file));
        if (digest) { artifacts.push(path); artifactHashes[path] = digest; }
      }
      return {
        version: 1, kind, source: name, artifacts, artifactHashes, requested, actual: state.actual,
        ...(state.seek ? { seek: state.seek } : {}), dependencies,
        diagnostics: [...new Map([...(state.diagnostics ?? []), ...diagnostics].map((diagnostic) =>
          [JSON.stringify(diagnostic), diagnostic])).values()],
      };
    },
  };
}
