import { cn } from "@/lib/utils";

// Titles and fallback descriptions can be Burmese in either site language.
const MYANMAR_SCRIPT = /\p{Script=Myanmar}/u;

export const heroLabelClass = "text-sm leading-5 font-semibold text-fg-body desk:text-xl desk:leading-7 desk:font-extrabold desk:text-fg";
export const heroMetaClass = "app-media-hero-meta desk:text-[17px] desk:leading-6 desk:font-semibold";

export function heroTitleSpacing(title: string) {
  return MYANMAR_SCRIPT.test(title) ? "desk:leading-[1.75] desk:tracking-normal" : "desk:leading-[1.15]";
}

export function heroTitleClass(title: string) {
  return cn("desk:text-display desk:line-clamp-2 desk:wrap-anywhere", heroTitleSpacing(title));
}

export function heroSynopsisClass(description: string) {
  return cn(
    "desk:max-w-full desk:text-lg desk:text-balance",
    MYANMAR_SCRIPT.test(description) ? "desk:leading-8" : "desk:leading-7",
  );
}
