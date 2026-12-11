import Image from "next/image";
import { SidebarProvider, SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { ThemeToggle } from "@/components/theme-toggle";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="flex flex-col flex-1 w-full min-h-screen bg-transparent md:border md:border-sidebar-border">
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-lg">
          <SidebarTrigger className="-ml-1 hidden text-zinc-400 hover:text-zinc-100 md:inline-flex" />
          {/* Mobile has no sidebar, so show the brand here instead. */}
          <div className="flex items-center gap-2 md:hidden">
            <Image src="/logo.svg" alt="" width={24} height={24} />
            <span className="font-semibold tracking-tight">LogBook</span>
          </div>
          <ThemeToggle className="ml-auto" />
        </header>
        <div className="flex flex-1 flex-col pb-20 md:pb-0">
          {children}
        </div>
      </SidebarInset>
      <MobileBottomNav />
    </SidebarProvider>
  );
}
