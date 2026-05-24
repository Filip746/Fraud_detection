import { Link } from "@tanstack/react-router";
import { Shield, Upload, LayoutDashboard, Activity } from "lucide-react";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="grid size-7 place-items-center rounded-md bg-primary/15 ring-1 ring-primary/30">
              <Shield className="size-4 text-primary" />
            </div>
            <span className="font-display text-sm font-semibold tracking-tight">
              VERIDIAN<span className="text-primary">·</span>CLAIMS
            </span>
            <span className="ml-1 rounded-sm border border-border/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              FRAUD&nbsp;DETECTION&nbsp;v1.0
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <NavLink to="/" icon={<LayoutDashboard className="size-3.5" />}>Dashboard</NavLink>
            <NavLink to="/upload" icon={<Upload className="size-3.5" />}>New case</NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <Activity className="size-3.5 text-[var(--risk-low)]" />
            <span>system operational</span>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">{children}</main>
      <footer className="border-t border-border/60 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 font-mono text-xs text-muted-foreground">
          <span>© Veridian Claims · Internal use only</span>
          <span>secured channel · audit logged</span>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ to, icon, children }: { to: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-surface-elevated hover:text-foreground [&.active]:bg-primary/15 [&.active]:text-foreground"
      activeOptions={{ exact: to === "/" }}
    >
      {icon}
      {children}
    </Link>
  );
}
