import { Package, Sparkles } from "lucide-react";
import Logo from "@/assets/svg/Logo";

export default function Loading() {
  return (
    <main className="relative grid min-h-svh place-items-center overflow-hidden bg-accent px-5 py-12 text-secondary">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/2 size-96 -translate-x-1/2 rounded-full bg-brand-orange/8 blur-3xl" />
        <div className="absolute -right-32 -bottom-40 size-96 rounded-full bg-brand/7 blur-3xl" />
      </div>

      <output
        aria-live="polite"
        aria-label="Loading ParcelFlow"
        className="relative block w-full max-w-sm"
      >
        <span className="sr-only">
          Loading. Preparing your ParcelFlow page.
        </span>

        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5">
            <span className="size-10 drop-shadow-[0_8px_18px_rgba(242,110,44,0.2)]">
              <Logo />
            </span>
            <span className="font-heading text-2xl font-extrabold tracking-tight">
              Parcel<span className="text-brand-orange">Flow</span>
            </span>
          </div>

          <div className="relative mt-14 grid size-32 place-items-center">
            <div className="absolute inset-0 rounded-full border border-brand/8" />
            <div className="absolute inset-2 rounded-full border border-dashed border-brand-orange/35 motion-safe:animate-spin motion-safe:animation-duration-[18s]">
              <span className="absolute left-1/2 -top-1 size-2 -translate-x-1/2 rounded-full bg-brand-orange shadow-[0_0_12px_var(--brand-orange)]" />
            </div>
            <div className="absolute inset-5 rounded-full bg-brand-orange/10 motion-safe:animate-pulse" />
            <span className="relative grid size-16 place-items-center rounded-2xl bg-brand text-white shadow-[0_16px_34px_-16px_rgba(15,32,86,0.65)] ring-1 ring-white/10">
              <Package
                aria-hidden="true"
                className="size-8 text-brand-orange"
                strokeWidth={1.8}
              />
            </span>
            <Sparkles
              aria-hidden="true"
              className="absolute top-2 right-1 size-4 text-brand-orange motion-safe:animate-pulse"
            />
          </div>

          <h1 className="mt-8 font-heading text-lg font-bold tracking-tight">
            Preparing your page
          </h1>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-secondary/60">
            Getting everything ready for a smooth delivery experience.
          </p>

          <div aria-hidden="true" className="mt-7 flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-brand-orange motion-safe:animate-pulse" />
            <span className="size-1.5 rounded-full bg-brand-orange/65 motion-safe:animate-pulse motion-safe:[animation-delay:200ms]" />
            <span className="size-1.5 rounded-full bg-brand-orange/35 motion-safe:animate-pulse motion-safe:[animation-delay:400ms]" />
          </div>
        </div>
      </output>
    </main>
  );
}
