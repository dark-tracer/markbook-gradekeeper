type Props = { size?: number; className?: string };

export function Logo({ size = 32, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MarkBook logo"
    >
      <rect width="64" height="64" rx="14" fill="#2563EB" />
      {/* Book */}
      <path
        d="M18 18h22a4 4 0 0 1 4 4v22H22a4 4 0 0 1-4-4V18Z"
        fill="white"
        opacity="0.95"
      />
      <path d="M22 22h18v16H22z" fill="#2563EB" opacity="0.12" />
      {/* Check badge */}
      <circle cx="46" cy="46" r="11" fill="#16a34a" stroke="white" strokeWidth="3" />
      <path
        d="M41.5 46.5l3.2 3.2 6-6.4"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
