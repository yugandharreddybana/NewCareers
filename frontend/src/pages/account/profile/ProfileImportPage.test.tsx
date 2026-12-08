import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProfileImportPage from './ProfileImportPage';
import type { ImportStartResponse } from '../../../types/profileData';

const { importEditorCv, applyImport, discardImport } = vi.hoisted(() => ({
  importEditorCv: vi.fn(),
  applyImport: vi.fn(),
  discardImport: vi.fn(),
}));

vi.mock('../../../services/api', () => ({
  profileApi: { importEditorCv, applyImport, discardImport },
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const parsed: ImportStartResponse = {
  jobId: 'job-1',
  readWith: 'ai',
  profile: {
    basics: { name: 'Ada Lovelace' },
    skills: [],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
    languages: [],
    publications: [],
    references: [],
    leftOut: [],
    levels: null,
  },
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/account/profile/import']}>
      <Routes>
        <Route path="/account/profile/import" element={<ProfileImportPage />} />
        <Route path="/account/profile" element={<div>profile-editor-route</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProfileImportPage requests', () => {
  beforeEach(() => {
    importEditorCv.mockReset();
    applyImport.mockReset();
    discardImport.mockReset();
  });

  it('sends one parse request and one apply request even on double click', async () => {
    let resolveParse: (v: ImportStartResponse) => void = () => {};
    importEditorCv.mockReturnValue(
      new Promise<ImportStartResponse>((resolve) => {
        resolveParse = resolve;
      }),
    );
    applyImport.mockResolvedValue({});

    renderPage();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(['cv'], 'cv.txt', { type: 'text/plain' })] },
    });

    const read = screen.getByRole('button', { name: /Read my resume/ });
    fireEvent.click(read);
    fireEvent.click(read);
    expect(importEditorCv).toHaveBeenCalledTimes(1);

    resolveParse(parsed);
    await waitFor(() => expect(screen.getByText('Review extracted profile')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Replace my profile/ }));
    const confirm = screen.getByRole('button', { name: 'Replace' });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(applyImport).toHaveBeenCalledTimes(1);
    expect(applyImport).toHaveBeenCalledWith('job-1', expect.objectContaining({ mode: 'replace' }));
    await waitFor(() => expect(screen.getByText('profile-editor-route')).toBeInTheDocument());
  });
});
