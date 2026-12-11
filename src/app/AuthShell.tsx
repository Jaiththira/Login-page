import Link from "next/link";
import type { ReactNode } from "react";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
};

function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-3 ${light ? "text-white" : "text-[#19263a]"}`}>
      <span className="grid size-10 place-items-center rounded-[14px] bg-[#4e86e8] text-lg font-black text-white shadow-[0_8px_24px_rgba(78,134,232,.28)]">F</span>
      <span className="text-[19px] font-bold tracking-[-0.04em]">Forma<span className={light ? "text-white/45" : "text-[#9ca8b8]"}>.</span></span>
    </Link>
  );
}

export default function AuthShell({ eyebrow, title, description, footer, children }: AuthShellProps) {
  return (
    <main className="auth-layout">
      <aside className="auth-story" aria-label="Forma workspace overview">
        <div className="auth-story-grid" aria-hidden="true" />
        <div className="auth-orb auth-orb-one" aria-hidden="true" />
        <div className="auth-orb auth-orb-two" aria-hidden="true" />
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
