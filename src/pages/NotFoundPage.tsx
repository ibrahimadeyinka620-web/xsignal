import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../config/navigation';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
      <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
        404 · Route Not Found
      </p>
      <h1 className="mt-3 font-serif text-3xl font-semibold text-[#181B22] sm:text-4xl">
        We could not find that Campus Signal page.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-[#545A68]">
        The link may be outdated or mistyped. Return to the public discovery
        home, explore starting fields, or browse the Opportunities Directory
        below.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          to={ROUTES.HOME}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150 whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return Home</span>
        </Link>
        <Link
          to={ROUTES.FIELDS}
          className="inline-flex min-h-[44px] items-center rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap"
        >
          Explore Fields
        </Link>
        <Link
          to={ROUTES.OPPORTUNITIES}
          className="inline-flex min-h-[44px] items-center rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap"
        >
          Opportunities Directory
        </Link>
      </div>
    </div>
  );
}
