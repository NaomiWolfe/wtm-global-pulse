import type { ReactElement } from "react";

import {
  GitHubIcon,
  LinkedInIcon,
  TwitterIcon,
  type IconProps,
} from "../ui/icons";

export type SocialKind = "linkedin" | "twitter" | "github";

export const SOCIAL_KINDS: readonly SocialKind[] = ["linkedin", "twitter", "github"];

export const SOCIAL_LABELS: Record<SocialKind, string> = {
  linkedin: "LinkedIn",
  twitter: "X / Twitter",
  github: "GitHub",
};

export const SOCIAL_ICONS: Record<SocialKind, (props: IconProps) => ReactElement> = {
  linkedin: LinkedInIcon,
  twitter: TwitterIcon,
  github: GitHubIcon,
};
