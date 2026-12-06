import { useState } from "react";
import { useAuth } from "@/features/auth/context/useAuth";
import UnsavedChangesDialog from "@/components/UnsavedChangesDialog";
import useUnsavedChangesGuard from "@/hooks/useUnsavedChangesGuard";
import { applyTheme } from "@/lib/theme";
import AccountSection from "../components/AccountSection";
import PasswordSection from "../components/PasswordSection";
import PreferencesSection from "../components/PreferencesSection";
import ProfileSection from "../components/ProfileSection";
import RemindersSection from "../components/RemindersSection";
import SettingsTabs from "../components/SettingsTabs";
import useSettingsSection from "../hooks/useSettingsSection";

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const [profileDirty, setProfileDirty] = useState(false);
  const [preferencesDirty, setPreferencesDirty] = useState(false);
  const leaveGuard = useUnsavedChangesGuard(profileDirty || preferencesDirty);
  const section = useSettingsSection();
  const isDemo = Boolean(user?.is_demo);
  const hasPassword = Number(user?.has_password) === 1;
  const leaveWithoutSaving = () => {
    applyTheme(user?.theme ?? "system");
    leaveGuard.leave();
  };

  return (
    <div className="w-full max-w-[860px]">
      <header>
        <h1 className="font-serif text-[clamp(2rem,4vw,2.6rem)] leading-[1.1] font-normal tracking-[-0.02em]">
          Settings
        </h1>
        <p className="mt-2 text-muted">Manage your profile and how Job Tracker works for you.</p>
      </header>

      <SettingsTabs active={section} />

      <ProfileSection
        active={section === "profile"}
        isDemo={isDemo}
        user={user}
        onSaved={updateUser}
        onDirtyChange={setProfileDirty}
      />
      <PreferencesSection
        active={section === "preferences"}
        isDemo={isDemo}
        user={user}
        onSaved={updateUser}
        onDirtyChange={setPreferencesDirty}
      />
      <RemindersSection active={section === "reminders"} isDemo={isDemo} user={user} onSaved={updateUser} />
      <PasswordSection
        key={hasPassword ? "has-password" : "no-password"}
        active={section === "password"}
        hasPassword={hasPassword}
        isDemo={isDemo}
        onSaved={updateUser}
      />
      <AccountSection active={section === "account"} name={user?.name ?? ""} isDemo={isDemo} />
      <UnsavedChangesDialog
        open={leaveGuard.open}
        onStay={leaveGuard.stay}
        onLeave={leaveWithoutSaving}
      />
    </div>
  );
}
