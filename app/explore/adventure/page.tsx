import type { Metadata } from "next";
import QuizProgress from "../quiz-progress";
import AdventurePicker from "./adventure-picker";

export const metadata: Metadata = {
  title: "how adventurous are you feeling? · find ur coffee",
};

export default function AdventurePage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-2xl flex-col items-center text-center">
        <QuizProgress step={4} />
        <h1 className="font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          how adventurous are you feeling?
        </h1>
        <AdventurePicker />
      </main>
    </div>
  );
}
