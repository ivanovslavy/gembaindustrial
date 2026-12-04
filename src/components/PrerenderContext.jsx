import { createContext } from 'react';

// Data handed to components during the build-time prerender only (e.g. the markdown body
// of a blog post, which the browser otherwise loads lazily). Empty in the browser.
export const PrerenderContext = createContext({});
