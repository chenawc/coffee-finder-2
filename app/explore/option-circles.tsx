import Image from "next/image";
import type { CircleOption } from "@/lib/types";

export default function OptionCircles<Id extends string>({
  legend,
  options,
  selected,
  onSelect,
}: {
  legend: string;
  options: CircleOption<Id>[];
  selected: Id | null;
  onSelect: (id: Id) => void;
}) {
  const threeAcross = options.length === 3;

  return (
    <div
      role="radiogroup"
      aria-label={legend}
      className={`mt-10 grid w-full gap-y-8 ${
        threeAcross
          ? "max-w-2xl grid-cols-3 gap-x-3 sm:gap-x-8"
          : "max-w-lg grid-cols-2 gap-x-6 sm:gap-x-10"
      }`}
    >
      {options.map((option) => {
        const isSelected = selected === option.id;

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(option.id)}
            className="group flex cursor-pointer flex-col items-center gap-3"
          >
            <span
              className={`relative isolate overflow-hidden rounded-full border-4 bg-cream ${
                threeAcross
                  ? "size-28 sm:size-36"
                  : "size-32 sm:size-40"
              } ${
                isSelected
                  ? "border-terracotta shadow-[0_0_0_4px_rgba(196,120,90,0.25)]"
                  : "border-foreground/10 group-hover:border-terracotta/50"
              }`}
            >
              <span className="absolute -inset-[18%]">
                <Image
                  src={option.image}
                  alt=""
                  fill
                  sizes="160px"
                  className="object-cover object-center"
                />
              </span>
            </span>
            <span className="flex flex-col items-center gap-1">
              <span className="font-display text-sm font-semibold tracking-wide text-foreground sm:text-lg">
                {option.label}
              </span>
              {option.description ? (
                <span className="max-w-[11rem] text-center text-xs leading-snug text-foreground/45 sm:max-w-[13rem] sm:text-sm">
                  {option.description}
                </span>
              ) : null}
            </span>
            <span className="sr-only">{option.alt}</span>
          </button>
        );
      })}
    </div>
  );
}
