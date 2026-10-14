import type { Metadata } from "next";
import PicksView from "./picks-view";

export const metadata: Metadata = {
  title: "ur bags · find ur coffee",
};

export default function PicksPage() {
  return (
    <div className="flex flex-1 justify-center py-16">
      <PicksView />
    </div>
  );
}
