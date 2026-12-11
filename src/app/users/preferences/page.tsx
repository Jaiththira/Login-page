import { redirect } from "next/navigation";
import AccountMenu from "../AccountMenu";
import SignInPage from "../../SignInPage";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import Sidebar from "../Sidebar";
import UserPreferences from "../UserPreferences";

export const metadata = { title: "Account Preferences" };

export default async function UserPreferencesPage() {
  const user = await getSessionUser();
  if (!user) return <SignInPage />;
  if (isAdminUser(user)) redirect("/admin");

  return (
    <main className="flex min-h-screen bg-[#f5f7fb] text-[#202b3d]">
      <Sidebar activeModule="preferences" isAdmin={false} navigationMode="user" />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e8edf4] bg-white/95 px-5 pl-16 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md lg:px-7 lg:pl-7">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9da2aa]">Account</p>
            <h1 className="text-sm font-bold text-[#252a32]">Preferences</h1>
          </div>
          <AccountMenu username={user.username} showWorkspaceLinks={false} />
        </header>
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-5">
            <h2 className="text-lg font-bold text-[#252a32]">Personal settings</h2>
            <p className="mt-1 text-xs text-[#8e949e]">Set your time zone and how you want due-date reminders to appear.</p>
          </div>
          <UserPreferences />
        </div>
      </div>
    </main>
  );
}
