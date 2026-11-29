"use client";

type IdleCardProps = {
  city: string | null | undefined;
  hospitalName: string | null | undefined;
  onChangeLocation?: () => void;
  inert?: boolean;
};

export function IdleCard({
  city,
  hospitalName,
  onChangeLocation,
  inert = false,
}: IdleCardProps) {
  return (
    <div
      className="mid mid--c"
      inert={inert}
      aria-hidden={inert || undefined}
    >
      <div className="loc">
        <span>{city ?? ""}</span>
        <b>{hospitalName ?? ""}</b>
        <button
          className="t-link loc__chg"
          type="button"
          onClick={onChangeLocation}
        >
          Change location
        </button>
      </div>
    </div>
  );
}
