import Link from "next/link";
import AuthShell from "../AuthShell";

type SignUpPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const { error } = await searchParams;
  const message =
    error === "taken"
      ? "That username or email is already registered."
      : error === "invalid"
        ? "Choose a username of 3-32 letters, numbers, dots, underscores, or hyphens, and a password of at least 12 characters."
        : error === "db"
          ? "We couldn't reach the sign-up service. Check the server's MONGODB_URI and MongoDB Atlas Network Access for your current IP, then try again."
          : null;

  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      description="Set up your Forma profile and join your team workspace."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-[#4e86e8] hover:text-[#3973d4]">Sign in</Link></>}
    >

        {message && (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {message}
          </p>
        )}

        <form action="/api/signup" method="post" className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="name" className="block text-sm font-medium text-[#34423b]">Full name</label>
            <input id="name" name="name" type="text" autoComplete="name" minLength={2} maxLength={80} required className="h-[50px] w-full rounded-xl border border-[#e3e9f2] bg-[#fbfcfe] px-4 text-sm outline-none transition focus:border-[#4e86e8] focus:bg-white focus:ring-4 focus:ring-[#4e86e8]/10" />
          </div>

          <div className="space-y-2">
            <label htmlFor="email" className="block text-sm font-medium text-[#34423b]">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required className="h-[50px] w-full rounded-xl border border-[#e3e9f2] bg-[#fbfcfe] px-4 text-sm outline-none transition focus:border-[#4e86e8] focus:bg-white focus:ring-4 focus:ring-[#4e86e8]/10" />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="username"
              className="block text-sm font-medium text-[#34423b]"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              minLength={3}
              maxLength={32}
              pattern="[A-Za-z0-9._-]+"
              required
              className="h-[50px] w-full rounded-xl border border-[#e3e9f2] bg-[#fbfcfe] px-4 text-sm outline-none transition focus:border-[#4e86e8] focus:bg-white focus:ring-4 focus:ring-[#4e86e8]/10"
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="password"
              className="block text-sm font-medium text-[#34423b]"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={72}
              required
              className="h-[50px] w-full rounded-xl border border-[#e3e9f2] bg-[#fbfcfe] px-4 text-sm outline-none transition focus:border-[#4e86e8] focus:bg-white focus:ring-4 focus:ring-[#4e86e8]/10"
            />
            <p className="text-xs text-[#78837c]">
              Use at least 12 characters.
            </p>
          </div>

          <button
            type="submit"
            className="flex h-[52px] w-full items-center justify-center rounded-xl bg-[#4e86e8] px-4 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(78,134,232,.2)] transition hover:bg-[#3973d4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e86e8]"
          >
            Create account
          </button>
        </form>

    </AuthShell>
  );
}
