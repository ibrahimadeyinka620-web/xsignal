interface BrandEmblemProps {
  className?: string;
}

export function BrandEmblem({ className = 'h-8 w-8' }: BrandEmblemProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="8" fill="#1E3A68" />
      <path
        d="M18 8L29 13.5L18 19L7 13.5L18 8Z"
        stroke="#F59E0B"
        strokeWidth="2"
        strokeLinejoin="round"
        fill="#F59E0B"
        fillOpacity="0.16"
      />
      <path
        d="M11.5 16.2V22.5C11.5 24.4 14.4 26 18 26C21.6 26 24.5 24.4 24.5 22.5V16.2"
        stroke="#FBF9F5"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M28.5 14.5V21.5"
        stroke="#F59E0B"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="28.5" cy="23" r="1.5" fill="#F59E0B" />
    </svg>
  );
}
