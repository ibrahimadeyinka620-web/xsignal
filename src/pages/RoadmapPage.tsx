import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DRAFT_MILESTONES } from '../config/milestones';

export function RoadmapPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5DFD3] pb-8">
        <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
          Technical Architecture Draft 1.1 · Incremental Delivery
        </p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
          Implementation Roadmap
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#545A68]">
          Campus Signal is built one milestone at a time. Each milestone below
          reflects the approved architecture sequence from initial project
          foundation through Firebase integration, hybrid AI, and release.
        </p>
      </div>

      <div className="mt-10 space-y-6">
        {DRAFT_MILESTONES.map((milestone) => {
          const isActive = milestone.status.startsWith('Active');
          const isCompleted = milestone.status === 'Completed';
          return (
            <article
              key={milestone.number}
              className={`rounded-lg border p-6 sm:p-7 ${
                isActive
                  ? 'border-[#162A4C]/50 bg-white'
                  : isCompleted
                    ? 'border-[#E5DFD3] bg-white/80'
                    : 'border-[#E5DFD3] bg-[#FBF9F5]'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm font-medium tabular-nums text-[#B45309]">
                    Milestone {milestone.number}
                  </span>
                  <h2 className="font-serif text-xl font-semibold text-[#181B22] sm:text-2xl">
                    {milestone.title}
                  </h2>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  {isActive || isCompleted ? (
                    <>
                      <CheckCircle2
                        className={`h-4 w-4 ${isActive ? 'text-[#B45309]' : 'text-[#162A4C]'}`}
                        aria-hidden="true"
                      />
                      <span className={isActive ? 'text-[#B45309]' : 'text-[#162A4C]'}>
                        {milestone.status}
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock
                        className="h-4 w-4 text-[#545A68]"
                        aria-hidden="true"
                      />
                      <span className="text-[#545A68]">{milestone.status}</span>
                    </>
                  )}
                </div>
              </div>

              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#545A68]">
                {milestone.summary}
              </p>

              <div className="mt-5 border-t border-[#E5DFD3] pt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <ul className="grid grid-cols-1 gap-2 text-sm text-[#181B22] sm:grid-cols-2 lg:flex-1">
                  {milestone.deliverables.map((item) => (
                    <li key={item} className="leading-snug">
                      · {item}
                    </li>
                  ))}
                </ul>

                {milestone.routeLink && (
                  <Link
                    to={milestone.routeLink.to}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150 whitespace-nowrap shrink-0"
                  >
                    <span>{milestone.routeLink.label}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
