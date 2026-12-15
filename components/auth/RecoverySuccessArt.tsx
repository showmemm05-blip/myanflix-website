import { CircleCheck } from "lucide-react";
import { Brand } from "@/components/shared/Brand";

/** The dusk artwork from the mobile password-reset confirmation. */
export function RecoverySuccessArt() {
  return (
    <div className="relative -mx-6 flex min-h-[clamp(235px,42.7svh,360px)] flex-col justify-between overflow-hidden px-6 pt-[18px] pb-3.5">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg viewBox="0 0 390 404" preserveAspectRatio="xMidYMid slice" className="mq-settle size-full">
          <rect width="390" height="404" fill="#2a1b3d" />
          <circle cx="284" cy="128" r="118" fill="#f2b66d" opacity=".12" />
          <circle cx="284" cy="128" r="46" fill="#f2b66d" />
          <path d="M0 270C70 242 140 260 210 238C270 220 330 232 390 216V404H0Z" fill="#3b2752" />
          <path d="M68 262H124L118 251H74Z M80 251C80 230 112 230 112 251Z M93 236L96 194L99 236Z M174 244H206L202 237H178Z M182 237C182 224 198 224 198 237Z M188.5 228L190 204L191.5 228Z" fill="#3b2752" />
          <path d="M0 334C80 320 160 330 240 316C300 306 350 312 390 304V404H0Z M248 318H352L342 302H258Z M266 302H334L326 290H274Z M280 290C280 252 320 252 320 290Z M296 262L300 186L304 262Z" fill="#140c1e" />
          <path d="M40 336L47 336L61 262L57 262Z M59 263C44 250 30 252 18 264C33 257 46 259 58 266Z M59 263C70 248 86 247 98 254C84 252 71 256 60 266Z M59 263C55 246 46 238 34 236C47 243 54 252 57 266Z M59 263C66 249 77 241 89 239C78 246 68 254 61 266Z" fill="#140c1e" />
        </svg>
        <div className="absolute inset-x-0 top-0 h-[120px] bg-[image:var(--mq-scrim-top)]" />
        <div className="absolute inset-x-0 bottom-0 h-[72%] bg-[image:var(--mq-scrim-bottom)]" />
      </div>
      <Brand href={null} className="relative gap-2 [&>span:first-child]:h-6 [&>span:first-child]:w-1.5" wordmarkClassName="max-desk:text-[22px] max-desk:leading-7" />
      <span aria-hidden className="mq-rise relative grid size-16 place-items-center rounded-full bg-money/18 text-money">
        <CircleCheck size={32} />
      </span>
    </div>
  );
}
