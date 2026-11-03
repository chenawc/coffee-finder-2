import type { Metadata } from "next";
import QuizProgress from "../quiz-progress";
import FlavorPicker from "./flavor-picker";

export const metadata: Metadata = {
  title: "what kind of flavors do you like? · find ur coffee",
};

export default function FlavorsPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-2xl flex-col items-center text-center">
        <QuizProgress step={1} />
        <h1 className="font-display text-3xl font-semibold tracking-wide text-foreground sm:text-4xl">
          what kind of flavors do you like?
        </h1>
        <FlavorPicker />
      </main>
    </div>
  );
}
