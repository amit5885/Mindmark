/**
 * Mindmark's mark: a bookmark ribbon with a round hole, a thought kept in
 * place. Drawn on a 24-unit grid so it stays crisp at small sizes. Decorative:
 * the name is always written next to it.
 */
export function Logo({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path
        fillRule="evenodd"
        d="M6.5 2.5h11A1.5 1.5 0 0 1 19 4v16.6a.9.9 0 0 1-1.42.73L12 17.3l-5.58 4.03A.9.9 0 0 1 5 20.6V4a1.5 1.5 0 0 1 1.5-1.5ZM12 12.25a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5Z"
      />
    </svg>
  );
}
