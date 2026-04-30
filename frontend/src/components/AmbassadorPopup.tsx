import { useEffect, useState } from "react";
import type { Ambassador } from "../types/ambassador";
import { getInitials } from "../lib/initialsAvatar";

function splitAtSentence(text: string, n: number): [string, string] {
  const re = /[.!?](?:\s|$)/g;
  let count = 0;
  let match;
  while ((match = re.exec(text)) !== null) {
    if (++count === n) {
      const cut = match.index + 1;
      return [text.slice(0, cut).trim(), text.slice(cut).trim()];
    }
  }
  return [text, ""];
}

type SocialKind = "linkedin" | "twitter" | "github";

const SOCIAL_LABELS: Record<SocialKind, string> = {
  linkedin: "LinkedIn",
  twitter: "X / Twitter",
  github: "GitHub",
};

const SOCIAL_ICON_PROPS = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "currentColor",
  "aria-hidden": true,
} as const;

export interface AmbassadorPopupProps {
  ambassador: Ambassador;
}

export function AmbassadorPopup({ ambassador }: AmbassadorPopupProps) {
  const { _id, name, photo_url, bio, location, expertise, social } = ambassador;
  const initials = getInitials(name);
  const headingId = `ambassador-name-${_id}`;
  const expertiseHeadingId = `ambassador-expertise-${_id}`;
  const [expanded, setExpanded] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    window.matchMedia("(min-width: 640px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const handler = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      setExpanded(false);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  const [preview, rest] = splitAtSentence(bio, isDesktop ? 6 : 2);
  const hasMore = rest.length > 0;

  return (
    <article
      aria-labelledby={headingId}
      className="wtm-popup flex flex-col sm:flex-row w-[min(50rem,90vw)] max-h-[calc(100svh-6rem)] sm:max-h-none overflow-hidden"
    >
      <div className="wtm-popup__photo relative h-52 w-full shrink-0 sm:h-auto sm:w-72 sm:shrink-0 sm:self-stretch">
        {photo_url ? (
          <img
            src={photo_url}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="wtm-brand-gradient absolute inset-0 flex items-center justify-center text-white font-bold text-5xl"
          >
            {initials}
          </div>
        )}
        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-wtm-blue shadow-sm">
          <PinIcon />
          <span className="uppercase tracking-wide">
            {location.city}, {location.country}
          </span>
        </div>
      </div>

      <div className="wtm-popup__body flex-1 flex flex-col px-6 p-5 bg-white min-h-0">
        <div className="shrink-0 pb-1">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-wtm-blue">
            WTM Ambassador
          </p>

          <h2
            id={headingId}
            className="mt-6 mb-0 text-2xl font-bold text-wtm-black leading-tight"
          >
            {name}
          </h2>

          {(social.linkedin || social.twitter || social.github) && (
            <div className="mt-3 flex items-center gap-2">
              {(["linkedin", "twitter", "github"] as const).map((kind) => {
                const href = social[kind];
                if (!href) return null;
                return (
                  <SocialButton
                    key={kind}
                    href={href}
                    label={`${name} on ${SOCIAL_LABELS[kind]}`}
                    kind={kind}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto min-h-0 pb-4">
          <div className="mt-4 text-sm text-wtm-black leading-relaxed">
            <span>{preview}</span>
            {hasMore && (
              <div
                className={`grid transition-[grid-template-rows] duration-[600ms] ease-in-out ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
              >
                <div
                  className={`overflow-hidden transition-opacity duration-[600ms] ease-in-out ${expanded ? "opacity-100" : "opacity-0"}`}
                >
                  <span> {rest}</span>
                </div>
              </div>
            )}
            {hasMore && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="mt-1 block text-wtm-blue underline focus-visible:outline-none"
              >
                {expanded ? "Show Less" : "Read More"}
              </button>
            )}
          </div>

          {expertise.length > 0 && (
            <div className="mt-6">
              <ul
                aria-labelledby={expertiseHeadingId}
                className="mt-2 flex flex-wrap gap-1.5 list-none p-0"
              >
                {expertise.map((tag) => (
                  <li
                    key={tag}
                    className="text-xs font-semibold px-3 py-1 rounded-full text-wtm-black bg-wtm-seafoam"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

interface SocialButtonProps {
  href: string;
  label: string;
  kind: SocialKind;
}

function SocialButton({ href, label, kind }: SocialButtonProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-wtm-charcoal hover:bg-wtm-blue hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wtm-blue"
    >
      <SocialIcon kind={kind} />
      {SOCIAL_LABELS[kind]}
    </a>
  );
}

function PinIcon() {
  return (
    <svg
      width={12}
      height={12}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className="text-wtm-blue"
    >
      <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
    </svg>
  );
}

function SocialIcon({ kind }: { kind: SocialKind }) {
  if (kind === "linkedin") {
    return (
      <svg {...SOCIAL_ICON_PROPS}>
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14zM8.34 18.34V10.5H5.67v7.84h2.67zM7 9.34a1.55 1.55 0 1 0 0-3.1 1.55 1.55 0 0 0 0 3.1zm11.34 9V14c0-2.5-1.34-3.66-3.13-3.66-1.44 0-2.08.79-2.44 1.34V10.5h-2.67c.04.75 0 7.84 0 7.84h2.67v-4.38c0-.24.02-.48.09-.65.19-.48.63-.98 1.36-.98.96 0 1.34.73 1.34 1.8v4.21h2.78z" />
      </svg>
    );
  }
  if (kind === "twitter") {
    return (
      <svg {...SOCIAL_ICON_PROPS}>
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z" />
    </svg>
    );
  }
  return (
    <svg {...SOCIAL_ICON_PROPS}>
      <path d="M12 .5a11.5 11.5 0 0 0-3.63 22.42c.57.1.78-.25.78-.55v-2.1c-3.2.7-3.87-1.36-3.87-1.36-.52-1.32-1.27-1.67-1.27-1.67-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.76 2.69 1.25 3.34.96.1-.74.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.82 1.18 3.08 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.15v3.18c0 .31.21.66.79.55A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  );
}
