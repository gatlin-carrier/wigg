// TMDB's own logo file, from https://www.themoviedb.org/about/logos-attribution
const TMDB_LOGO =
  'https://www.themoviedb.org/assets/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg';

/**
 * TMDB's API terms require this notice and logo in a credits section.
 * Keep the logo less prominent than WIGG's own name.
 */
export function Credits() {
  return (
    <section aria-labelledby="credits-heading" className="mt-6 space-y-2 text-sm text-muted-foreground">
      <h4 id="credits-heading" className="font-medium">
        Credits
      </h4>
      <a
        href="https://www.themoviedb.org"
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-6 items-center"
      >
        <img src={TMDB_LOGO} alt="TMDB" width={92} height={12} className="h-3 w-auto" />
      </a>
      <p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
    </section>
  );
}
