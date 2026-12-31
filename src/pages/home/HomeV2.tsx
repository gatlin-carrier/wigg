import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Credits } from "@/components/layout/Credits";
import { Highlight } from "@/components/wigg2/Highlight";
import { PillLink } from "@/components/wigg2/PillLink";
import { SearchBox } from "@/components/wigg2/SearchBox";
import { Wordmark } from "@/components/wigg2/Wordmark";
import { useAuth } from "@/hooks/useAuth";

const HOMEPAGE_HINT_STORAGE_KEY = "wigg:homepage-hint-dismissed:v1";

function readHomepageHintDismissed(): boolean {
  try {
    return window.localStorage.getItem(HOMEPAGE_HINT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function persistHomepageHintDismissed() {
  try {
    window.localStorage.setItem(HOMEPAGE_HINT_STORAGE_KEY, "1");
  } catch {
    // Storage unavailable; still dismiss for the current session.
  }
}

const CATEGORY_SHORTCUTS = [
  { label: "Games", to: "/search?type=games" },
  { label: "TV", to: "/search?type=tv" },
  { label: "Movies", to: "/search?type=movies" },
  { label: "Books", to: "/search?type=books" },
] as const;

const PACING_TICKS = Array.from({ length: 25 }, (_, index) => 4 + index * (472 / 24));

const HEADER_LINK =
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-wz-ink/15 px-3 text-sm text-foreground transition-colors hover:bg-wz-ink/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The WIGG 2.0 home page: one question and one search box. */
export default function HomeV2() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [titleQuery, setTitleQuery] = useState("");
  const [tipDismissed, setTipDismissed] = useState(readHomepageHintDismissed);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleTitleSearch = (e: FormEvent) => {
    e.preventDefault();
    if (!titleQuery.trim()) return;
    const params = new URLSearchParams({ q: titleQuery });
    const ff = searchParams.get("ff");
    if (ff) params.set("ff", ff);
    navigate(`/search?${params.toString()}`);
  };

  return (
    // `wigg2` here too, so the 2.0 colors apply on the very first paint, before the page-wide class is set.
    <div className="wigg2 flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
      <header className="flex items-center justify-between gap-2 border-b border-wz-ink/5 px-4 py-3 sm:px-6">
        <Wordmark dot={false} />
        {user ? (
          <Link to="/profile" className={HEADER_LINK}>
            <User className="h-4 w-4" aria-hidden="true" />
            <span>Profile</span>
          </Link>
        ) : (
          <Link to="/auth" className={`${HEADER_LINK} px-4`}>
            Log in
          </Link>
        )}
      </header>
      <section
        className="flex flex-1 flex-col items-center justify-center px-4 py-5 text-center sm:py-8"
        aria-labelledby="hero-heading"
      >
        <div className="mx-auto w-full max-w-2xl">
          <p className="mb-3 flex items-center justify-center gap-2.5 font-mono text-2xs tracking-[0.2em] text-muted-foreground sm:text-xs">
            <span
              aria-hidden="true"
              className="wigg-pulse-dot h-1.5 w-1.5 shrink-0 rounded-full bg-wz-yellow"
            />
            COMMUNITY PACING INDEX
          </p>
          <h1
            id="hero-heading"
            className="font-display text-[2.85rem] font-normal leading-[1.03] tracking-[-0.02em] text-foreground sm:text-6xl md:text-7xl"
          >
            <span className="block sm:inline-block">When does it</span>{" "}
            <Highlight className="mt-1 inline-block whitespace-nowrap pb-[0.18em]">
              get good?
            </Highlight>
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm text-muted-foreground sm:text-base">
            Find out when a game, show, movie, or book starts to click.
          </p>

          <div
            aria-hidden="true"
            data-testid="pacing-curve"
            className="mx-auto mb-4 mt-3 w-full max-w-md select-none sm:mt-4"
          >
            <svg viewBox="0 0 480 56" className="block h-11 w-full sm:h-12" fill="none">
              <defs>
                <linearGradient id="wigg-curve-stroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" style={{ stopColor: "hsl(var(--muted-foreground))" }} />
                  <stop offset="44%" style={{ stopColor: "rgb(var(--wz-pink))" }} />
                  <stop offset="100%" style={{ stopColor: "rgb(var(--wz-yellow))" }} />
                </linearGradient>
              </defs>
              <line
                x1="4"
                y1="50"
                x2="476"
                y2="50"
                className="stroke-wz-ink/10"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              {PACING_TICKS.map((x, index) => (
                <line
                  key={index}
                  x1={x}
                  y1={index % 4 === 0 ? 46 : 48}
                  x2={x}
                  y2={50}
                  className="stroke-wz-ink/15"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <path
                className="wigg-curve-path"
                pathLength={520}
                d="M 4 48 C 95 49, 175 47, 232 42 C 282 37, 312 14, 366 10 C 405 7, 442 6, 476 6"
                stroke="url(#wigg-curve-stroke)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <g className="wigg-curve-node">
                <circle cx="236" cy="41.4" r="7" className="fill-wz-yellow stroke-wz-ink" strokeWidth="2" />
                <circle cx="236" cy="41.4" r="2.5" className="fill-wz-navy" />
              </g>
            </svg>
            <div className="relative mt-1 h-3 font-mono text-2xs tracking-[0.14em] text-muted-foreground">
              <span className="absolute left-0 top-0">THE SLOW PART</span>
              <span className="absolute left-[49%] top-0 -translate-x-1/2 text-wz-pink">
                THE TURN
              </span>
            </div>
          </div>

          <SearchBox
            id="wigg2-title-search"
            value={titleQuery}
            onChange={setTitleQuery}
            onSubmit={handleTitleSearch}
            inputRef={searchInputRef}
            className="mx-auto max-w-xl"
            hint={
              <kbd
                aria-hidden="true"
                className="mr-1.5 hidden h-6 min-w-6 select-none items-center justify-center rounded-md border border-wz-ink/15 bg-wz-ink/5 px-1.5 font-mono text-xs text-muted-foreground sm:inline-flex"
              >
                /
              </kbd>
            }
          />

          {!tipDismissed && (
            <aside
              aria-label="Getting started tip"
              className="mx-auto mt-3 flex w-full max-w-xl items-center justify-between gap-3 rounded-r-xl border-l-2 border-wz-yellow/70 bg-wz-ink/[0.03] px-3.5 py-1 text-left text-xs text-muted-foreground sm:text-sm"
            >
              <p className="leading-snug">
                Try a title you’re curious about — see where players say it clicks.
              </p>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setTipDismissed(true);
                  persistHomepageHintDismissed();
                }}
                className="min-h-11 shrink-0 px-2 text-xs text-muted-foreground underline-offset-4 hover:bg-transparent hover:text-foreground hover:underline sm:text-sm"
              >
                Dismiss tip
              </Button>
            </aside>
          )}

          <nav
            aria-label="Browse by category"
            className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3"
          >
            {CATEGORY_SHORTCUTS.map((shortcut) => (
              <PillLink
                key={shortcut.label}
                to={
                  searchParams.get("ff")
                    ? `${shortcut.to}&ff=${encodeURIComponent(searchParams.get("ff")!)}`
                    : shortcut.to
                }
              >
                {shortcut.label}
              </PillLink>
            ))}
          </nav>
        </div>
      </section>
      <footer className="py-3">
        <div className="container mx-auto px-4 text-center [&_section]:mt-0 [&_h4]:text-xs [&_h4]:text-muted-foreground [&_p]:text-xs [&_p]:text-muted-foreground">
          <Credits />
        </div>
      </footer>
    </div>
  );
}
