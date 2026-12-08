import { describe, expect, it, vi, beforeEach } from 'vitest';

/**
 * Mirrors ProfileEditor persist conflict handling:
 * on 409, adopt server version only and retry with the local draft — never replace draft.
 */
async function persistWithConflictRetry(opts: {
  getVersion: () => number;
  setVersion: (v: number) => void;
  getDraft: () => string;
  save: (draft: string, version: number) => Promise<{ version: number }>;
  reload: () => Promise<{ version: number; data: string }>;
}): Promise<{ saved: boolean; draft: string }> {
  const draft = opts.getDraft();
  let version = opts.getVersion();
  let attempt = 0;
  while (attempt < 2) {
    try {
      const saved = await opts.save(draft, version);
      opts.setVersion(saved.version);
      return { saved: true, draft };
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 409 && attempt === 0) {
        const reloaded = await opts.reload();
        opts.setVersion(reloaded.version);
        version = reloaded.version;
        attempt += 1;
        continue;
      }
      return { saved: false, draft };
    }
  }
  return { saved: false, draft };
}

describe('profile persist conflict handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retries once with refreshed version and keeps the local draft', async () => {
    let version = 1;
    const draft = 'user typed this';
    const save = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('conflict'), { response: { status: 409 } }))
      .mockResolvedValueOnce({ version: 3 });
    const reload = vi.fn().mockResolvedValue({ version: 2, data: 'server copy' });

    const result = await persistWithConflictRetry({
      getVersion: () => version,
      setVersion: (v) => {
        version = v;
      },
      getDraft: () => draft,
      save,
      reload,
    });

    expect(reload).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenNthCalledWith(1, 'user typed this', 1);
    expect(save).toHaveBeenNthCalledWith(2, 'user typed this', 2);
    expect(result).toEqual({ saved: true, draft: 'user typed this' });
    expect(version).toBe(3);
  });

  it('preserves draft when retry still fails', async () => {
    let version = 1;
    const draft = 'still here';
    const save = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('conflict'), { response: { status: 409 } }));
    const reload = vi.fn().mockResolvedValue({ version: 9, data: 'other' });

    const result = await persistWithConflictRetry({
      getVersion: () => version,
      setVersion: (v) => {
        version = v;
      },
      getDraft: () => draft,
      save,
      reload,
    });

    expect(result).toEqual({ saved: false, draft: 'still here' });
  });
});
