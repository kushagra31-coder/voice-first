const ANGLES = [0, 60, 120, 180, 240, 300];

/** The Haan mark: six red bars around a centre. Bars carry the `st-bar` class for animation. */
export function HaanMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      {ANGLES.map((a) => (
        <g key={a} transform={`translate(100 100) rotate(${a})`}>
          <rect className="st-bar" x="12" y="4" width="56" height="20" rx="10" fill="#E5402B" />
        </g>
      ))}
    </svg>
  );
}
