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
              ? "We couldn't reach the sign-in database. Check the server's MONGODB_URI, database access, and MongoDB Atlas Network Access for your current IP."
              : error === "server"
                ? "The sign-in request could not be completed. Check the server logs and try again."
              : null
        }
      />
    </AuthShell>
  );
}
