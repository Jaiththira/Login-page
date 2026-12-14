"use client";

import AccountMenu from "../../users/AccountMenu";
import BackModuleButton from "../../users/BackModuleButton";
import Sidebar from "../../users/Sidebar";
import AdminPanel, {
  type AdminTask,
  type AdminUser,
} from "../AdminPanel";

export default function StandaloneAdminDashboard({
  username,
  users,
  tasks,
  databaseError,
}: {
  username: string;
  users: AdminUser[];
  tasks: AdminTask[];
  databaseError: string | null;
}) {
  return (
    <main className="dashboard-shell flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Sidebar
        activeModule="dashboard"
        isAdmin
        navigationMode="admin"
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border-card)] bg-[var(--bg-header)] px-2 pl-12 shadow-[0_3px_16px_rgba(27,43,67,.025)] backdrop-blur-md sm:px-5 sm:pl-16 lg:px-7 lg:pl-7">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="hidden sm:inline-flex">
              <BackModuleButton fallbackHref="/admin" />
            </span>
            <h1 className="max-w-[100px] truncate text-sm font-bold text-[var(--text-heading)] sm:max-w-none sm:text-base">
              Admin Dashboard
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <AccountMenu
              username={username}
              logoutAction="/api/admin/logout"
              signInHref="/admin/login"
              showWorkspaceLinks={false}
            />
          </div>
        </header>
        <AdminPanel
          users={users}
          initialTasks={tasks}
          databaseError={databaseError}
        />
      </div>
    </main>
  );
}
