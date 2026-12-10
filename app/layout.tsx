import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";

// The app's type (dealt by the taste skill: Geist + Geist Mono)
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "ResEdit AI – AI editor for resumes",
  description:
    "Upload your Word resume, ask for changes in plain English and accept each edit before it's applied. Files are deleted after 2 hours.",
  openGraph: {
    title: "ResEdit AI – AI editor for resumes",
    description:
      "Upload your .docx, ask for changes in plain English and accept each edit before it's applied.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${geist.className} ${geist.variable} ${geistMono.variable} h-full antialiased bg-black text-white`}>
        {children}
        <Script id="clarity" strategy="afterInteractive">{`
          (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "wtiiyw9sw9");
        `}</Script>
      </body>
    </html>
  );
}
