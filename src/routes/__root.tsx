import { Outlet, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MarkBook — Every mark, perfectly recorded." },
      {
        name: "description",
        content:
          "MarkBook is a smart grade management tool for teachers — track classwork, homework, tests and exams with weighted final grades.",
      },
      { property: "og:title", content: "MarkBook — Every mark, perfectly recorded." },
      {
        property: "og:description",
        content:
          "Smart grade management for teachers. Record marks, calculate weighted averages, and print clean student summaries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:title", content: "MarkBook — Every mark, perfectly recorded." },
      { name: "description", content: "Track classwork, homework, tests and exams. Weighted averages calculated automatically with the grading scheme you set." },
      { property: "og:description", content: "Track classwork, homework, tests and exams. Weighted averages calculated automatically with the grading scheme you set." },
      { name: "twitter:description", content: "Track classwork, homework, tests and exams. Weighted averages calculated automatically with the grading scheme you set." },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" },
      { rel: "stylesheet", href: appCss },
      {
        rel: "icon",
        type: "image/svg+xml",
        href:
          "data:image/svg+xml;utf8," +
          encodeURIComponent(
            `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#2563EB'/><path d='M18 18h22a4 4 0 0 1 4 4v22H22a4 4 0 0 1-4-4V18Z' fill='white'/><circle cx='46' cy='46' r='11' fill='#16a34a' stroke='white' stroke-width='3'/><path d='M41.5 46.5l3.2 3.2 6-6.4' stroke='white' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round' fill='none'/></svg>`,
          ),
      },
    ],
    scripts: [
      {
        // Apply theme before paint to avoid flash
        children: `(function(){try{var m=localStorage.getItem('markbook.display_mode');if(!m){m=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}if(m==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}else{document.documentElement.style.colorScheme='light';}}catch(e){}})();`,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <a
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Go home
        </a>
      </div>
    </div>
  ),
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <Outlet />
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
