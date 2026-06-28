import { useEffect, useState, type ReactElement } from "react";
import type { Ambassador } from "../types/ambassador";
import { getInitials } from "../lib/initialsAvatar";
import {
  GitHubIcon,
  LinkedInIcon,
  PinIcon,
  TwitterIcon,
  type IconProps,
} from "../ui/icons";

const splitAtSentence = (text: string, n: number): [string, string] => {
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  const segments = Array.from(segmenter.segment(text));
  if (segments.length <= n) return [text, ""];
  const first = segments.slice(0, n).map((s) => s.segment).join("").trim();
  const rest = segments.slice(n).map((s) => s.segment).join("").trim();
  return [first, rest];
};

type SocialKind = "linkedin" | "twitter" | "github";

const SOCIAL_LABELS: Record<SocialKind, string> = {
  linkedin: "LinkedIn",
  twitter: "X / Twitter",
  github: "GitHub",
};

const SOCIAL_ICONS: Record<SocialKind, (props: IconProps) => ReactElement> = {
  linkedin: LinkedInIcon,
  twitter: TwitterIcon,
  github: GitHubIcon,
};

export interface AmbassadorPopupProps {
  ambassador: Ambassador;
}

export function AmbassadorPopup({ ambassador }: AmbassadorPopupProps) {
  const { _id, name, photo_url, bio, location, expertise, social } = ambassador;
  const initials = getInitials(name);
  const headingId = `ambassador-name-${_id}`;
  const [expanded, setExpanded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    window.matchMedia("(min-width: 640px)").matches
  );
  useEffect(() => {
    setImgFailed(false);
  }, [photo_url]);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const handler = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches);
      setExpanded(false);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  const [preview, rest] = splitAtSentence(bio, isDesktop ? 2 : 1);
  const hasMore = rest.length > 0;

  return (
    <article
      aria-labelledby={headingId}
      className="wtm-popup flex flex-col sm:flex-row w-[min(38rem,90vw)] max-h-[calc(100svh-8rem)] sm:max-h-none overflow-hidden"
    >
      <div className="wtm-popup__photo relative h-40 w-full shrink-0 overflow-hidden sm:h-auto sm:w-72 sm:shrink-0 sm:self-stretch">
        {photo_url && !imgFailed ? (
          <>
            <img
              src={photo_url}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl sm:hidden"
            />
            <img
              src={photo_url}
              alt=""
              onError={() => setImgFailed(true)}
              className="relative h-full w-full object-contain sm:absolute sm:inset-0 sm:object-cover"
            />
          </>
        ) : (
          <div
            aria-hidden="true"
            className="wtm-brand-gradient absolute inset-0 flex items-center justify-center text-white font-bold text-5xl"
          >
            {initials}
          </div>
        )}
        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-wtm-blue shadow-sm">
          <PinIcon className="size-3" />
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
                aria-label="Expertise"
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
  const Icon = SOCIAL_ICONS[kind];
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-wtm-charcoal hover:bg-wtm-charcoal hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wtm-blue"
    >
      <Icon className="size-4" />
      {SOCIAL_LABELS[kind]}
    </a>
  );
}
