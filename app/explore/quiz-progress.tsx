const TOTAL_STEPS = 4;

export default function QuizProgress({ step }: { step: number }) {
  return (
    <div
      className="mb-5 flex flex-col items-center gap-2"
      aria-label={`question ${step} of ${TOTAL_STEPS}`}
    >
      <p className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-foreground/45">
        {step} of {TOTAL_STEPS}
      </p>
      <ol className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: TOTAL_STEPS }, (_, index) => (
          <li
            key={index}
            className={`h-1.5 w-7 rounded-full ${
              index < step ? "bg-terracotta" : "bg-[#ead9c4]"
            }`}
          />
        ))}
      </ol>
    </div>
  );
}
