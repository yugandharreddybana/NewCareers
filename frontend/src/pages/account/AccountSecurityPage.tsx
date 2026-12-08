import '@/styles/account-settings.css';
import { AccountSettingsPageHeader } from './AccountSettingsPageHeader';
import { ChangePasswordCard } from './security/ChangePasswordCard';

export default function AccountSecurityPage() {
  return (
    <main className="flex-1 flex flex-col gap-stack-lg min-w-0 w-full max-w-5xl">
      <AccountSettingsPageHeader
        title="Security Settings"
        subtitle="Manage your password."
      />

      <div className="flex flex-col gap-stack-lg min-w-0 max-w-xl">
        <ChangePasswordCard />
      </div>
    </main>
  );
}
