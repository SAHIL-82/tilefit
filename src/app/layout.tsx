import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TileFit",
  description:
    "Change the block size of one matrix multiply and see whether it fits on a Trainium2 core and how long it takes. Best-case estimate, not measured on Trainium.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
