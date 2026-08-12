// @ts-nocheck
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en" style={{ height: "100%" }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* viewport-fit=cover lets the app paint under notches on mobile web.
            No maximum-scale: pinch-zoom stays available. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#FFFDF8" />
        <meta name="color-scheme" content="light" />
        <meta name="description" content="Kvant — flashcards, an AI study tutor, and lecture audio turned into study guides." />
        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body > div:first-child { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; }
              [role="tablist"] [role="tab"] * { overflow: visible !important; }
              [role="heading"], [role="heading"] * { overflow: visible !important; }

              /* Crisper text on desktop displays. */
              html { -webkit-text-size-adjust: 100%; }
              body {
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
                  "Helvetica Neue", Arial, sans-serif;
                overscroll-behavior: none;
              }
              /* Tapping a control shouldn't flash a grey box on mobile web. */
              * { -webkit-tap-highlight-color: transparent; }

              ::selection { background: #FFD35A; color: #0F172A; }

              /* Neo-brutalist scrollbars to match the rest of the chrome. */
              * { scrollbar-width: thin; scrollbar-color: #0F172A #F1F5F9; }
              ::-webkit-scrollbar { width: 12px; height: 12px; }
              ::-webkit-scrollbar-track { background: #F1F5F9; }
              ::-webkit-scrollbar-thumb {
                background: #0F172A;
                border: 3px solid #F1F5F9;
                border-radius: 999px;
              }
              ::-webkit-scrollbar-thumb:hover { background: #334155; }

              /* Visible keyboard focus for people who don't use a pointer. */
              :focus-visible { outline: 3px solid #FFD35A; outline-offset: 2px; }

              @media (prefers-reduced-motion: reduce) {
                * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
              }
            `,
          }}
        />
      </head>
      <body
        style={{
          margin: 0,
          height: "100%",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FFFDF8",
        }}
      >
        {children}
      </body>
    </html>
  );
}
