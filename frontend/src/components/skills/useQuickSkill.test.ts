import { act, renderHook } from '@testing-library/react';
import toast from 'react-hot-toast';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useQuickSkill } from './useQuickSkill';
import { queryClient } from '@/lib/queryClient';
import { queryKeys } from '@/lib/queryKeys';
import { SUBSCRIPTION_QUERY_KEY } from '@/lib/subscriptionUtils';

describe('useQuickSkill', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('transitions to error without invalidating usage when SkillRunResponse has type ERROR', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => 'toast-err');

    const { result } = renderHook(() =>
      useQuickSkill(() =>
        Promise.resolve({
          type: 'ERROR' as const,
          skillName: 'compare',
          tokensUsed: 0,
          errorMessage: 'GeminiService: 502 Bad Gateway',
        }),
      ),
    );

    await act(async () => {
      await result.current.run();
    });

    expect(result.current.state).toBe('error');
    expect(result.current.data).toBeNull();
    expect(result.current.open).toBe(false);
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(toastErrorSpy).toHaveBeenCalledWith('Skill failed - try again.');
  });

  it('transitions to error without invalidating usage when SkillRunResponse has type PROFILE_INCOMPLETE', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const toastErrorSpy = vi.spyOn(toast, 'error').mockImplementation(() => 'toast-err');

    const { result } = renderHook(() =>
      useQuickSkill(() =>
        Promise.resolve({
          type: 'PROFILE_INCOMPLETE' as const,
          skillName: 'triage',
          missingFields: ['cv'],
        }),
      ),
    );

    await act(async () => {
      await result.current.run();
    });

    expect(result.current.state).toBe('error');
    expect(result.current.data).toBeNull();
    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(toastErrorSpy).toHaveBeenCalledWith(expect.stringMatching(/complete your profile/i));
  });

  it('transitions to done and invalidates usage + subscription on success', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() =>
      useQuickSkill(() => Promise.resolve({ items: ['a'] })),
    );

    await act(async () => {
      await result.current.run();
    });

    expect(result.current.state).toBe('done');
    expect(result.current.open).toBe(true);
    expect(result.current.data).toEqual({ items: ['a'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: queryKeys.usage.limits() });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: SUBSCRIPTION_QUERY_KEY });
  });
});
