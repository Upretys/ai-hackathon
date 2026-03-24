import "@/app/globals.css";
import { AppProviders } from "@/components/providers";
import { TopNav } from "@/components/top-nav";

export const metadata = {
  title: "Passaic Opportunity Connect",
  description: "Opportunity browser and caseworker workflow frontend."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProviders>
          <TopNav />
          <main className="app-main mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">{children}</main>
        </AppProviders>
      </body>
    </html>
  );
}
