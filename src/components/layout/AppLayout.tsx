import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';

const SIDEBAR_STORAGE_KEY = 'altezzai_sidebar_open';

export const AppLayout: React.FC = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState<boolean>(() => {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(desktopOpen));
  }, [desktopOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-[#F7F8FC]">
      <AppSidebar
        mobileOpen={mobileOpen}
        desktopOpen={desktopOpen}
        onClose={() => setMobileOpen(false)}
        onHideDesktop={() => setDesktopOpen(false)}
      />
      <div className="flex flex-1 flex-col min-w-0 h-screen overflow-hidden">
        <AppHeader
          desktopSidebarOpen={desktopOpen}
          onToggleDesktopSidebar={() => setDesktopOpen((v) => !v)}
          onOpenMobileSidebar={() => setMobileOpen(true)}
        />
        <main className="flex-1 overflow-y-auto overscroll-contain">
          <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
