import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Compass,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { OpportunityCard } from '../components/opportunities/OpportunityCard';
import {
  FieldVisualBanner,
  HERO_COURTYARD_IMAGE,
} from '../components/shared/FieldVisualBanner';
import { FIELDS_NON_RESTRICTIVE_NOTE, STARTING_FIELDS } from '../config/fields';
import { ROUTES } from '../config/navigation';
import {
  fetchPublishedOpportunities,
  formatFirestoreQueryErrorMessage,
} from '../services/firebase/opportunities';
import { OpportunityRecord } from '../types/opportunity';

const PLATFORM_PILLARS = [
  {
    index: '01',
    title: 'Discovery without restriction',
    description:
      'Explore across technical, civic, research, creative, venture, and sporting paths. Starting categories orient curiosity without locking you into a single track.',
  },
  {
    index: '02',
    title: 'Real campus opportunities',
    description:
      'Live opportunity listings, official HTTPS registration links, and transparent publisher attribution separate from verification status—never fabricated events.',
  },
  {
    index: '03',
    title: 'Student control and privacy',
    description:
      'Profiles, saved items, and reflections remain under student control, with transparent local versus cloud AI boundaries enforced across discovery tools.',
  },
];

const AI_STARTER_PROMPTS = [
  'I enjoy both campus journalism and data projects — what fields connect them?',
  'Looking for hands-on hardware or robotics workshops on campus',
  'How can I explore civic policy or student advocacy without prior experience?',
];

