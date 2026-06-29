import { useEffect, useState } from "react";

import type { Ambassador } from "../types/ambassador";
import { getInitials } from "../lib/initialsAvatar";

export interface AmbassadorListItemProps {
  ambassador: Ambassador;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

export const AmbassadorListItem = ({
  ambassador,
  isSelected,
  onSelect,
}: AmbassadorListItemProps) => {
  const { _id, name, photo_url, location, expertise } = ambassador;
  const initials = getInitials(name);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photo_url]);

  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(_id)}
        aria-pressed={isSelected}
        className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:bg-neutral-100 aria-pressed:bg-wtm-blue/5"
      >
        <div className="relative size-14 shrink-0 overflow-hidden rounded-full bg-neutral-200">
          {photo_url && !imgFailed ? (
            <img
              src={photo_url}
              alt=""
              onError={() => setImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div
              aria-hidden="true"
              className="wtm-brand-gradient absolute inset-0 flex items-center justify-center text-sm font-bold text-white"
            >
              {initials}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-wtm-black">{name}</p>
          <p className="truncate text-xs text-wtm-charcoal">
            {location.city ? `${location.city}, ` : ""}
            {location.country}
          </p>
          {expertise.length > 0 && (
            <p className="mt-1 truncate text-xs text-wtm-charcoal/70">
              {expertise.slice(0, 3).join(" · ")}
              {expertise.length > 3 ? ` · +${expertise.length - 3}` : ""}
            </p>
          )}
        </div>
      </button>
    </li>
  );
};
