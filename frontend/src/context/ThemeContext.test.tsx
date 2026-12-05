import { act, render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeContext';

const store = new Map<string, string>();

const localStorageMock = {
  getItem: vi.fn((key: string) => store.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => {
    store.set(key, value);
  }),
  removeItem: vi.fn((key: string) => {
    store.delete(key);
  }),
  clear: vi.fn(() => {
    store.clear();
  }),
  get length() {
    return store.size;
  },
  key: vi.fn((index: number) => Array.from(store.keys())[index] ?? null),
};

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: localStorageMock,
});

function ThemeProbe({
  onReady,
}: {
  onReady: (api: ReturnType<typeof useTheme>) => void;
}) {
  const api = useTheme();
  onReady(api);
  return <div data-theme={api.theme}>{api.theme}</div>;
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.theme;
  });

  it('applies stored light preference and clears dark class', async () => {
    store.set('NewCareers-theme', 'light');
    document.documentElement.classList.add('dark');

    render(
      <ThemeProvider>
        <div>content</div>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(store.get('NewCareers-theme')).toBe('light');
  });

  it('applies stored dark preference', async () => {
    store.set('NewCareers-theme', 'dark');

    render(
      <ThemeProvider>
        <div>content</div>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(store.get('NewCareers-theme')).toBe('dark');
  });

  it('toggles theme and persists the choice', async () => {
    store.set('NewCareers-theme', 'light');
    let api: ReturnType<typeof useTheme> | null = null;

    render(
      <ThemeProvider>
        <ThemeProbe onReady={(value) => { api = value; }} />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(api).not.toBeNull();
      expect(document.documentElement.dataset.theme).toBe('light');
    });

    act(() => {
      api!.toggleTheme();
    });

    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(store.get('NewCareers-theme')).toBe('dark');
  });
});
