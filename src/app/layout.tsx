import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import { Preloader } from "@/components/preloader/preloader";
import { RealtimeProvider } from "@/components/realtime/realtime-provider";
import { siteConfig } from "@/config/site";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
// Poppins is the typeface of the foodli wordmark; Inter keeps long text easy to read.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name}: Home-cooked food from cooks near you`,
    template: `%s · ${siteConfig.name}`,
  },
  description: siteConfig.description,
};

export const viewport: Viewport = {
  themeColor: "#eb1531",
};

export default function RootLayout({ children, auth }: LayoutProps<"/">) {
  return (
    // Browser extensions add attributes to <html> and <body> before React loads; that is not a bug here.
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${poppins.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <Preloader />
        <RealtimeProvider />
        {children}
        {auth}
      </body>
    </html>
  );
}
