import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { consentApi, type ConsentStatusResponse } from '@/services/consentApi';
import { writeAnalyticsConsent } from '@/lib/cookieConsent';
import { BRAND_NAME } from '@/lib/brand';
import { AppLoader } from '@/components/ui/AppLoader';
import { AccountSettingsPageHeader } from './AccountSettingsPageHeader';
import { SectionHeader } from './accountSettingsShared';

const IN_APP_KEY = 'landrole:notify:in-app';
const JOB_ALERTS_KEY = 'landrole:notify:job-alerts';

function readLocalFlag(key: string, fallback = true): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return raw === '1';
  } catch {
    return fallback;
  }
}

function writeLocalFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? '1' : '0');
  } catch {
    /* ignore */
  }
}

function ToggleRow({
  label,
  description,
  checked,
  saving,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  saving?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 py-3 border-b border-outline-variant last:border-0">
      <span className="min-w-0">
        <span className="block font-label-md text-label-md text-on-surface">{label}</span>
        <span className="block font-body-sm text-body-sm text-on-surface-variant mt-0.5">
          {description}
        </span>
      </span>
      <input
        type="checkbox"
        className="mt-1 h-4 w-4 accent-[rgb(var(--nc-primary))]"
        checked={checked}
        disabled={saving}
        onChange={e => onChange(e.target.checked)}
      />
    </label>
  );
}

export default function AccountNotificationsPage() {
  const [status, setStatus] = useState<ConsentStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [inApp, setInApp] = useState(() => readLocalFlag(IN_APP_KEY, true));
  const [jobAlerts, setJobAlerts] = useState(() => readLocalFlag(JOB_ALERTS_KEY, true));

  const load = useCallback(async () => {
    try {
      setStatus(await consentApi.getConsents());
    } catch {
      toast.error('Could not load notification preferences');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveMarketing = async (accepted: boolean) => {
    setSaving('marketing');
    try {
      await consentApi.updateConsent('MARKETING', accepted);
      await load();
      toast.success('Preference saved');
    } catch {
      toast.error('Could not save preference');
    } finally {
      setSaving(null);
    }
  };

  const saveAnalytics = async (accepted: boolean) => {
    setSaving('analytics');
    try {
      await consentApi.updateConsent('ANALYTICS', accepted);
      writeAnalyticsConsent(accepted);
      await load();
      toast.success('Preference saved');
    } catch {
      toast.error('Could not save preference');
    } finally {
      setSaving(null);
    }
  };

  return (
    <main className="flex-1 flex flex-col gap-stack-lg min-w-0">
      <AccountSettingsPageHeader
        title="Notifications"
        subtitle={`Control how and when ${BRAND_NAME} reaches you.`}
      />

      <section className="glass-panel rounded p-gutter">
        <SectionHeader
          icon="notifications"
          title="Channels"
          description="Choose email and in-app alerts for your job search."
        />

        {loading ? (
          <AppLoader layout="block" label="Loading notification preferences…" />
        ) : (
          <div className="mt-2">
            <ToggleRow
              label="In-app notifications"
              description="Bell alerts for skill runs, matches, and reminders."
              checked={inApp}
              onChange={v => {
                setInApp(v);
                writeLocalFlag(IN_APP_KEY, v);
                toast.success('Preference saved');
              }}
            />
            <ToggleRow
              label="Job match alerts"
              description="Notify when new roles clear your match threshold."
              checked={jobAlerts}
              onChange={v => {
                setJobAlerts(v);
                writeLocalFlag(JOB_ALERTS_KEY, v);
                toast.success('Preference saved');
              }}
            />
            <ToggleRow
              label="Marketing emails"
              description="Job digests and product tips."
              checked={status?.marketing.accepted ?? false}
              saving={saving === 'marketing'}
              onChange={v => void saveMarketing(v)}
            />
            <ToggleRow
              label="Product analytics emails"
              description="Occasional summaries tied to anonymous usage insights."
              checked={status?.analytics.accepted ?? false}
              saving={saving === 'analytics'}
              onChange={v => void saveAnalytics(v)}
            />
          </div>
        )}
      </section>
    </main>
  );
}
