import { cn } from "@/lib/utils";

// Titles and fallback descriptions can be Burmese in either site language.
const MYANMAR_SCRIPT = /\p{Script=Myanmar}/u;

export const heroLabelClass = "text-[13px] leading-[18px] font-semibold text-fg-body desk:text-xl desk:leading-7 desk:font-extrabold desk:text-fg";
export const heroMetaClass = "app-media-hero-meta max-desk:mt-2.5 max-desk:gap-x-2.5 desk:text-[17px] desk:leading-6 desk:font-semibold";

export function heroTitleSpacing(title: string) {
  return MYANMAR_SCRIPT.test(title) ? "desk:leading-[1.75] desk:tracking-normal" : "desk:leading-[1.15]";
}

export function phoneHeroTitleClass(title: string) {
  return cn(
    "max-desk:wrap-anywhere max-desk:text-[40px] max-desk:font-black max-desk:text-wrap",
    MYANMAR_SCRIPT.test(title)
      ? "max-desk:leading-[56px] max-desk:tracking-normal"
      : "max-desk:leading-[44px] max-desk:tracking-[-1.4px]",
  );
}

export function featuredTitleClass(title: string) {
  return cn(
    "desk:line-clamp-2 desk:wrap-anywhere desk:text-[clamp(48px,5.15vw,90px)] desk:font-black desk:tracking-[-0.052em]",
    heroTitleSpacing(title),
  );
}

export function heroTitleClass(title: string) {
  return cn("desk:text-display desk:line-clamp-2 desk:wrap-anywhere", heroTitleSpacing(title));
}

export function heroSynopsisClass(description: string) {
  return cn(
    "max-desk:mt-2 max-desk:text-sm max-desk:leading-5 max-desk:text-fg-muted desk:max-w-full desk:text-lg desk:text-balance",
    MYANMAR_SCRIPT.test(description) ? "desk:leading-8" : "desk:leading-7",
  );
}
