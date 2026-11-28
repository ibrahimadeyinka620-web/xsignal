import { useEffect, useState } from 'react';
import {
  Briefcase,
  Compass,
  FolderKanban,
  Home,
  LayoutGrid,
  LogIn,
  Map,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useFirebase } from '../../app/FirebaseProvider';
import { PRIMARY_HEADER_CTA, ROUTES, TOP_NAV_ITEMS } from '../../config/navigation';
import { subscribeToUnreadNotificationCount } from '../../services/firebase/notifications';
import { BrandEmblem } from './BrandEmblem';

const NAV_ICON_MAP: Record<string, typeof Home> = {
  [ROUTES.HOME]: Home,
  [ROUTES.FIELDS]: LayoutGrid,
  [ROUTES.OPPORTUNITIES]: Briefcase,
  [ROUTES.DISCOVER]: Sparkles,
  [ROUTES.ROADMAP]: Map,
};

export function SidebarNav() {
  const { isAuthReady, currentUser, userAccount, roleStatus } = useFirebase();
  const [unreadCount, setUnreadCount] = useState(0);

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
    'Student Account';

  return (
    <aside
      aria-label="Primary sidebar"
      className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col bg-[#162A4C] text-[#FBF9F5] border-r border-[#0F1E38]"
    >
      <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5 shrink-0">
        <Link
          to={ROUTES.HOME}
          className="flex items-center gap-3 rounded-md py-1 focus-visible:outline-[#F59E0B]"
        >
          <BrandEmblem className="h-8 w-8 shrink-0" />
          <div className="leading-tight">
            <span className="block font-serif text-lg font-semibold tracking-tight text-white">
              Campus Signal
            </span>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-[#FDE68A]/80">
              OAU Discovery
            </span>
          </div>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-7">
        <div>
          <p className="px-3 font-mono text-[10px] uppercase tracking-widest text-white/50">
            Explore
          </p>
          <nav aria-label="Primary navigation" className="mt-2 space-y-1">
            {TOP_NAV_ITEMS.map((item) => {
              const Icon = NAV_ICON_MAP[item.to] ?? Compass;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-[42px] items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                      isActive
                        ? 'bg-white/15 text-white font-semibold shadow-[inset_3px_0_0_#F59E0B]'
                        : 'text-white/78 hover:bg-white/8 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#FDE68A]" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {isAuthReady && currentUser ? (
          <div>
            <p className="px-3 font-mono text-[10px] uppercase tracking-widest text-white/50">
              Personal Workspace
            </p>
            <nav aria-label="Student workspace navigation" className="mt-2 space-y-1">
              <NavLink
                to={ROUTES.WORKSPACE}
                className={({ isActive }) =>
                  `flex min-h-[42px] items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-white/15 text-white font-semibold shadow-[inset_3px_0_0_#F59E0B]'
                      : 'text-white/78 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3 truncate">
                  <FolderKanban
                    className="h-4 w-4 shrink-0 text-[#FDE68A]"
                    aria-hidden="true"
                  />
                  <span className="truncate">Workspace</span>
                </span>
                {unreadCount > 0 && (
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#FDE68A]">
                    {unreadCount}
                  </span>
                )}
              </NavLink>

              <NavLink
                to={ROUTES.PROFILE}
                className={({ isActive }) =>
                  `flex min-h-[42px] items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-white/15 text-white font-semibold shadow-[inset_3px_0_0_#F59E0B]'
                      : 'text-white/78 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <UserIcon
                  className="h-4 w-4 shrink-0 text-[#FDE68A]"
                  aria-hidden="true"
                />
                <span className="truncate">Profile & Interests</span>
              </NavLink>
            </nav>
          </div>
        ) : (
          <div className="px-1">
            <Link
              to={PRIMARY_HEADER_CTA.to}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#F59E0B] px-3.5 py-2.5 text-sm font-semibold text-[#181B22] hover:bg-[#FBBF24] transition-colors duration-150"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{PRIMARY_HEADER_CTA.label}</span>
            </Link>
          </div>
        )}

        {isAuthReady &&
          currentUser &&
          (roleStatus.organiserStatus === 'active' || roleStatus.isAdmin) && (
            <div>
              <p className="px-3 font-mono text-[10px] uppercase tracking-widest text-white/50">
                Assigned Portals
              </p>
              <nav aria-label="Role portal navigation" className="mt-2 space-y-1">
                {roleStatus.organiserStatus === 'active' && (
                  <NavLink
                    to={ROUTES.ORGANISER}
                    className={({ isActive }) =>
                      `flex min-h-[42px] items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'bg-white/15 text-white font-semibold shadow-[inset_3px_0_0_#F59E0B]'
                          : 'text-white/78 hover:bg-white/8 hover:text-white'
                      }`
                    }
                  >
                    <Briefcase
                      className="h-4 w-4 shrink-0 text-[#FDE68A]"
                      aria-hidden="true"
                    />
                    <span className="truncate">Organiser Portal</span>
                  </NavLink>
                )}

                {roleStatus.isAdmin && (
                  <NavLink
                    to={ROUTES.ADMIN}
                    className={({ isActive }) =>
                      `flex min-h-[42px] items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                        isActive
                          ? 'bg-white/15 text-white font-semibold shadow-[inset_3px_0_0_#F59E0B]'
                          : 'text-white/78 hover:bg-white/8 hover:text-white'
                      }`
                    }
                  >
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-[#FDE68A]"
                      aria-hidden="true"
                    />
                    <span className="truncate">Admin & Moderation</span>
                  </NavLink>
                )}
              </nav>
            </div>
          )}
      </div>

      <div className="border-t border-white/10 px-4 py-4 text-xs text-white/70">
        {isAuthReady && currentUser ? (
          <div className="space-y-0.5">
            <p className="font-semibold text-white truncate">{accountLabel}</p>
            <p className="font-mono text-[11px] text-white/60">
              Signed-in student session
            </p>
          </div>
        ) : (
          <p className="leading-relaxed">
            Student-first campus discovery · Obafemi Awolowo University
          </p>
        )}
      </div>
    </aside>
  );
}
