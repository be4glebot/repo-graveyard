/**
 * App-level 404 (server component). The themed body lives in
 * `AppNotFoundCard` (client) so it can read the theme; the root
 * `ThemeProvider` default (night) is left as is.
 */

import AppNotFoundCard from "@/components/scene/AppNotFoundCard";

export default function NotFound() {
  return <AppNotFoundCard />;
}
