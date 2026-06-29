import { useEffect, useState } from "react";

import { getInitials } from "../lib/initialsAvatar";

export type AvatarSize = "sm" | "md" | "lg";

export interface AvatarProps {
  name: string;
  photoUrl?: string | null;
  size?: AvatarSize;
  className?: string;
}

const SIZES: Record<AvatarSize, string> = {
  sm: "size-10 text-xs",
  md: "size-14 text-sm",
  lg: "size-20 text-base",
};

export const Avatar = ({
  name,
  photoUrl,
  size = "md",
  className,
}: AvatarProps) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  const sizeClass = SIZES[size];
  const initials = getInitials(name);
  const wrapperClass =
    `relative shrink-0 overflow-hidden rounded-full bg-neutral-200 ${sizeClass}${className ? ` ${className}` : ""}`.trim();

  return (
    <div className={wrapperClass}>
      {photoUrl && !failed ? (
        <img
          src={photoUrl}
          alt=""
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="wtm-brand-gradient absolute inset-0 flex items-center justify-center font-bold text-white"
        >
          {initials}
        </div>
      )}
    </div>
  );
};
