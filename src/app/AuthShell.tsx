import Link from "next/link";
import type { ReactNode } from "react";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
  variant?: "default" | "night";
};

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-3 ${light ? "text-white" : "text-[#19263a]"}`}>
      <span className="grid size-10 place-items-center rounded-[14px] bg-[#4e86e8] text-lg font-black text-white shadow-[0_8px_24px_rgba(78,134,232,.28)]">F</span>
      <span className="text-[19px] font-bold tracking-[-0.04em]">Forma<span className={light ? "text-white/45" : "text-[#9ca8b8]"}>.</span></span>
    </Link>
  );
}

export default function AuthShell({ eyebrow, title, description, footer, children, variant = "default" }: AuthShellProps) {
  return (
    <main className={variant === "night" ? "auth-layout auth-layout--night" : "auth-layout"}>
      <aside className="auth-story" aria-label="Forma workspace overview">
        <div className="auth-story-grid" aria-hidden="true" />
        <div className="auth-orb auth-orb-one" aria-hidden="true" />
        <div className="auth-orb auth-orb-two" aria-hidden="true" />
        {variant === "night" ? (
          <div className="auth-story-content relative z-10 flex h-full flex-col justify-between">
            <div>
              <Brand light />
              <div className="mt-12 max-w-xl xl:mt-16">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold tracking-wider text-purple-100 backdrop-blur-md">
                  <span className="size-1.5 rounded-full bg-purple-300 shadow-[0_0_10px_#d8b4fe]" />
                  USER PORTAL
                </div>
                <h2 className="text-3xl font-semibold leading-[1.15] tracking-[-0.04em] text-white sm:text-4xl xl:text-[46px]">
                  Your workspace, <span className="text-purple-200">ready when you are.</span>
                </h2>
                <p className="mt-4 max-w-md text-[15px] leading-7 text-purple-100/80">
                  Sign in to pick up your tasks, collaborate with your team, and stay on top of your day.
                </p>
              </div>
            </div>

            <div
              className="relative mt-6 flex w-full max-w-[420px] items-center justify-center overflow-hidden rounded-[36px] border border-white/20 bg-gradient-to-br from-indigo-500/25 via-purple-600/20 to-fuchsia-500/20 p-5 shadow-[0_24px_60px_rgba(12,3,30,0.35)] backdrop-blur-xl"
              aria-label="User workspace illustration"
            >
              {/* Subtle curved inner glow */}
              <div className="pointer-events-none absolute -left-10 -top-10 size-44 rounded-full bg-indigo-400/20 blur-2xl" aria-hidden="true" />
              <div className="pointer-events-none absolute -bottom-10 -right-10 size-44 rounded-full bg-purple-400/20 blur-2xl" aria-hidden="true" />

              <svg
                viewBox="0 0 360 250"
                className="relative z-10 h-[220px] w-full"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                role="img"
                aria-label="Connected user workspace illustration"
              >
                <defs>
                  <radialGradient id="centerGlow" cx="50%" cy="48%" r="46%">
                    <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#4c1d95" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#312e81" />
                  </linearGradient>
                  <filter id="softGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Ambient center glow */}
                <circle cx="180" cy="125" r="105" fill="url(#centerGlow)" />

                {/* Decorative leaf silhouettes (top-right & bottom-right) */}
                <g opacity="0.22" fill="#c4b5fd">
                  <path d="M305 18 C325 22, 342 38, 348 58 C332 54, 318 46, 308 34 C304 28, 303 22, 305 18 Z" />
                  <path d="M292 38 C314 38, 332 50, 342 68 C324 67, 308 60, 296 48 Z" />
                  <path d="M312 185 C330 180, 346 190, 352 208 C336 208, 322 200, 312 185 Z" />
                  <path d="M294 205 C315 198, 334 206, 344 224 C325 225, 308 218, 294 205 Z" />
                </g>

                {/* Network / constellation lines */}
                <g stroke="#e9d5ff" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="3 3">
                  <line x1="88" y1="96" x2="152" y2="108" />
                  <line x1="94" y1="184" x2="156" y2="146" />
                  <line x1="258" y1="78" x2="202" y2="105" />
                  <line x1="268" y1="158" x2="205" y2="142" />
                  <line x1="186" y1="205" x2="180" y2="165" />
                  <line x1="148" y1="54" x2="176" y2="85" />
                </g>

                {/* Stylized character in center */}
                <g>
                  {/* Legs */}
                  <path d="M170 150 L158 194" stroke="#6366f1" strokeWidth="9" strokeLinecap="round" />
                  <path d="M188 150 L200 192" stroke="#4f46e5" strokeWidth="9" strokeLinecap="round" />
                  {/* Shoes */}
                  <ellipse cx="155" cy="197" rx="8" ry="4.5" fill="#e0e7ff" />
                  <ellipse cx="203" cy="195" rx="8" ry="4.5" fill="#c7d2fe" />
                  {/* Raised left arm holding glowing link */}
                  <path d="M166 108 L146 72" stroke="#c7d2fe" strokeWidth="8" strokeLinecap="round" />
                  {/* Right arm */}
                  <path d="M192 108 L208 136" stroke="#c7d2fe" strokeWidth="8" strokeLinecap="round" />
                  {/* Torso */}
                  <rect x="162" y="100" width="34" height="52" rx="14" fill="url(#bodyGrad)" />
                  {/* Head */}
                  <circle cx="179" cy="83" r="13" fill="#fde68a" />
                  <path d="M166 80 C166 70, 192 70, 192 80 C186 76, 172 76, 166 80 Z" fill="#1e1b4b" />
                </g>

                {/* Glowing link / brand icon held up */}
                <g filter="url(#softGlow)" transform="translate(124, 34)">
                  <rect x="0" y="6" width="22" height="14" rx="7" stroke="#ffffff" strokeWidth="3.5" />
                  <rect x="14" y="0" width="22" height="14" rx="7" stroke="#e9d5ff" strokeWidth="3.5" />
                </g>

                {/* Badge 1: Top-left (Send / Paper plane) */}
                <g transform="translate(88, 96)">
                  <circle r="22" fill="#38bdf8" fillOpacity="0.25" stroke="#7dd3fc" strokeWidth="2" />
                  <circle r="16" fill="#ffffff" />
                  <path d="M-7 1 L7 -6 L2 7 L-1 2 Z" fill="#0284c7" />
                </g>

                {/* Badge 2: Bottom-left (Announcement / Megaphone) */}
                <g transform="translate(94, 184)">
                  <circle r="24" fill="#e879f9" fillOpacity="0.25" stroke="#f0abfc" strokeWidth="2" />
                  <circle r="18" fill="#ffffff" />
                  <path d="M-7 2 L2 -5 L2 6 L-7 2 Z M2 -4 L7 -6 L7 7 L2 5 Z" fill="#a855f7" />
                </g>

                {/* Badge 3: Top-right (Inbox / Message) */}
                <g transform="translate(258, 78)">
                  <circle r="24" fill="#fb923c" fillOpacity="0.25" stroke="#fdba74" strokeWidth="2" />
                  <circle r="18" fill="#ffffff" />
                  <rect x="-8" y="-5" width="16" height="11" rx="2" fill="#f97316" />
                  <path d="M-8 -5 L0 2 L8 -5" stroke="#ffffff" strokeWidth="1.6" fill="none" />
                </g>

                {/* Badge 4: Middle-right (Analytics / Growth) */}
                <g transform="translate(268, 158)">
                  <circle r="23" fill="#facc15" fillOpacity="0.25" stroke="#fde047" strokeWidth="2" />
                  <circle r="17" fill="#ffffff" />
                  <rect x="-7" y="2" width="3.5" height="5" rx="1" fill="#eab308" />
                  <rect x="-1.5" y="-2" width="3.5" height="9" rx="1" fill="#eab308" />
                  <rect x="4" y="-6" width="3.5" height="13" rx="1" fill="#eab308" />
                </g>

                {/* Badge 5: Bottom-center (Support / Call) */}
                <g transform="translate(186, 212)">
                  <circle r="18" fill="#f87171" fillOpacity="0.25" stroke="#fca5a5" strokeWidth="2" />
                  <circle r="13" fill="#ffffff" />
                  <path d="M-4 -4 C-5 -1, -2 3, 2 4 L4 2 L2 0 L0 1 C-1 0, -2 -1, -1 -2 L0 -4 Z" fill="#ef4444" />
                </g>
              </svg>
            </div>

            <p className="mt-6 text-[11px] text-purple-200/70">© 2026 Forma Workspace</p>
          </div>
        ) : (
          <div className="auth-story-content relative z-10 flex h-full flex-col justify-between">
            <div>
              <Brand light />
              <div className="mt-20 max-w-xl">
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-[11px] font-semibold tracking-wide text-[#c1d3ed]">
                  <span className="size-1.5 rounded-full bg-[#7dd8bf] shadow-[0_0_10px_#7dd8bf]" />
                  YOUR TEAM, IN SYNC
                </div>
                <h2 className="text-4xl font-semibold leading-[1.12] tracking-[-0.045em] text-white xl:text-[52px]">
                  Good work moves <span className="text-[#9fcbff]">forward.</span>
                </h2>
                <p className="mt-5 max-w-md text-[15px] leading-7 text-[#b0bfd4]">
                  One calm place to plan tasks, share progress, and help everyone do their best work.
                </p>
              </div>
            </div>

            <div className="auth-preview" aria-label="Team progress preview">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-[#a7b7cc]">TEAM PROGRESS</p>
                  <p className="mt-1 text-sm font-semibold text-white">This week is looking good</p>
                </div>
                <span className="rounded-full border border-[#7dd8bf]/20 bg-[#7dd8bf]/10 px-2.5 py-1 text-[10px] font-semibold text-[#91e2ca]">+12.4%</span>
              </div>
              <div className="auth-preview-bars mt-5 flex items-end gap-2" aria-hidden="true">
                {[34, 51, 42, 66, 56, 82, 72].map((height, index) => (
                  <div key={index} className="flex-1 rounded-t-md bg-gradient-to-t from-[#4e86e8]/50 to-[#82b8ff]" style={{ height: `${height}px`, opacity: index === 5 ? 1 : 0.52 + index * 0.05 }} />
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[9px] text-[#8294ad]"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div>
              <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-[11px] text-[#aabbd1]">
                <span className="grid size-6 place-items-center rounded-full bg-[#4e86e8]/20 text-[9px] font-bold text-[#b7d5ff]">✓</span>
                Tasks, deadlines, and updates together
              </div>
            </div>
            <p className="mt-6 text-[10px] text-[#7f91a9]">© 2026 Forma Workspace</p>
          </div>
        )}
      </aside>

      <section className="auth-panel">
        <div className="auth-mobile-brand"><Brand /></div>
        <div className="auth-form-wrap">
          <div className="mb-8">
            <div className="mb-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.16em] text-[#4e86e8]">
              <span className="h-px w-5 bg-[#4e86e8]" /> {eyebrow}
            </div>
            <h1 className="text-[34px] font-semibold leading-tight tracking-[-.045em] text-[#19263a] sm:text-[38px]">{title}</h1>
            <p className="mt-3 text-sm leading-6 text-[#738096]">{description}</p>
          </div>
          {children}
          <div className="mt-8 border-t border-[#e9edf3] pt-6 text-center text-sm text-[#758196]">{footer}</div>
          <p className="mt-8 text-center text-[10px] text-[#a1aaba]">Protected workspace access · Forma</p>
        </div>
      </section>
    </main>
  );
}
