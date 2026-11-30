import type { Metadata } from "next";
import { StoryApp } from "@/components/story/StoryApp";

// Static, client-only story page (screen-recorded for the demo video).
export const metadata: Metadata = {
  title: "Haan · Story",
  robots: { index: false, follow: false },
};

export default function StoryPage() {
  return <StoryApp />;
}
