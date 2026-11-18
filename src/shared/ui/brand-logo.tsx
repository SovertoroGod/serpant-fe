export function BrandLogo({ className = 'size-10' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M13 4H8a4 4 0 0 0-4 4v5m31-9h5a4 4 0 0 1 4 4v5M4 35v5a4 4 0 0 0 4 4h5m22 0h5a4 4 0 0 0 4-4v-5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M31 14c-2-4-15-4-16 3-1 8 18 5 18 13 0 7-12 9-17 4" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      <path d="M26 11c2-2 8-1 9 2 1 3-3 6-6 5l-4-2Z" fill="currentColor" />
      <circle cx="31" cy="13.5" r="1" className="fill-forest" />
    </svg>
  );
}
