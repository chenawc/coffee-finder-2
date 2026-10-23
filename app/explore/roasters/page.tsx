import type { Metadata } from "next";
import RoastersView from "./roasters-view";

export const metadata: Metadata = {
  title: "your local roasters · find ur coffee",
};

export default function RoastersPage() {
  return (
    <div className="flex flex-1 justify-center py-16">
      <RoastersView />
    </div>
  );
}
