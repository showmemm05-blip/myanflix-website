import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Match the type scale in app/globals.css. Otherwise a following text color
// replaces a custom size (and its weight) when components compose classes.
const mergeClasses = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "display", "title", "section-title", "card-title", "body", "meta",
        "caption", "label", "overline", "button", "kicker", "body-muted",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return mergeClasses(clsx(inputs));
}
