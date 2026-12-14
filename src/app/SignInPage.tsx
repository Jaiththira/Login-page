import SignInForm from "./SignInForm";
import AuthShell from "./AuthShell";
import Link from "next/link";

type SignInPageProps = {
  error?: string;
};

export default function SignInPage({ error }: SignInPageProps) {
  return (
    <AuthShell
      variant="night"
      eyebrow="Welcome back"
      title="Sign in to Forma"
      description="Pick up where your team left off. Your work is right where you need it."
      footer={<>New to Forma? <Link href="/signup" className="font-semibold text-[#4e86e8] hover:text-[#3973d4]">Create an account</Link><span className="mx-2 text-[#c3cad4]">·</span><Link href="/admin/login" className="font-semibold text-[#4e86e8] hover:text-[#3973d4]">Admin sign in</Link></>}
    >
      <SignInForm
        message={
          error === "invalid"
            ? "The username or password is incorrect."
            : error === "db"
              ? "Database connection failed. Please ensure your current IP is whitelisted in MongoDB Atlas Network Access (0.0.0.0/0)."
              : null
        }
      />
    </AuthShell>
  );
}
