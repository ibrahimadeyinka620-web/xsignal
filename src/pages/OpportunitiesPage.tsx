import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Info,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { DocumentSnapshot } from 'firebase/firestore';
import { Link, useSearchParams } from 'react-router-dom';
import { useFirebase } from '../app/FirebaseProvider';
import { ApprovedCommunityExperiences } from '../components/experiences/ApprovedCommunityExperiences';
import { OpportunityCard } from '../components/opportunities/OpportunityCard';
import { FieldVisualBanner } from '../components/shared/FieldVisualBanner';
import { STARTING_FIELDS } from '../config/fields';
import { ROUTES } from '../config/navigation';
import {
  fetchPublishedOpportunities,
  formatFirestoreQueryErrorMessage,
  PUBLIC_OPPORTUNITIES_PAGE_SIZE,
} from '../services/firebase/opportunities';
import { filterOpportunities } from '../services/firebase/opportunityValidation';
import {
  FieldCategoryId,
  OpportunityFilterState,
  OpportunityFormat,
  OpportunityTypeFilter,
} from '../types/navigation';
import {
  CANONICAL_OPPORTUNITY_TYPES,
  OpportunityRecord,
  OpportunityStatusFilter,
} from '../types/opportunity';

const OPPORTUNITY_TYPES: OpportunityTypeFilter[] = [
  'all',
  ...CANONICAL_OPPORTUNITY_TYPES,
];

const FORMAT_OPTIONS: { value: OpportunityFormat; label: string }[] = [
  { value: 'all', label: 'All formats' },
  { value: 'in-person', label: 'In-person' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'online', label: 'Online' },
];

const STATUS_OPTIONS: { value: OpportunityStatusFilter; label: string }[] = [
  { value: 'active', label: 'Active (Open & Upcoming)' },
  { value: 'all', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'closed', label: 'Closed' },
  { value: 'expired', label: 'Expired' },
];

const VALID_CATEGORY_IDS = new Set<FieldCategoryId>([
  'all',
  ...STARTING_FIELDS.map((field) => field.id),
]);

const VALID_TYPE_SET = new Set<string>(OPPORTUNITY_TYPES);
const VALID_FORMAT_SET = new Set<string>(FORMAT_OPTIONS.map((o) => o.value));
const VALID_STATUS_SET = new Set<string>(STATUS_OPTIONS.map((o) => o.value));

function parseFiltersFromSearchParams(
  params: URLSearchParams
): OpportunityFilterState {
  const rawCategory = params.get('category');
  const category: FieldCategoryId =
    rawCategory && VALID_CATEGORY_IDS.has(rawCategory as FieldCategoryId)
      ? (rawCategory as FieldCategoryId)
      : 'all';

  const rawType = params.get('type');
  const type: OpportunityTypeFilter =
    rawType && VALID_TYPE_SET.has(rawType)
      ? (rawType as OpportunityTypeFilter)
      : 'all';

  const rawFormat = params.get('format');
  const format: OpportunityFormat =
    rawFormat && VALID_FORMAT_SET.has(rawFormat)
      ? (rawFormat as OpportunityFormat)
      : 'all';

  const rawStatus = params.get('status');
  const status: OpportunityStatusFilter =
    rawStatus && VALID_STATUS_SET.has(rawStatus)
      ? (rawStatus as OpportunityStatusFilter)
      : 'active';

  return {
    query: params.get('q') ?? '',
    category,
    type,
    format,
    location: params.get('location') ?? '',
    status,
  };
}

function buildSearchParamsFromFilters(
  filters: OpportunityFilterState
): URLSearchParams {
  const next = new URLSearchParams();
  if (filters.category !== 'all') {
    next.set('category', filters.category);
  }
  if (filters.query.trim()) {
    next.set('q', filters.query);
  }
  if (filters.type !== 'all') {
    next.set('type', filters.type);
  }
  if (filters.format !== 'all') {
    next.set('format', filters.format);
  }
  if (filters.location.trim()) {
    next.set('location', filters.location);
  }
  if (filters.status !== 'active') {
    next.set('status', filters.status);
  }
  return next;
}

