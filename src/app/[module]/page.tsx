import type { Metadata } from "next";
import ModulePage from "../ModulePage";

type PageProps = {
  params: Promise<{ module: string }>;
};

const titles: Record<string, string> = {
  modules: "Modules",
  calendar: "Calendar",
  task: "Task",
  leads: "Leads",
  companies: "Companies",
  reports: "Reports",
  analytics: "Analytics",
  notes: "Notes",
  integrations: "Integrations",
  inbox: "Inbox",
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { module } = await params;
  const title = titles[module];

  return {
    title: title ?? "Workspace module",
  };
}

export default async function WorkspaceModulePage({ params }: PageProps) {
  const { module } = await params;
  return <ModulePage module={module} />;
}
