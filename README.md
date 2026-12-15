# Login-page

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Use Node.js 20.9 or newer and npm. Install dependencies once:

```powershell
npm install
```

Create a root `.env.local` with a private `MONGODB_URI` and an `AUTH_SECRET`
of at least 32 bytes. Keep database credentials server-side; do not use
`NEXT_PUBLIC_` variables for secrets.

Run the development server from the project folder:

```powershell
npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login). VS Code
workspaces also start the dev server automatically when opened; approve
automatic tasks when VS Code prompts. If port 3000 is already in use, stop
the other process before starting the project.

The app targets Next.js's supported browser baseline: Chrome 111+, Edge 111+,
Firefox 111+, and Safari 16.4+. Authentication pages include a layout fallback
for browsers without CSS `:has()` support, and visual effects fall back to
solid surfaces when backdrop filters are unavailable.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## MongoDB

The reusable server-side MongoDB client is in `src/lib/mongodb.ts`. It reads
`MONGODB_URI` from the root `.env.local` file; keep this value private and do
not expose it through a `NEXT_PUBLIC_` variable. Import the client only from
server-side code. Authentication also requires a private `AUTH_SECRET` of at
least 32 bytes for signing session cookies.

Users can create accounts at `/signup`, sign in at `/` or `/login`, and open
their task manager from `/dashboard` or `/`. Administrators sign in separately
at `/admin/login`; the page only accepts the `admin` account with the `admin`
role. The admin account can sign out from its account menu. Browse workspace
modules at `/modules`; the Admin menu also includes Calendar, task status views,
Companies, and completed-project summaries by user. Manage user data at
`/admin/users`. Assigned tasks are grouped by user, and the Admin Dashboard
summarizes completed projects with a link to the full report. Admins can add a
project name to an assignment and select from registered users by name and
username. The User main menu includes Calendar and task status views; the
Dashboard provides shortcuts to the signed-in user’s Tasks and Calendar. The
Calendar is scoped to that account and supports assigned, due, and completed
dates. Tasks are stored in MongoDB and users only see tasks assigned to their
own account.
Passwords are stored as bcrypt hashes.

The User workspace includes private task checklists, notes, comments, and
attachments; due-date reminders and account preferences; project grouping in
the task overview; and project/status filters with daily workload counts in
the User Calendar. Private task details and preferences are stored separately
from Admin-facing task and account data. Attachments use MongoDB GridFS and
accept PDF, PNG, JPEG, WebP, or plain-text files up to 5 MB.

Run `npm run seed:admin` to create the admin account if it does not exist and
seed the admin-assigned workflow tasks for all regular users. Pass a regular
username after `--` to seed only that account, for example
`npm run seed:admin -- your_username`. Existing matching tasks and account
passwords are preserved. Set `ADMIN_SEED_PASSWORD` in the environment before
running the command when creating a new admin account; the password must be
12-72 bytes. Do not commit the password or place it in a `NEXT_PUBLIC_` variable.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
