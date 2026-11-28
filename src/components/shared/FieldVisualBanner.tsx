import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { STARTING_FIELDS } from '../../config/fields';
import { FieldCategoryId } from '../../types/navigation';

export const HERO_COURTYARD_IMAGE =
  '/src/assets/images/campus_study_hero_1795423342198.jpg';

const CATEGORY_IMAGE_MAP: Partial<
  Record<Exclude<FieldCategoryId, 'all'>, { src: string; alt: string }>
> = {
  'software-digital': {
    src: '/src/assets/images/field_software_digital_1795849296994.jpg',
    alt: 'Editorial campus illustration of students collaborating on software and digital systems in a sunlit university innovation hub',
  },
  'hardware-engineering': {
    src: '/src/assets/images/field_hardware_engineering_1795849297320.jpg',
    alt: 'Editorial campus illustration of engineering students testing a solar-powered robotics rover inside a university workshop',
  },
  'civic-policy': {
    src: '/src/assets/images/field_civic_policy_1795849297533.jpg',
    alt: 'Editorial campus illustration of students gathered in civic dialogue around a sunlit concrete amphitheatre courtyard',
  },
  'research-inquiry': {
    src: '/src/assets/images/field_research_inquiry_1795849298245.jpg',
    alt: 'Editorial campus illustration of undergraduate researchers examining specimens and laboratory notes beside tall sunlit windows',
  },
  'design-storytelling': {
    src: '/src/assets/images/field_design_storytelling_1795849298985.jpg',
    alt: 'Editorial campus illustration of design and journalism students sketching architectural layouts and contact sheets',
  },
  'campus-ventures': {
    src: '/src/assets/images/field_campus_ventures_1795849299411.jpg',
    alt: 'Editorial campus illustration of student founders discussing early-stage prototypes in a shaded concrete campus pavilion',
  },
};

function SportsFieldEditorialSvg() {
  return (
    <svg
      viewBox="0 0 800 600"
      role="img"
      aria-label="Editorial ink-and-wash illustration of a sunlit university athletics track and stadium pavilion"
      className="h-full w-full object-cover"
    >
      <defs>
        <linearGradient id="sportsSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDF6E2" />
          <stop offset="65%" stopColor="#F5E8C8" />
          <stop offset="100%" stopColor="#E9DEC8" />
        </linearGradient>
        <linearGradient id="sportsTrack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C88D4A" />
          <stop offset="100%" stopColor="#A66A2D" />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#sportsSky)" />
      {/* Sun */}
      <circle cx="660" cy="110" r="46" fill="#FDE68A" opacity="0.7" />
      {/* Modernist campus grandstand silhouette */}
      <path
        d="M60 275 L270 215 L270 315 L60 315 Z"
        fill="#DDD5C5"
        stroke="#162A4C"
        strokeWidth="2.5"
      />
      <path
        d="M270 215 L520 245 L520 315 L270 315 Z"
        fill="#ECE5D6"
        stroke="#162A4C"
        strokeWidth="2.5"
      />
      {/* Roof canopy */}
      <path
        d="M45 270 L272 204 L535 238 L525 250 L272 218 L52 282 Z"
        fill="#162A4C"
      />
      {/* Grandstand steps */}
      <line x1="90" y1="286" x2="495" y2="286" stroke="#162A4C" strokeWidth="1.5" opacity="0.55" />
      <line x1="90" y1="298" x2="495" y2="298" stroke="#162A4C" strokeWidth="1.5" opacity="0.55" />
      {/* Campus palms & foliage */}
      <ellipse cx="640" cy="272" rx="68" ry="44" fill="#6F8A5B" stroke="#162A4C" strokeWidth="2" />
      <ellipse cx="705" cy="285" rx="52" ry="38" fill="#829B6B" stroke="#162A4C" strokeWidth="2" />
      <rect x="635" y="295" width="9" height="40" fill="#5D4838" />
      {/* Grass infield */}
      <path d="M0 325 L800 325 L800 600 L0 600 Z" fill="#8BA172" />
      {/* Sweeping athletics track lanes */}
      <path
        d="M-30 430 Q360 330 830 400 L830 555 Q360 475 -30 580 Z"
        fill="url(#sportsTrack)"
        stroke="#162A4C"
        strokeWidth="2.5"
      />
      <path
        d="M-30 468 Q360 368 830 438"
        fill="none"
        stroke="#FBF9F5"
        strokeWidth="2.5"
        opacity="0.85"
      />
      <path
        d="M-30 506 Q360 406 830 476"
        fill="none"
        stroke="#FBF9F5"
        strokeWidth="2.5"
        opacity="0.85"
      />
      <path
        d="M-30 544 Q360 444 830 514"
        fill="none"
        stroke="#FBF9F5"
        strokeWidth="2.5"
        opacity="0.85"
      />
      {/* Stylized student runners */}
      <g stroke="#162A4C" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="290" cy="395" r="11" fill="#4A3222" />
        <path d="M286 408 L296 446 L276 485 M294 446 L316 474 M284 418 L262 434 M292 418 L314 410" fill="none" />
        <path d="M278 408 L302 408 L298 446 L282 446 Z" fill="#162A4C" />

        <circle cx="435" cy="382" r="10.5" fill="#4A3222" />
        <path d="M432 394 L440 430 L421 466 M438 430 L458 456 M430 404 L412 418 M438 404 L457 397" fill="none" />
        <path d="M424 394 L446 394 L443 430 L427 430 Z" fill="#F59E0B" />
      </g>
    </svg>
  );
}

import { OpportunityCategoryValue } from '../../types/opportunity';

interface FieldVisualBannerProps {
  category: FieldCategoryId | OpportunityCategoryValue | string;
  className?: string;
  aspectClassName?: string;
  badgeText?: string;
}

export function FieldVisualBanner({
  category,
  className = '',
  aspectClassName = 'aspect-[4/3]',
  badgeText,
}: FieldVisualBannerProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const fieldTitle =
    category === 'all'
      ? 'Campus Signal Directory'
      : STARTING_FIELDS.find((f) => f.id === category)?.title ?? 'Campus Field';

  if (category === 'sports-physical') {
    return (
      <div
        className={`relative overflow-hidden bg-[#F3EFE6] ${aspectClassName} ${className}`}
      >
        <SportsFieldEditorialSvg />
        {badgeText && (
          <span className="absolute top-3 left-3 rounded bg-[#162A4C]/90 px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide text-[#FBF9F5]">
            {badgeText}
          </span>
        )}
      </div>
    );
  }

  const asset =
    category === 'all'
      ? {
          src: HERO_COURTYARD_IMAGE,
          alt: 'Editorial campus illustration of students reading, discussing, and collaborating in a sunlit university courtyard',
        }
      : CATEGORY_IMAGE_MAP[category as keyof typeof CATEGORY_IMAGE_MAP];

  return (
    <div
      className={`relative overflow-hidden bg-[#F3EFE6] ${aspectClassName} ${className}`}
    >
      {asset && !imageFailed ? (
        <img
          src={asset.src}
          alt={asset.alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F3EFE6] via-[#FBF9F5] to-[#E5DFD3] p-6 text-center">
          <BookOpen className="h-7 w-7 text-[#162A4C]" aria-hidden="true" />
          <p className="mt-2 font-serif text-base font-semibold text-[#181B22]">
            {fieldTitle}
          </p>
        </div>
      )}

      {badgeText && (
        <span className="absolute top-3 left-3 rounded bg-[#162A4C]/90 px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide text-[#FBF9F5]">
          {badgeText}
        </span>
      )}
    </div>
  );
}
