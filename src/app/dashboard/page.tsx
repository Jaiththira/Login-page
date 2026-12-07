import TaskManagerPage from "../users/TaskManagerPage";

type DashboardPageProps = {
  searchParams: Promise<{ error?: string; status?: string }>;
};

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return (
    <TaskManagerPage searchParams={searchParams} activeModule="dashboard" />
  );
}
