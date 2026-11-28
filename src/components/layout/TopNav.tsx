import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useFirebase } from '../../app/FirebaseProvider';
import { PRIMARY_HEADER_CTA, ROUTES } from '../../config/navigation';
import { logoutStudent } from '../../services/firebase/auth';
import { subscribeToUnreadNotificationCount } from '../../services/firebase/notifications';
import { BrandEmblem } from './BrandEmblem';

interface TopNavProps {
  isDrawerOpen: boolean;
  onOpenDrawer: () => void;
  menuButtonRef: React.RefObject<HTMLButtonElement | null>;
}

export function TopNav({ isDrawerOpen, onOpenDrawer, menuButtonRef }: TopNavProps) {
  const { isAuthReady, currentUser, userAccount, roleStatus } = useFirebase();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [quickQuery, setQuickQuery] = useState('');
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuButtonDesktopRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!currentUser) {
      setUnreadCount(0);
      return;
    }
    return subscribeToUnreadNotificationCount(currentUser.uid, setUnreadCount);
  }, [currentUser]);

  const accountLabel =
    userAccount?.displayName ||
    currentUser?.displayName ||
    currentUser?.email?.split('@')[0] ||
    'Account';

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonDesktopRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setMenuOpen(false);
    try {
      await logoutStudent();
      navigate(ROUTES.HOME, { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleQuickSearch = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = quickQuery.trim();
    if (trimmed) {
      navigate(`${ROUTES.OPPORTUNITIES}?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(ROUTES.OPPORTUNITIES);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-[#E5DFD3] bg-[#FBF9F5]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-16 lg:px-8">
        <div className="flex items-center gap-3 lg:hidden">
          <Link
            to={ROUTES.HOME}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandEmblem className="h-7 w-7 shrink-0" />
            <span className="font-serif text-lg font-semibold tracking-tight text-[#162A4C]">
              Campus Signal
            </span>
          </Link>
        </div>

        <form
          onSubmit={handleQuickSearch}
          role="search"
          aria-label="Quick directory search"
          className="hidden lg:flex lg:flex-1 lg:max-w-md items-center"
        >
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#545A68]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Quick search opportunities"
              value={quickQuery}
              onChange={(event) => setQuickQuery(event.target.value)}
              placeholder="Search opportunities, workshops, or organisers..."
              className="min-h-[40px] w-full rounded-md border border-[#E5DFD3] bg-white py-1.5 pr-3.5 pl-10 text-sm text-[#181B22] placeholder:text-[#545A68]/75 focus:border-[#162A4C]"
            />
          </div>
        </form>

        <div className="flex items-center gap-2.5 shrink-0">
          {isAuthReady && currentUser ? (
            <>
              <Link
                to={`${ROUTES.WORKSPACE}#notifications`}
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : 'Notifications'
                }
                className="relative inline-flex min-h-[44px] min-w-[44px] lg:min-h-[40px] lg:min-w-[40px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-2.5 text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="ml-1 font-mono text-xs font-semibold tabular-nums text-[#B45309]">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <div ref={menuContainerRef} className="relative hidden lg:flex items-center">
                <button
                  ref={menuButtonDesktopRef}
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-3.5 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-[150px] truncate">{accountLabel}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                      menuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] py-1.5 shadow-lg"
                  >
                    <Link
                      role="menuitem"
                      to={ROUTES.WORKSPACE}
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[40px] items-center justify-between px-4 py-2 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6]"
                    >
                      <span>Student Workspace</span>
                      {unreadCount > 0 && (
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#B45309]">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      role="menuitem"
                      to={ROUTES.PROFILE}
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[40px] items-center px-4 py-2 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6]"
                    >
                      Profile & Interests
                    </Link>

                    {roleStatus.organiserStatus === 'active' && (
                      <Link
                        role="menuitem"
                        to={ROUTES.ORGANISER}
                        onClick={() => setMenuOpen(false)}
                        className="flex min-h-[40px] items-center px-4 py-2 text-sm font-medium text-[#162A4C] hover:bg-[#F3EFE6]"
                      >
                        Organiser Portal
                      </Link>
                    )}

                    {roleStatus.isAdmin && (
                      <Link
                        role="menuitem"
                        to={ROUTES.ADMIN}
                        onClick={() => setMenuOpen(false)}
                        className="flex min-h-[40px] items-center px-4 py-2 text-sm font-medium text-[#162A4C] hover:bg-[#F3EFE6]"
                      >
                        Admin & Moderation
                      </Link>
                    )}

                    <div className="my-1 border-t border-[#E5DFD3]" />

                    <button
                      role="menuitem"
                      type="button"
                      disabled={isLoggingOut}
                      onClick={handleLogout}
                      className="flex min-h-[40px] w-full items-center gap-2 px-4 py-2 text-left text-sm font-medium text-[#B45309] hover:bg-[#F3EFE6] disabled:opacity-60"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link
              to={PRIMARY_HEADER_CTA.to}
              className="hidden lg:inline-flex min-h-[40px] items-center justify-center rounded-md bg-[#162A4C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              {PRIMARY_HEADER_CTA.label}
            </Link>
          )}

          <button
            ref={menuButtonRef}
            type="button"
            onClick={onOpenDrawer}
            aria-expanded={isDrawerOpen}
            aria-label="Open navigation menu"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