export function HomePage() {
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);
  const [aiQuery, setAiQuery] = useState('');

  const [opportunities, setOpportunities] = useState<OpportunityRecord[]>([]);
  const [isLoadingOpps, setIsLoadingOpps] = useState(true);
  const [oppsError, setOppsError] = useState<string | null>(null);

  const loadFeaturedOpportunities = useCallback(async () => {
    setIsLoadingOpps(true);
    setOppsError(null);
    try {
      const page = await fetchPublishedOpportunities({
        category: 'all',
        pageSize: 4,
      });
      setOpportunities(page.items);
    } catch (error) {
      setOppsError(
        formatFirestoreQueryErrorMessage(
          error,
          'Unable to load live opportunities right now.'
        )
      );
    } finally {
      setIsLoadingOpps(false);
    }
  }, []);

  useEffect(() => {
    void loadFeaturedOpportunities();
  }, [loadFeaturedOpportunities]);

  const handleLaunchAiPrompt = (promptText: string) => {
    navigate(ROUTES.DISCOVER, {
      state: { prefillPrompt: promptText },
    });
  };

  const handleAiFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    handleLaunchAiPrompt(aiQuery.trim());
  };

  return (
    <div>
      {/* Editorial Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-12 lg:px-8 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
              Obafemi Awolowo University · Student Discovery Platform
            </p>
            <h1 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-[#181B22] sm:text-5xl lg:leading-[1.1]">
              Discover interests, explore fields, and build beyond coursework.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#545A68] sm:text-lg">
              Campus Signal helps OAU students explore emerging fields, connect
              their curiosity to meaningful campus activities, and reflect
              privately on what they learn along the way.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={ROUTES.FIELDS}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>Explore Fields</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to={ROUTES.OPPORTUNITIES}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>Opportunities Directory</span>
              </Link>
            </div>
          </div>

          <figure className="lg:col-span-6">
            <div className="aspect-video overflow-hidden rounded-xl border border-[#E5DFD3] bg-[#F3EFE6] shadow-sm">
              {!imageFailed ? (
                <img
                  src={HERO_COURTYARD_IMAGE}
                  alt="Illustrative editorial artwork of students reading, sketching, and collaborating in a sunlit campus courtyard"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F3EFE6] via-[#FBF9F5] to-[#E5DFD3] p-6 text-center">
                  <BookOpen
                    className="h-8 w-8 text-[#162A4C]"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-serif text-lg font-medium text-[#181B22]">
                    Campus Signal
                  </p>
                  <p className="mt-1 text-xs text-[#545A68]">
                    Illustrative student exploration scene
                  </p>
                </div>
              )}
            </div>
            <figcaption className="mt-2.5 text-xs italic text-[#545A68]">
              Illustrative editorial scene depicting campus study and peer
              discovery (not a verified photograph of a specific university
              building).
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Live Published Opportunities + Campus Signal AI Companion Entry */}
      <section
        aria-labelledby="live-opportunities-heading"
        className="border-t border-[#E5DFD3] bg-white/60"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
                    Live Firestore Listings
                  </p>
                  <h2
                    id="live-opportunities-heading"
                    className="mt-1.5 font-serif text-2xl font-semibold text-[#181B22] sm:text-3xl"
                  >
                    Published opportunities
                  </h2>
                </div>
                <Link
                  to={ROUTES.OPPORTUNITIES}
                  className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150 whitespace-nowrap shrink-0"
                >
                  <span>View all opportunities</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-6">
                {isLoadingOpps ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {[0, 1].map((idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[#E5DFD3] bg-white p-6"
                      >
                        <div className="h-3.5 w-36 rounded bg-[#F3EFE6]" />
                        <div className="mt-4 h-6 w-4/5 rounded bg-[#F3EFE6]" />
                        <div className="mt-3 h-4 w-full rounded bg-[#F3EFE6]" />
                        <div className="mt-2 h-4 w-2/3 rounded bg-[#F3EFE6]" />
                      </div>
                    ))}
                  </div>
                ) : oppsError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-[#B45309]/40 bg-[#FEF3C7]/40 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2.5 text-sm text-[#181B22]">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]"
                        aria-hidden="true"
                      />
                      <p>{oppsError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadFeaturedOpportunities()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] shrink-0"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : opportunities.length > 0 ? (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {opportunities.map((opportunity) => (
                      <OpportunityCard
                        key={opportunity.id}
                        opportunity={opportunity}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#E5DFD3] bg-[#FBF9F5] p-6 sm:p-8">
                    <div className="flex items-start gap-3">
                      <Compass
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#162A4C]"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="font-serif text-lg font-semibold text-[#181B22]">
                          No published opportunities are live yet
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#545A68]">
                          Campus Signal only displays real listings published in
                          Cloud Firestore by approved organisers—never placeholder
                          events or invented organisations.
                        </p>
                        <Link
                          to={ROUTES.OPPORTUNITIES}
                          className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309]"
                        >
                          <span>Open Opportunities Directory</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Campus Signal AI Companion Entry Card */}
            <aside
              aria-labelledby="home-ai-card-heading"
              className="lg:col-span-4 rounded-xl bg-[#162A4C] p-6 text-[#FBF9F5] shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-[#FDE68A]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="home-ai-card-heading"
                    className="font-serif text-xl font-semibold text-white"
                  >
                    Campus Signal AI
                  </h2>
                  <p className="text-xs text-white/75">
                    Personal discovery companion
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-white/85">
                Organise curiosity across fields, reflect privately on experiences,
                or find grounded listings. Prefers on-device browser inference with
                explicit cloud consent safeguards.
              </p>

              <div className="mt-5 space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#FDE68A]">
                  Try a starting question
                </p>
                <div className="flex flex-col gap-2">
                  {AI_STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleLaunchAiPrompt(prompt)}
                      className="rounded-md border border-white/15 bg-white/8 px-3 py-2 text-left text-xs leading-snug text-white/90 hover:bg-white/15 transition-colors duration-150"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAiFormSubmit} className="mt-5 flex gap-2">
                <label htmlFor="home-ai-quick-prompt" className="sr-only">
                  Ask Campus Signal AI what you want to explore
                </label>
                <input
                  id="home-ai-quick-prompt"
                  type="text"
                  value={aiQuery}
                  onChange={(event) => setAiQuery(event.target.value)}
                  placeholder="What are you curious about?"
                  className="min-h-[44px] min-w-0 flex-1 rounded-md border border-white/20 bg-white/10 px-3 py-2 text-sm text-white placeholder:text-white/55 focus:border-[#F59E0B]"
                />
                <button
                  type="submit"
                  aria-label="Open Campus Signal AI with question"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md bg-[#F59E0B] px-3 text-[#181B22] hover:bg-[#FBBF24] transition-colors duration-150 shrink-0"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </aside>
          </div>
        </div>
      </section>

      {/* Seven Starting Categories with Editorial Artwork */}
      <section
        aria-labelledby="starting-fields-heading"
        className="border-t border-[#E5DFD3]"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
                Starting Pathways
              </p>
              <h2
                id="starting-fields-heading"
                className="mt-1.5 font-serif text-2xl font-semibold text-[#181B22] sm:text-3xl"
              >
                Seven starting categories
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#545A68]">
                {FIELDS_NON_RESTRICTIVE_NOTE}
              </p>
            </div>
            <Link
              to={ROUTES.FIELDS}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#162A4C] hover:text-[#B45309] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <span>Explore all fields</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {STARTING_FIELDS.map((field) => (
              <Link
                key={field.id}
                to={`${ROUTES.OPPORTUNITIES}?category=${field.id}`}
                className="group overflow-hidden rounded-xl border border-[#E5DFD3] bg-white hover:border-[#162A4C]/50 transition-colors duration-150 flex flex-col"
              >
                <FieldVisualBanner
                  category={field.id}
                  aspectClassName="aspect-[16/9]"
                />
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#545A68]">
                      <span className="font-mono tabular-nums text-[#B45309]">
                        {field.indexLabel}
                      </span>
                      <span>{field.group}</span>
                    </div>
                    <h3 className="mt-1.5 font-serif text-lg font-semibold text-[#181B22] group-hover:text-[#162A4C]">
                      {field.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#545A68]">
                      {field.examples.join(' · ')}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Pillars & Roadmap CTA */}
      <section
        aria-labelledby="pillars-heading"
        className="border-t border-[#E5DFD3] bg-white/70"
      >
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="max-w-2xl">
            <h2
              id="pillars-heading"
              className="font-serif text-2xl font-semibold text-[#181B22] sm:text-3xl"
            >
              Built around student curiosity and trust
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#545A68] sm:text-base">
              Public field discovery, student accounts, opportunity publishing,
              participation workspaces, hybrid AI discovery, notifications, and
              audited moderation work together across one cohesive platform.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            {PLATFORM_PILLARS.map((pillar) => (
              <article
                key={pillar.index}
                className="border-t border-[#E5DFD3] pt-5"
              >
                <span className="font-mono text-xs tabular-nums text-[#B45309]">
                  {pillar.index}
                </span>
                <h3 className="mt-2 font-serif text-lg font-semibold text-[#181B22]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#545A68]">
                  {pillar.description}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-12 rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/70 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#181B22]">
                Inspect the eight-milestone architecture roadmap
              </h3>
              <p className="mt-1 text-sm text-[#545A68]">
                Review how Firebase, role workspaces, and hybrid AI fit into
                Technical Architecture Draft 1.1.
              </p>
            </div>
            <Link
              to={ROUTES.ROADMAP}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#162A4C] hover:bg-[#FBF9F5] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              <span>Open Roadmap</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
