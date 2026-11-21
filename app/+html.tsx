import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

// This file is web-only and configures the root HTML document for every web
// page during static rendering. The body of this function only runs in Node.js
// and has no access to the DOM.
//
// SDK 58 injects the page's scripts, styles, and metadata through the server
// document context. They must be rendered or the page ships without its
// JavaScript bundle and never hydrates, so `headNodes` and `bodyNodes` are part
// of the document here rather than left to the default template.
export default function Root({ children }: { children: ReactNode }) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <meta name="theme-color" content="#FAF7F1" />

        {/* Makes ScrollView components behave like their native counterparts. */}
        <ScrollViewStyleReset />

        {headNodes}

        {/* Raw CSS escape hatch so the first paint never flashes white before
            the theme provider reads the stored palette. */}
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

// Matches the Paper theme so the first paint and the app canvas agree. The
// theme provider updates both once stored preferences are read.
const responsiveBackground = `
body {
  background-color: #FAF7F1;
}
@media (prefers-color-scheme: dark) {
  body {
    background-color: #14110E;
  }
}`;
