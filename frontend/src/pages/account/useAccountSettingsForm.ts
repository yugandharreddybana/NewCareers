import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/authCtx';
import type { OnboardingEducationEntry, OnboardingWorkEntry } from '@/context/AuthContext';
import type { Profile } from '@/types';
import { profileApi } from '@/services/api';
import { normalizeUrl } from '@/lib/normalizeUrl';
import {
  defaultSettingsForm,
  profileToSettingsForm,
  settingsFormToPayload,
  type SettingsFormState,
} from '@/lib/settingsProfileForm';
import { getUserFacingErrorMessage } from '@/lib/userFacingError';
import { useFiltersMutation, useProfileQuery } from '@/hooks/queries';
import { queryKeys } from '@/lib/queryKeys';

export function useAccountSettingsForm() {
  const { user, setUser } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<SettingsFormState>(() => defaultSettingsForm(user));
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cvUploading, setCvUploading] = useState(false);
  const [portfolioBusy, setPortfolioBusy] = useState(false);
  const filtersMutation = useFiltersMutation();

  const {
    data: profileData,
    isLoading: profileLoading,
    isError: profileQueryError,
    refetch: refetchProfile,
  } = useProfileQuery({ enabled: Boolean(user?.id) });

  const patch = useCallback((p: Partial<SettingsFormState>) => {
    setForm(prev => ({ ...prev, ...p }));
  }, []);

  const restoreForm = useCallback((state: SettingsFormState) => {
    setForm(state);
  }, []);

  useEffect(() => {
    setForm(prev => ({
      ...prev,
      name: user?.name ?? prev.name,
      email: user?.email ?? prev.email,
    }));
  }, [user?.name, user?.email]);

  useEffect(() => {
    if (profileData) {
      setForm(profileToSettingsForm(profileData, user));
      setProfileLoadFailed(false);
    }
  }, [profileData, user?.id, user?.name, user?.email]);

  useEffect(() => {
    if (profileQueryError) {
      setProfileLoadFailed(true);
      setForm(defaultSettingsForm(user));
      toast.error("Couldn't fetch your profile data.");
    }
  }, [profileQueryError, user]);

  const reloadProfile = useCallback(async () => {
    setProfileLoadFailed(false);
    try {
      const result = await refetchProfile();
      if (result.data) {
        setForm(profileToSettingsForm(result.data, user));
      } else if (result.isError) {
        setProfileLoadFailed(true);
        setForm(defaultSettingsForm(user));
        toast.error("Couldn't fetch your profile data.");
      }
    } catch {
      setProfileLoadFailed(true);
      setForm(defaultSettingsForm(user));
      toast.error("Couldn't fetch your profile data.");
    }
  }, [refetchProfile, user]);

  const handleSave = async (): Promise<boolean> => {
    if (!form.name.trim()) {
      toast.error('Please enter your name.');
      return false;
    }
    const hasWorkSetting =
      form.workSettings.remote || form.workSettings.onsite || form.workSettings.hybrid;
    if (form.workTypes.length === 0 || !hasWorkSetting) {
      toast.error('Select at least one work type and work setting.');
      return false;
    }
    setSaving(true);
    try {
      const payload = settingsFormToPayload(form);
      const savedProfile = await filtersMutation.mutateAsync(payload);
      const restored = profileToSettingsForm(savedProfile, user);
      setForm(restored);
      setProfileLoadFailed(false);
      if (payload.name?.trim() && user) {
        setUser({ ...user, name: payload.name.trim() });
      }
      toast.success('Settings saved.');
      return true;
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 409) {
        toast.error('Profile was updated elsewhere. Refreshing…');
        await reloadProfile();
      } else {
        toast.error(getUserFacingErrorMessage(err, "Couldn't save your settings."));
      }
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleCvUpload = async (file: File, applyProfile: boolean): Promise<boolean> => {
    setCvUploading(true);
    try {
      const result = await profileApi.uploadCv(file, applyProfile);
      queryClient.setQueryData<Profile>(queryKeys.profile.current(), result.profile);
      setForm(profileToSettingsForm(result.profile, user));
      setProfileLoadFailed(false);
      if (!applyProfile) {
        toast.success('CV replaced. Your saved profile details were left as they were.');
        return true;
      }
      const filled = result.rolesFound + result.educationFound + (result.projectsFound ?? 0);
      if (filled > 0) {
        toast.success(
          `Profile filled from your CV (${result.rolesFound} roles, ${result.educationFound} education).`,
        );
      } else {
        toast.success('CV saved. We could not detect roles or education, so those fields were left as they were.');
      }
      if (result.parseWarnings?.[0]) {
        toast(result.parseWarnings[0]);
      }
      return true;
    } catch (err) {
      // 402 already surfaces the plan-limit banner
      if ((err as { planLimit?: unknown } | null)?.planLimit) return false;
      toast.error(getUserFacingErrorMessage(err, 'Could not read that CV.'));
      return false;
    } finally {
      setCvUploading(false);
    }
  };

  const handleCvDownload = async () => {
    try {
      const { url } = await profileApi.cvDownload();
      await profileApi.openCvDownload(url, form.activeCvFileName);
    } catch {
      toast.error('Could not download CV.');
    }
  };

  const updateWork = (index: number, p: Partial<OnboardingWorkEntry>) => {
    const next = [...form.workExperience];
    next[index] = { ...next[index]!, ...p };
    patch({ workExperience: next });
  };

  const updateEducation = (index: number, p: Partial<OnboardingEducationEntry>) => {
    const next = [...form.education];
    next[index] = { ...next[index]!, ...p };
    patch({ education: next });
  };

  const refreshPortfolioFromProfile = useCallback(async () => {
    const profile = await profileApi.get();
    setForm(profileToSettingsForm(profile, user));
  }, [user]);

  const portfolioDraftToBody = (draft: {
    title: string;
    url: string;
    description: string;
    location: string;
    techTags: string;
  }) => {
    const link = draft.url.trim();
    const techTags = draft.techTags
      .split(/[,;|/]/)
      .map(t => t.trim())
      .filter(Boolean);
    return {
      title: draft.title.trim(),
      ...(link ? { url: normalizeUrl(link) } : {}),
      ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
      ...(draft.location.trim() ? { location: draft.location.trim() } : {}),
      ...(techTags.length > 0 ? { techTags } : {}),
    };
  };

  const addPortfolioItem = async (draft: {
    title: string;
    url: string;
    description: string;
    location: string;
    techTags: string;
  }) => {
    setPortfolioBusy(true);
    try {
      await profileApi.addPortfolioItem(portfolioDraftToBody(draft));
      await refreshPortfolioFromProfile();
      toast.success('Project added.');
    } catch {
      toast.error('Could not add project.');
    } finally {
      setPortfolioBusy(false);
    }
  };

  const updatePortfolioItem = async (
    itemId: string,
    draft: {
      title: string;
      url: string;
      description: string;
      location: string;
      techTags: string;
    },
  ) => {
    setPortfolioBusy(true);
    try {
      await profileApi.updatePortfolioItem(itemId, portfolioDraftToBody(draft));
      await refreshPortfolioFromProfile();
      toast.success('Project updated.');
    } catch {
      toast.error('Could not update project.');
    } finally {
      setPortfolioBusy(false);
    }
  };

  const removePortfolioItem = async (itemId: string) => {
    setPortfolioBusy(true);
    try {
      await profileApi.deletePortfolioItem(itemId);
      await refreshPortfolioFromProfile();
      toast.success('Project removed.');
    } catch {
      toast.error('Could not remove project.');
    } finally {
      setPortfolioBusy(false);
    }
  };

  return {
    user,
    form,
    patch,
    restoreForm,
    profileLoading,
    profileLoadFailed: profileLoadFailed || profileQueryError,
    saving,
    cvUploading,
    filtersMutation,
    handleSave,
    reloadProfile,
    handleCvUpload,
    handleCvDownload,
    updateWork,
    updateEducation,
    portfolioBusy,
    addPortfolioItem,
    updatePortfolioItem,
    removePortfolioItem,
  };
}
