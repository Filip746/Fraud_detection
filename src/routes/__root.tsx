import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { AppShell } from "@/components/AppShell";

function NotFoundComponent() {
  return (
    <AppShell>
      <div className="grid min-h-[60vh] place-items-center">
        <div className="text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">404 · NO MATCH</p>
          <h1 className="font-display mt-2 text-4xl font-semibold">Case file not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">The record you're looking for doesn't exist.</p>
          <Link to="/" className="mt-6 inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Back to dashboard
          </Link>
        </div>
      </div>
    </AppShell>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <AppShell>
      <div className="grid min-h-[60vh] place-items-center">
        <div className="max-w-md text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-destructive">SYSTEM ERROR</p>
          <h1 className="font-display mt-2 text-3xl font-semibold">Something failed</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="mt-6 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >Try again</button>
        </div>
      </div>
    </AppShell>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Veridian Claims · Photo Fraud Detection" },
      { name: "description", content: "Inteligentni sustav za provjeru autentičnosti fotografija u prijavi šteta." },
      { property: "og:title", content: "Veridian Claims · Photo Fraud Detection" },
      { name: "twitter:title", content: "Veridian Claims · Photo Fraud Detection" },
      { property: "og:description", content: "Inteligentni sustav za provjeru autentičnosti fotografija u prijavi šteta." },
      { name: "twitter:description", content: "Inteligentni sustav za provjeru autentičnosti fotografija u prijavi šteta." },
      { name: "twitter:card", content: "summary" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}