export function OpportunitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { roleStatus } = useFirebase();

  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );

  const [items, setItems] = useState<OpportunityRecord[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<DocumentSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestCounterRef = useRef(0);

  const loadInitial = useCallback(async (category: FieldCategoryId) => {
    const requestId = ++requestCounterRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const page = await fetchPublishedOpportunities({
        category,
        pageSize: PUBLIC_OPPORTUNITIES_PAGE_SIZE,
      });
      if (requestCounterRef.current !== requestId) {
        return;
      }
      setItems(page.items);
      setHasMore(page.hasMore);
      setLastVisible(page.lastVisible);
    } catch (error) {
      if (requestCounterRef.current !== requestId) {
        return;
      }
      setErrorMessage(
        formatFirestoreQueryErrorMessage(
          error,
          'Unable to load published opportunities right now.'
        )
      );
    } finally {
      if (requestCounterRef.current === requestId) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadInitial(filters.category);
  }, [filters.category, loadInitial]);

  const handleLoadMore = async () => {
    if (!hasMore || !lastVisible || isLoadingMore) {
      return;
    }
    const requestId = requestCounterRef.current;
    setIsLoadingMore(true);
    setErrorMessage(null);

    try {
      const page = await fetchPublishedOpportunities({
        category: filters.category,
        pageSize: PUBLIC_OPPORTUNITIES_PAGE_SIZE,
        cursor: lastVisible,
      });
      if (requestCounterRef.current !== requestId) {
        return;
      }
      setItems((prev) => {
        const seenIds = new Set(prev.map((item) => item.id));
        const appended = page.items.filter((item) => !seenIds.has(item.id));
        return [...prev, ...appended];
      });
      setHasMore(page.hasMore);
      setLastVisible(page.lastVisible);
    } catch (error) {
      if (requestCounterRef.current !== requestId) {
        return;
      }
      setErrorMessage(
        formatFirestoreQueryErrorMessage(
          error,
          'Unable to load additional opportunities right now.'
        )
      );
    } finally {
      if (requestCounterRef.current === requestId) {
        setIsLoadingMore(false);
      }
    }
  };

  const updateFilters = (patch: Partial<OpportunityFilterState>) => {
    const nextFilters: OpportunityFilterState = {
      ...filters,
      ...patch,
    };
    setSearchParams(buildSearchParamsFromFilters(nextFilters), {
      replace: true,
    });
  };

  const handleReset = () => {
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const hasActiveFilters =
    filters.query.trim() !== '' ||
    filters.category !== 'all' ||
    filters.type !== 'all' ||
    filters.format !== 'all' ||
    filters.location.trim() !== '' ||
    filters.status !== 'active';

  const filteredItems = useMemo(
    () => filterOpportunities(items, filters),
    [items, filters]
  );

  const currentSearchString = searchParams.toString();
  const directorySearch = currentSearchString ? `?${currentSearchString}` : '';

  const activeField =
    filters.category === 'all'
      ? null
      : STARTING_FIELDS.find((field) => field.id === filters.category) ?? null;

  const selectedCategoryTitle = activeField
    ? activeField.title
    : 'All 7 starting categories';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="grid grid-cols-1 gap-8 border-b border-[#E5DFD3] pb-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
            Public Discovery · Live Firestore Opportunities
          </p>
          <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#181B22] sm:text-4xl">
            Opportunities Directory
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#545A68]">
            {activeField
              ? activeField.summary
              : 'Explore real opportunities published by campus groups and partner organisations. Every listing shows publisher attribution (“Created by [Organisation Name]”) separately from organisation verification status.'}
          </p>
        </div>

        <div className="lg:col-span-5">
          <FieldVisualBanner
            category={filters.category}
            aspectClassName="aspect-[16/9]"
            badgeText={selectedCategoryTitle}
            className="rounded-xl border border-[#E5DFD3] shadow-sm"
          />
        </div>
      </div>

      <section
        aria-label="Filter opportunities"
        className="mt-8 rounded-xl border border-[#E5DFD3] bg-white p-5 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              htmlFor="opportunity-search"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Search keyword
            </label>
            <div className="relative mt-2">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#545A68]"
                aria-hidden="true"
              />
              <input
                id="opportunity-search"
                type="search"
                value={filters.query}
                onChange={(event) => updateFilters({ query: event.target.value })}
                placeholder="Topic, organiser, or eligibility..."
                className="min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] py-2 pr-3 pl-9 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="opportunity-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Starting category
            </label>
            <select
              id="opportunity-category"
              value={filters.category}
              onChange={(event) =>
                updateFilters({ category: event.target.value as FieldCategoryId })
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              <option value="all">All 7 starting categories</option>
              {STARTING_FIELDS.map((field) => (
                <option key={field.id} value={field.id}>
                  {field.title}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="opportunity-type"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Opportunity type
            </label>
            <select
              id="opportunity-type"
              value={filters.type}
              onChange={(event) =>
                updateFilters({
                  type: event.target.value as OpportunityTypeFilter,
                })
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              {OPPORTUNITY_TYPES.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption === 'all' ? 'All opportunity types' : typeOption}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="opportunity-location"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Location
            </label>
            <div className="relative mt-2">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#545A68]"
                aria-hidden="true"
              />
              <input
                id="opportunity-location"
                type="search"
                value={filters.location}
                onChange={(event) =>
                  updateFilters({ location: event.target.value })
                }
                placeholder="e.g. OAU Campus, SUB, Remote..."
                className="min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] py-2 pr-3 pl-9 text-sm text-[#181B22] placeholder:text-[#545A68]/70"
              />
            </div>
          </div>

          <div className="md:col-span-6">
            <label
              htmlFor="opportunity-status"
              className="block text-xs font-semibold uppercase tracking-wider text-[#545A68]"
            >
              Status
            </label>
            <select
              id="opportunity-status"
              value={filters.status}
              onChange={(event) =>
                updateFilters({
                  status: event.target.value as OpportunityStatusFilter,
                })
              }
              className="mt-2 min-h-[44px] w-full rounded-md border border-[#E5DFD3] bg-[#FBF9F5] px-3 py-2 text-sm text-[#181B22]"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-[#E5DFD3] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Filter by attendance format"
            className="flex flex-wrap items-center gap-2"
          >
            {FORMAT_OPTIONS.map((option) => {
              const isActive = filters.format === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => updateFilters({ format: option.value })}
                  aria-pressed={isActive}
                  className={`min-h-[44px] rounded-md px-3.5 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#162A4C] text-white'
                      : 'border border-[#E5DFD3] bg-[#FBF9F5] text-[#545A68] hover:bg-[#F3EFE6] hover:text-[#181B22]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center gap-1.5 self-start rounded-md px-3 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap shrink-0 sm:self-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          )}
        </div>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="mt-8 flex flex-col gap-4 rounded-xl border border-[#B45309]/40 bg-[#FEF3C7]/40 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-[#181B22]">
                Could not load published opportunities
              </p>
              <p className="mt-1 text-sm text-[#545A68]">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadInitial(filters.category)}
            className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] transition-colors duration-150 whitespace-nowrap shrink-0 sm:self-auto"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && (
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-xs tabular-nums text-[#545A68]" aria-live="polite">
            Showing {filteredItems.length} of {items.length} loaded published{' '}
            {items.length === 1 ? 'opportunity' : 'opportunities'} ·{' '}
            {selectedCategoryTitle}
          </p>
          <p className="text-xs text-[#545A68]">
            {filters.status === 'active'
              ? 'Default view shows Open and Upcoming opportunities.'
              : `Status filter: ${STATUS_OPTIONS.find((s) => s.value === filters.status)?.label}`}
          </p>
        </div>
      )}

      {!isLoading && !errorMessage && hasMore && (
        <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#545A68]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[#162A4C]"
              aria-hidden="true"
            />
            <p>
              Showing filters across the {items.length} most recently updated
              published opportunities loaded so far. Additional published
              opportunities exist in Firestore.
            </p>
          </div>
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={() => void handleLoadMore()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-4 py-2 text-xs font-semibold text-[#162A4C] hover:bg-[#FBF9F5] disabled:opacity-60 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            {isLoadingMore ? 'Loading more...' : 'Load more listings'}
          </button>
        </div>
      )}

      <section aria-label="Published opportunities list" className="mt-6">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E5DFD3] bg-white p-6"
              >
                <div className="h-4 w-48 rounded bg-[#F3EFE6]" />
                <div className="mt-4 h-6 w-3/4 rounded bg-[#F3EFE6]" />
                <div className="mt-3 h-4 w-full rounded bg-[#F3EFE6]" />
                <div className="mt-2 h-4 w-5/6 rounded bg-[#F3EFE6]" />
                <div className="mt-6 h-4 w-1/2 rounded bg-[#F3EFE6]" />
              </div>
            ))}
          </div>
        ) : filteredItems.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {filteredItems.map((opportunity) => (
                <OpportunityCard
                  key={opportunity.id}
                  opportunity={opportunity}
                  directorySearch={directorySearch}
                  showCategoryBanner={filters.category === 'all'}
                />
              ))}
            </div>

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  disabled={isLoadingMore}
                  onClick={() => void handleLoadMore()}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[#E5DFD3] bg-white px-6 py-2.5 text-sm font-semibold text-[#162A4C] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors duration-150"
                >
                  {isLoadingMore
                    ? 'Loading more published listings...'
                    : 'Load more published listings'}
                </button>
              </div>
            )}
          </>
        ) : !errorMessage ? (
          <div className="rounded-xl border border-[#E5DFD3] bg-[#F3EFE6]/50 p-7 sm:p-10">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-wider text-[#B45309]">
                {items.length === 0
                  ? 'No Published Listings Found'
                  : 'No Matching Loaded Opportunities'}
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-[#181B22]">
                {items.length === 0
                  ? filters.category === 'all'
                    ? 'No published opportunities are live yet'
                    : `No published opportunities in ${selectedCategoryTitle} yet`
                  : 'No loaded opportunities match your current filters'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#545A68]">
                {items.length === 0
                  ? 'Campus Signal never invents placeholder events, organisations, or registration links. Published listings created by approved campus organisers will appear here as soon as they are published.'
                  : `Currently ${items.length} published ${items.length === 1 ? 'opportunity is' : 'opportunities are'} loaded for ${selectedCategoryTitle}, including closed or expired listings if you switch the status filter. Reset your filters or adjust the status view to inspect all loaded records.`}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#162A4C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A68] transition-colors duration-150 whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Reset all filters</span>
                  </button>
                )}

                {hasMore && (
                  <button
                    type="button"
                    disabled={isLoadingMore}
                    onClick={() => void handleLoadMore()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#162A4C] hover:bg-[#FBF9F5] disabled:opacity-60 transition-colors duration-150 whitespace-nowrap"
                  >
                    <span>
                      {isLoadingMore ? 'Loading more...' : 'Load more listings'}
                    </span>
                  </button>
                )}

                <Link
                  to={ROUTES.FIELDS}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-medium text-[#181B22] hover:bg-[#FBF9F5] transition-colors duration-150 whitespace-nowrap"
                >
                  <span>Browse Starting Fields</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                {roleStatus.organiserStatus === 'active' && (
                  <Link
                    to={ROUTES.ORGANISER}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E5DFD3] bg-white px-5 py-2.5 text-sm font-semibold text-[#162A4C] hover:bg-[#FBF9F5] transition-colors duration-150 whitespace-nowrap"
                  >
                    <span>Open Organiser Portal</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <ApprovedCommunityExperiences category={filters.category} />
    </div>
  );
}
