import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileEditor } from './ProfileEditor';
import { emptyProfileData, type ProfileEditorResponse } from '../../../types/profileData';
import { profileApi } from '../../../services/api';

vi.mock('../../../services/api', () => ({
  profileApi: {
    getEditor: vi.fn(),
    saveEditor: vi.fn(),
  },
}));

vi.mock('react-hot-toast', () => ({
  default: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function makeEditor(version: number, overrides?: Partial<ProfileEditorResponse>): ProfileEditorResponse {
  const base = emptyProfileData();
  base.basics.name = 'Alex Morgan';
  base.basics.email = 'alex@example.com';
  base.basics.phoneCountryCode = '+353';
  base.basics.phoneNumber = '871234567';
  return {
    data: base,
    sectionOrder: ['basics', 'summary', 'skills', 'experience'],
    version,
    ...overrides,
  };
}

describe('ProfileEditor optimistic locking & concurrency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('increments version across sequential section saves with zero 409s', async () => {
    let serverVersion = 1;
    const sentVersions: Array<number | undefined> = [];

    vi.mocked(profileApi.getEditor).mockResolvedValue(makeEditor(serverVersion));
    vi.mocked(profileApi.saveEditor).mockImplementation(async (body, ifMatch) => {
      sentVersions.push(ifMatch);
      if (ifMatch !== serverVersion) {
        throw Object.assign(new Error('conflict'), { response: { status: 409 } });
      }
      serverVersion += 1;
      return makeEditor(serverVersion, { data: (body as { data: ProfileEditorResponse['data'] }).data });
    });

    render(
      <MemoryRouter initialEntries={['/account/profile?section=basics']}>
        <Routes>
          <Route path="/account/profile" element={<ProfileEditor />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument());

    // Save Section A (basics)
    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: 'Alex M.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(sentVersions).toEqual([1]));

    // Navigate to Section B (summary) and save
    fireEvent.click(screen.getByText('Headline and summary'));
    await waitFor(() => expect(screen.getByLabelText(/^Headline\b/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/^Headline\b/i), { target: { value: 'Staff Engineer' } });
    fireEvent.click(screen.getByRole('button', { name: /^(Save|Saved)$/i }));
    await waitFor(() => expect(sentVersions).toEqual([1, 2]));

    // Navigate back to Section A (basics) and save again
    fireEvent.click(screen.getByText('Basics'));
    await waitFor(() => expect(screen.getByLabelText(/City/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/City/i), { target: { value: 'Dublin' } });
    fireEvent.click(screen.getByRole('button', { name: /^(Save|Saved)$/i }));
    await waitFor(() => expect(sentVersions).toEqual([1, 2, 3]));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('serializes rapid saves so two requests never send the same version', async () => {
    let serverVersion = 10;
    const sentVersions: Array<number | undefined> = [];

    vi.mocked(profileApi.getEditor).mockResolvedValue(makeEditor(serverVersion));
    vi.mocked(profileApi.saveEditor).mockImplementation(async (body, ifMatch) => {
      sentVersions.push(ifMatch);
      await new Promise((r) => setTimeout(r, 20));
      serverVersion += 1;
      return makeEditor(serverVersion, { data: (body as { data: ProfileEditorResponse['data'] }).data });
    });

    render(
      <MemoryRouter initialEntries={['/account/profile?section=summary']}>
        <Routes>
          <Route path="/account/profile" element={<ProfileEditor />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByLabelText(/^Headline\b/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/^Headline\b/i), { target: { value: 'First' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Edit again while first save is in flight and click Save
    fireEvent.change(screen.getByLabelText(/^Headline\b/i), { target: { value: 'Second' } });
    const saveBtn = screen.getByRole('button', { name: /Save|Saving/i });
    await waitFor(() => expect(saveBtn).toBeDisabled());

    await waitFor(() => expect(sentVersions).toEqual([10]));
    await waitFor(() => expect(screen.getByRole('button', { name: /Save|Saved/i })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: /Save|Saved/i }));
    await waitFor(() => expect(sentVersions).toEqual([10, 11]));
  });

  it('preserves unsaved draft and offers Overwrite/Reload on genuine 409 conflict', async () => {
    vi.mocked(profileApi.getEditor).mockResolvedValue(makeEditor(1));
    vi.mocked(profileApi.saveEditor).mockRejectedValue(
      Object.assign(new Error('Profile was updated elsewhere. Reload and try again.'), {
        response: { status: 409, data: { error: 'Profile was updated elsewhere. Reload and try again.' } },
      }),
    );

    render(
      <MemoryRouter initialEntries={['/account/profile?section=summary']}>
        <Routes>
          <Route path="/account/profile" element={<ProfileEditor />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByLabelText(/^Headline\b/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/^Headline\b/i), { target: { value: 'Unsaved local headline' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.getAllByText(/updated elsewhere/i).length).toBeGreaterThan(0));
    expect(screen.getByRole('button', { name: 'Overwrite with my changes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload latest profile' })).toBeInTheDocument();
    expect((screen.getByLabelText(/^Headline\b/i) as HTMLInputElement).value).toBe('Unsaved local headline');
  });

  it('allows saving when phone and country code are empty, with zero calls while editing', async () => {
    const emptyPhoneEditor = makeEditor(1);
    emptyPhoneEditor.data.basics.phoneCountryCode = '';
    emptyPhoneEditor.data.basics.phoneNumber = '';

    vi.mocked(profileApi.getEditor).mockResolvedValue(emptyPhoneEditor);
    vi.mocked(profileApi.saveEditor).mockImplementation(async (body) =>
      makeEditor(2, { data: (body as { data: ProfileEditorResponse['data'] }).data }),
    );

    render(
      <MemoryRouter initialEntries={['/account/profile?section=basics']}>
        <Routes>
          <Route path="/account/profile" element={<ProfileEditor />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: 'Alex Updated' } });
    fireEvent.click(screen.getByText('Headline and summary'));
    await waitFor(() => expect(screen.getByLabelText(/^Headline\b/i)).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/^Headline\b/i), { target: { value: 'Lead Engineer' } });

    // Zero API calls while editing or switching sections
    expect(profileApi.saveEditor).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(profileApi.saveEditor).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText('Saved')).toBeInTheDocument());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
