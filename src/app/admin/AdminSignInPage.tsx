import Link from "next/link";
import AuthShell from "../AuthShell";
import SignInForm from "../SignInForm";

type AdminSignInPageProps = {
  error?: string;
};

export default function AdminSignInPage({ error }: AdminSignInPageProps) {
  return (
    <AuthShell
      eyebrow="Administrator access"
      title="Sign in"
      description="Sign in with the administrator account to manage your workspace."
      footer={
        <>
          Need a regular account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#4e86e8] hover:text-[#3973d4]"
          >
            User sign in
          </Link>
        </>
      }
    >
      <SignInForm
        action="/api/admin/login"
        showRegistrationLinks={false}
        message={
          error === "invalid"
            ? "The administrator username or password is incorrect."
            : error === "db"
              ? "Could not connect to the workspace. Please try again."
              : null
        }
      />
    </AuthShell>
  );
}
