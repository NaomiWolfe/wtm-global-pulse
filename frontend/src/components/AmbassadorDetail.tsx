import { useEffect, useState, type ReactElement } from "react";

import type { Ambassador } from "../types/ambassador";
import { getInitials } from "../lib/initialsAvatar";
import { Button } from "../ui/Button";
import {
  CloseIcon,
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

export interface AmbassadorDetailProps {
  ambassador: Ambassador;
  onClose?: () => void;
}

export const AmbassadorDetail = ({ ambassador, onClose }: AmbassadorDetailProps) => {
  const { _id, name, photo_url, bio, location, expertise, social } = ambassador;
  const initials = getInitials(name);
  const headingId = `ambassador-name-${_id}`;
  const [expanded, setExpanded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    setExpanded(false);
  }, [photo_url, _id]);

  const [preview, rest] = splitAtSentence(bio, 2);
  const hasMore = rest.length > 0;

  return (
    <article
      aria-labelledby={headingId}
      className="relative flex h-full flex-col overflow-hidden bg-white"
    >
      {onClose && (
        <Button
          variant="ghost"
          size="icon-md"
          onClick={onClose}
          aria-label="Close details"
          className="absolute top-3 right-3 z-10 bg-white/95 shadow-sm"
        >
          <CloseIcon className="size-4" />
        </Button>
      )}
      <div className="flex-1 overflow-y-auto">
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          {photo_url && !imgFailed ? (
            <>
              <img
                src={photo_url}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl"
              />
              <img
                src={photo_url}
                alt=""
                onError={() => setImgFailed(true)}
                className="relative h-full w-full object-contain"
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="wtm-brand-gradient absolute inset-0 flex items-center justify-center text-5xl font-bold text-white"
            >
              {initials}
            </div>
          )}
          <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-wtm-blue shadow-sm">
            <PinIcon className="size-3" />
            <span className="uppercase tracking-wide">
              {location.city ? `${location.city}, ` : ""}
              {location.country}
            </span>
          </div>
        </div>

        <div className="px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-wtm-blue">
            WTM Ambassador
          </p>
          <h2 id={headingId} className="mt-4 text-2xl font-bold leading-tight text-wtm-black">
            {name}
          </h2>

        {(social.linkedin || social.twitter || social.github) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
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

        <div className="mt-4 text-sm leading-relaxed text-wtm-black">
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
          <ul
            aria-label="Expertise"
            className="mt-6 flex list-none flex-wrap gap-1.5 p-0"
          >
            {expertise.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-wtm-seafoam px-3 py-1 text-xs font-semibold text-wtm-black"
              >
                {tag}
              </li>
            ))}
          </ul>
        )}
        </div>
      </div>
    </article>
  );
};

interface SocialButtonProps {
  href: string;
  label: string;
  kind: SocialKind;
}

const SocialButton = ({ href, label, kind }: SocialButtonProps) => {
  const Icon = SOCIAL_ICONS[kind];
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-semibold text-wtm-charcoal transition-colors hover:bg-wtm-charcoal hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wtm-blue"
    >
      <Icon className="size-4" />
      {SOCIAL_LABELS[kind]}
    </a>
  );
};
