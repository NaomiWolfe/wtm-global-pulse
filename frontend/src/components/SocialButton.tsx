import { SOCIAL_ICONS, SOCIAL_LABELS, type SocialKind } from "../lib/social";

export interface SocialButtonProps {
  href: string;
  label: string;
  kind: SocialKind;
}

export const SocialButton = ({ href, label, kind }: SocialButtonProps) => {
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
