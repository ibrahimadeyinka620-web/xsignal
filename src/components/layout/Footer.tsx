import { Link } from 'react-router-dom';
import { useFirebase } from '../../app/FirebaseProvider';
import {
  FOOTER_ACCOUNT_LINKS,
  FOOTER_DISCOVERY_LINKS,
  ROUTES,
} from '../../config/navigation';

export function Footer() {
  const { roleStatus } = useFirebase();

  return (
    <footer className="border-t border-[#E5DFD3] bg-[#F3EFE6]/60 mt-16">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-serif text-lg font-semibold text-[#162A4C]">
              Campus Signal
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#545A68]">
              A student discovery and development platform initiated for Obafemi
              Awolowo University (OAU), helping students explore fields, connect
              with real opportunities, and reflect privately on what they learn.
            </p>
          </div>

          <div className="md:col-span-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#181B22]">
              Public Discovery
            </h2>
            <ul className="mt-3 space-y-2">
              {FOOTER_DISCOVERY_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex min-h-[36px] items-center text-sm text-[#545A68] hover:text-[#162A4C] transition-colors duration-150"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#181B22]">
              Student Account
            </h2>
            <ul className="mt-3 space-y-2">
              {FOOTER_ACCOUNT_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="inline-flex min-h-[36px] items-center text-sm text-[#545A68] hover:text-[#162A4C] transition-colors duration-150"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {roleStatus.organiserStatus === 'active' && (
                <li>
                  <Link
                    to={ROUTES.ORGANISER}
                    className="inline-flex min-h-[36px] items-center text-sm font-medium text-[#162A4C] hover:text-[#B45309] transition-colors duration-150"
                  >
                    Organiser Portal
                  </Link>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-[#E5DFD3] pt-6 flex flex-col gap-2 text-xs text-[#545A68] sm:flex-row sm:items-center sm:justify-between">
          <p>Campus Signal · Obafemi Awolowo University (OAU) Context</p>
          <p>
            Discovery without restriction · Real opportunities · Student control
          </p>
        </div>
      </div>
    </footer>
  );
}
