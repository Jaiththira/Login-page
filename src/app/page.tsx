import TaskManagerPage from "./users/TaskManagerPage";

type HomePageProps = {
  searchParams: Promise<{ error?: string; status?: string }>;
};

export default async function Home({ searchParams }: HomePageProps) {
  return <TaskManagerPage searchParams={searchParams} activeModule="task" />;
}
