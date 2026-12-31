import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight, Clock, TrendingUp, Users, User, Search as SearchIcon } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import ThemeToggle from "@/components/ThemeToggle";
import HeaderSearch from "@/components/search/HeaderSearch";
import { Credits } from "@/components/layout/Credits";
import { isFeatureFlagEnabled } from "@/lib/featureFlags";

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

const Index = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [searchParams] = useSearchParams();
  const isWigg2Enabled = isFeatureFlagEnabled("wigg-2-0", {
    search: searchParams.toString(),
  });
  const [titleQuery, setTitleQuery] = useState("");
  const [tipDismissed, setTipDismissed] = useState(readHomepageHintDismissed);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isWigg2Enabled) return;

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
  }, [isWigg2Enabled]);

  const handleTitleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleQuery.trim()) return;
    const params = new URLSearchParams({ q: titleQuery });
    const ff = searchParams.get("ff");
    if (ff) params.set("ff", ff);
    navigate(`/search?${params.toString()}`);
  };

  if (isWigg2Enabled) {
    return (
      <div className="min-h-screen bg-[#141631] font-sans text-white antialiased flex flex-col">
        <header className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3 sm:px-6">
          <span className="bg-gradient-to-r from-[#b794f6] via-[#c084fc] to-[#e879f9] bg-clip-text font-mono text-sm font-medium tracking-[0.3em] text-transparent">
            WIGG
          </span>
          {user ? (
            <Link
              to="/profile"
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-white/15 px-3 text-sm text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3c13a]"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Profile</span>
            </Link>
          ) : (
            <Link
              to="/auth"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/15 px-4 text-sm text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3c13a]"
            >
              Log in
            </Link>
          )}
        </header>
        <section
          className="flex flex-1 flex-col items-center justify-center px-4 py-5 text-center sm:py-8"
          aria-labelledby="hero-heading"
        >
          <div className="mx-auto w-full max-w-2xl">
            <p className="mb-3 flex items-center justify-center gap-2.5 font-mono text-[10px] tracking-[0.2em] text-slate-400 sm:text-[11px]">
              <span
                aria-hidden="true"
                className="wigg-pulse-dot h-1.5 w-1.5 shrink-0 rounded-full bg-[#f3c13a]"
              />
              COMMUNITY PACING INDEX
            </p>
            <h1
              id="hero-heading"
              className="font-display text-[2.85rem] font-normal leading-[1.03] tracking-[-0.02em] text-white sm:text-6xl md:text-7xl"
            >
              <span className="block sm:inline">When does it</span>{" "}
              <em className="whitespace-nowrap bg-gradient-to-r from-[#b794f6] via-[#c084fc] to-[#e879f9] bg-clip-text pr-1 font-normal italic text-transparent">
                get good?
              </em>
            </h1>
            <p className="mx-auto mt-2.5 max-w-md text-sm text-slate-300/90 sm:text-base">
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
                    <stop offset="0%" stopColor="#6d719f" />
                    <stop offset="44%" stopColor="#a78bfa" />
                    <stop offset="100%" stopColor="#e879f9" />
                  </linearGradient>
                </defs>
                <line
                  x1="4"
                  y1="50"
                  x2="476"
                  y2="50"
                  stroke="rgba(255,255,255,0.1)"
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
                    stroke="rgba(255,255,255,0.16)"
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
                  <circle cx="236" cy="41.4" r="7" fill="#141631" stroke="#a78bfa" strokeWidth="1.5" />
                  <circle cx="236" cy="41.4" r="2.5" fill="#f3c13a" />
                </g>
              </svg>
              <div className="relative mt-1 h-3 font-mono text-[10px] tracking-[0.14em] text-slate-400">
                <span className="absolute left-0 top-0">THE SLOW PART</span>
                <span className="absolute left-[49%] top-0 -translate-x-1/2 text-purple-200/80">
                  THE TURN
                </span>
              </div>
            </div>

            <form
              role="search"
              aria-label="Title search"
              onSubmit={handleTitleSearch}
              className="mx-auto flex w-full max-w-xl items-center gap-1 rounded-2xl border border-white/15 bg-[#1b1e40] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_18px_40px_-24px_rgba(0,0,0,0.85)] transition-colors duration-200 ease-out hover:border-white/25 focus-within:border-transparent focus-within:ring-2 focus-within:ring-[#f3c13a] focus-within:ring-offset-2 focus-within:ring-offset-[#141631]"
            >
              <SearchIcon className="ml-3 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              <label htmlFor="wigg2-title-search" className="sr-only">
                Search for a title
              </label>
              <input
                ref={searchInputRef}
                id="wigg2-title-search"
                type="search"
                value={titleQuery}
                onChange={(e) => setTitleQuery(e.target.value)}
                placeholder="Search titles…"
                enterKeyHint="search"
                className="h-11 min-w-0 flex-1 rounded-lg bg-transparent px-3 text-base text-white placeholder:text-slate-400 focus-visible:outline-none sm:h-12 [&::-webkit-search-cancel-button]:hidden"
              />
              {!titleQuery && (
                <kbd
                  aria-hidden="true"
                  className="mr-1.5 hidden h-6 min-w-6 select-none items-center justify-center rounded-md border border-white/15 bg-white/5 px-1.5 font-mono text-xs text-slate-300 sm:inline-flex"
                >
                  /
                </kbd>
              )}
              <Button
                type="submit"
                size="lg"
                className="h-11 min-h-11 shrink-0 rounded-xl bg-purple-600 px-4 text-sm font-semibold text-white shadow-none transition-colors duration-200 ease-out hover:bg-purple-500 focus-visible:ring-2 focus-visible:ring-[#f3c13a] focus-visible:ring-offset-0 sm:px-6"
              >
                Search
              </Button>
            </form>

            {!tipDismissed && (
              <aside
                aria-label="Getting started tip"
                className="mx-auto mt-3 flex w-full max-w-xl items-center justify-between gap-3 rounded-r-xl border-l-2 border-[#f3c13a]/70 bg-white/[0.03] px-3.5 py-1 text-left text-xs text-slate-300 sm:text-sm"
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
                  className="min-h-11 shrink-0 px-2 text-xs text-slate-400 underline-offset-4 hover:bg-transparent hover:text-white hover:underline sm:text-sm"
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
                <Link
                  key={shortcut.label}
                  to={
                    searchParams.get("ff")
                      ? `${shortcut.to}&ff=${encodeURIComponent(searchParams.get("ff")!)}`
                      : shortcut.to
                  }
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/15 bg-transparent px-3.5 font-mono text-xs tracking-wide text-slate-100 transition-colors duration-200 ease-out hover:border-white hover:bg-white hover:text-[#141631] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3c13a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141631] sm:px-5 sm:text-sm"
                >
                  {shortcut.label}
                </Link>
              ))}
            </nav>
          </div>
        </section>
        <footer className="py-3">
          <div className="container mx-auto px-4 text-center [&_section]:mt-0 [&_h4]:text-xs [&_h4]:text-slate-400 [&_p]:text-xs [&_p]:text-slate-400">
            <Credits />
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="bg-gradient-hero relative overflow-hidden hero-section" aria-labelledby="hero-heading">
        <div className="absolute inset-0 bg-black/10" aria-hidden="true"></div>
        <div className="relative container mx-auto px-4 py-16 md:py-24">
          <div className="absolute right-4 top-4 z-10 flex items-center gap-3">
            <HeaderSearch />
            <ThemeToggle />
          </div>
          <div className="text-center max-w-3xl mx-auto">
            <h1 id="hero-heading" className="text-4xl md:text-6xl font-bold text-white mb-6 leading-tight">
              When does it get good?
            </h1>
            <p className="text-xl md:text-2xl text-white/90 mb-8 leading-relaxed">
              Track and share how long it takes for movies, shows, books, and more to become worth your time.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                variant="hero" 
                size="lg" 
                className="text-lg px-8 py-4 h-auto"
                onClick={() => navigate("/dashboard")}
              >
                Explore Dashboard
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              {user ? (
                <Button
                  variant="outline"
                  size="lg"
                  className="text-lg px-8 py-4 h-auto bg-white/10 text-white border-white/20 hover:bg-white/20"
                  onClick={signOut}
                >
                  <User className="mr-2 h-5 w-5" aria-hidden />
                  Sign Out
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="lg"
                  className="text-lg px-8 py-4 h-auto bg-white/10 text-white border-white/20 hover:bg-white/20"
                  onClick={() => navigate("/auth")}
                >
                  <User className="mr-2 h-5 w-5" aria-hidden />
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 border-b border-border/50" aria-labelledby="stats-heading">
        <div className="container mx-auto px-4">
          <h2 id="stats-heading" className="sr-only">
            Why WIGG helps you choose what to watch
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="bg-gradient-primary bg-clip-text text-transparent">
                <Clock className="h-12 w-12 mx-auto mb-4 text-primary" aria-hidden />
              </div>
              <h3 className="font-semibold text-xl mb-2">Save Time</h3>
              <p className="text-muted-foreground">Know before you commit hours to new media</p>
            </div>
            <div className="text-center">
              <div className="bg-gradient-primary bg-clip-text text-transparent">
                <TrendingUp className="h-12 w-12 mx-auto mb-4 text-primary" aria-hidden />
              </div>
              <h3 className="font-semibold text-xl mb-2">Find Quality</h3>
              <p className="text-muted-foreground">Discover which shows are worth the investment</p>
            </div>
            <div className="text-center">
              <div className="bg-gradient-primary bg-clip-text text-transparent">
                <Users className="h-12 w-12 mx-auto mb-4 text-primary" aria-hidden />
              </div>
              <h3 className="font-semibold text-xl mb-2">Share Insights</h3>
              <p className="text-muted-foreground">Help others with your viewing experience</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16" aria-labelledby="features-heading">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 id="features-heading" className="text-3xl md:text-4xl font-bold mb-6">
              How It Works
            </h2>
            <p className="text-xl text-muted-foreground mb-12">
              Simple, community-driven insights about when media becomes engaging
            </p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              <div className="space-y-4">
                <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center text-white font-bold text-lg mx-auto">
                  1
                </div>
                <h3 className="font-semibold">Browse</h3>
                <p className="text-sm text-muted-foreground">
                  Explore popular games, movies, TV shows, and books
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center text-white font-bold text-lg mx-auto">
                  2
                </div>
                <h3 className="font-semibold">Track</h3>
                <p className="text-sm text-muted-foreground">
                  Log how long it takes for content to get good
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center text-white font-bold text-lg mx-auto">
                  3
                </div>
                <h3 className="font-semibold">Share</h3>
                <p className="text-sm text-muted-foreground">
                  Help others by sharing your experience
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="w-12 h-12 bg-gradient-primary rounded-full flex items-center justify-center text-white font-bold text-lg mx-auto">
                  4
                </div>
                <h3 className="font-semibold">Discover</h3>
                <p className="text-sm text-muted-foreground">
                  Find your next favorite based on community insights
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-subtle" aria-labelledby="cta-heading">
        <div className="container mx-auto px-4 text-center">
          <h2 id="cta-heading" className="text-3xl md:text-4xl font-bold mb-4">
            Ready to discover when it gets good?
          </h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join the community and start tracking media that's worth your time
          </p>
          <Button 
            variant="default" 
            size="lg" 
            className="text-lg px-8 py-4 h-auto"
            onClick={() => navigate("/dashboard")}
          >
            Get Started Now
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 py-8">
        <div className="container mx-auto px-4 text-center">
          <h3 className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent mb-2">
            WIGG
          </h3>
          <p className="text-muted-foreground text-sm">
            When It Gets Good - Track media worth your time
          </p>
          <Credits />
        </div>
      </footer>
    </div>
  );
};

export default Index;
