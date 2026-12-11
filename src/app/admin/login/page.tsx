import { redirect } from "next/navigation";
import { getSessionUser, isAdminUser } from "@/lib/auth";
import AdminSignInPage from "../AdminSignInPage";

type AdminLoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const user = await getSessionUser();
  if (isAdminUser(user)) redirect("/admin");

  const { error } = await searchParams;
  return <AdminSignInPage error={error} />;
}
