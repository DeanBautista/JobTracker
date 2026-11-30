import { useAuth } from "@/features/auth/context/useAuth";
import AccountSection from "../components/AccountSection";
import DevicesSection from "../components/DevicesSection";
import PasswordSection from "../components/PasswordSection";
import PreferencesSection from "../components/PreferencesSection";
import ProfileSection from "../components/ProfileSection";
import RemindersSection from "../components/RemindersSection";
import SettingsTabs from "../components/SettingsTabs";
import useSettingsSection from "../hooks/useSettingsSection";

export default function SettingsPage() {
  const { user } = useAuth();
  const section = useSettingsSection();
  const isDemo = Boolean(user?.is_demo);

  return (
    <div className="w-full max-w-[860px]">
      <header>
        <h1 className="font-serif text-[clamp(2rem,4vw,2.6rem)] leading-[1.1] font-normal tracking-[-0.02em]">
          Settings
        </h1>
        <p className="mt-2 text-muted">Manage your profile and how Job Tracker works for you.</p>
      </header>

      <SettingsTabs active={section} />

      <ProfileSection active={section === "profile"} user={user} />
      <PreferencesSection active={section === "preferences"} user={user} />
      <RemindersSection active={section === "reminders"} user={user} />
      {/* Set has_password to false for Google-only accounts. */}
      <PasswordSection active={section === "password"} hasPassword={user?.has_password ?? true} isDemo={isDemo} />
      <DevicesSection active={section === "devices"} />
      <AccountSection active={section === "account"} email={user?.email ?? ""} isDemo={isDemo} />
    </div>
  );
}
