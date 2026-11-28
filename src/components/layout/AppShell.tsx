import { useRef, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from './Footer';
import { MobileDrawer } from './MobileDrawer';
import { SidebarNav } from './SidebarNav';
import { TopNav } from './TopNav';

export function AppShell() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex min-h-screen bg-[#FBF9F5] text-[#181B22]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#162A4C] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <SidebarNav />

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <TopNav
          isDrawerOpen={isDrawerOpen}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          menuButtonRef={menuButtonRef}
        />

        <MobileDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          triggerRef={menuButtonRef}
        />

        <main id="main-content" className="flex-1 min-w-0">
          <Outlet />
        </main>

        <Footer />
      </div>
    </div>
  );
}
