import type { Metadata } from "next";
import QuizProgress from "../quiz-progress";
import ProcessPicker from "./process-picker";

export const metadata: Metadata = {
  title: "how do you make ur coffee? · find ur coffee",
};

export default function ProcessPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-2xl flex-col items-center text-center">
        <QuizProgress step={2} />
        <h1 className="font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          how do you make ur coffee?
        </h1>
        <ProcessPicker />
      </main>
    </div>
  );
}
