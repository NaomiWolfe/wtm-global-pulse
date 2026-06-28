interface FilterTabProps {
  label: string;
  count: number;
  isActive: boolean;
  onClick: () => void;
}

export function FilterTab({ label, count, isActive, onClick }: FilterTabProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      onClick={onClick}
      data-active={isActive}
      className="relative flex-1 px-4 py-3 text-sm font-medium text-wtm-charcoal/60 data-[active=true]:text-wtm-blue"
    >
      <span>{label}</span>
      {count > 0 && (
        <span
          data-active={isActive}
          className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-neutral-200 px-1.5 text-xs font-semibold text-wtm-charcoal data-[active=true]:bg-wtm-blue data-[active=true]:text-white"
        >
          {count}
        </span>
      )}
      {isActive && (
        <span className="absolute right-4 bottom-0 left-4 h-0.5 rounded-full bg-wtm-blue" />
      )}
    </button>
  );
}
