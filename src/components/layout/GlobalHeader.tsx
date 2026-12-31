import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowLeft, User, LogIn } from 'lucide-react';
import HeaderSearch from '@/components/search/HeaderSearch';
import NotificationBell from '@/components/notifications/NotificationBell';
import ThemeToggle from '@/components/ThemeToggle';
import { useHeader } from '@/contexts/HeaderContext';
import { useAuth } from '@/hooks/useAuth';
import { useWigg2Enabled } from '@/hooks/useWigg2Enabled';

export default function GlobalHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { config } = useHeader();
  const { user } = useAuth();
  const [isMobileSearchExpanded, setIsMobileSearchExpanded] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const searchInputId = useId();
  const isWigg2 = useWigg2Enabled();

  const {
    title,
    subtitle,
    showBackButton = true,
    showHomeButton = true,
    rightContent
  } = config;

  // Determine if we should show navigation buttons based on current route
  const isHomePage = location.pathname === '/';
  const isDashboardPage = location.pathname === '/dashboard';
  // React Router gives the first page of a visit the key "default". When the
  // visit started here (a shared link, a new tab), going back would leave
  // WIGG, so Back goes to the dashboard instead.
  const canGoBack = location.key !== 'default';

  const handleBack = () => {
    if (canGoBack) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  };

  const handleHome = () => {
    navigate('/dashboard');
  };

  useEffect(() => {
    if (!isMobileSearchExpanded) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setIsMobileSearchExpanded(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isMobileSearchExpanded]);

  // Don't show header on home page to preserve the hero design
  if (isHomePage) {
    return null;
  }

  return (
    <header
      ref={headerRef}
      className="border-b border-border/50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 left-0 right-0 z-[100] relative"
    >
      <div className="container mx-auto px-4 py-2.5">
        <div className="flex min-w-0 items-center justify-between gap-2">
          {/* Left: Navigation and Title */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-4">
            {/* Navigation Buttons */}
            <nav className="flex items-center gap-2" aria-label="Primary">
              {showBackButton && !isHomePage && !isDashboardPage && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleBack}
                  className="flex items-center gap-2"
                  title="Go back"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  <span className="hidden sm:inline">Back</span>
                </Button>
              )}
            </nav>

            {/* Page Title with smooth compression animation */}
            <div
              className={`flex items-center gap-3 min-w-0 transition-all duration-300 ease-out overflow-hidden ${
                isMobileSearchExpanded
                  ? 'md:flex w-0 opacity-0 scale-x-0'
                  : 'flex w-auto opacity-100 scale-x-100'
              }`}
            >
              {showHomeButton && isWigg2 && (
                <Link
                  to="/"
                  aria-label="WIGG home"
                  className={`shrink-0 rounded-md px-1 py-2 font-mono text-sm font-medium tracking-[0.3em] transition-opacity duration-300 ease-out hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    isMobileSearchExpanded ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  <span aria-hidden="true" className="bg-gradient-to-r from-[#b794f6] via-[#c084fc] to-[#e879f9] bg-clip-text text-transparent">
                    WIGG
                  </span>
                </Link>
              )}
              {showHomeButton && !isWigg2 && (
                <button
                  onClick={handleHome}
                  data-onboarding-target="home-button"
                  className={`w-8 h-8 rounded-full object-cover flex-shrink-0 hover:opacity-80 transition-all duration-300 ease-out ${
                    isMobileSearchExpanded ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
                  }`}
                  type="button"
                  aria-label="Go to dashboard"
                  title="Go to dashboard"
                >
                  <img
                    src="/favicon.png"
                    alt="WIGG Logo"
                    className="w-full h-full rounded-full object-cover"
                    width="32"
                    height="32"
                    decoding="async"
                  />
                </button>
              )}
              {(title || subtitle) && (
                <div
                  className={`min-w-0 transition-all duration-300 ease-out ${
                    isMobileSearchExpanded ? 'w-0 opacity-0 scale-x-0' : 'w-auto opacity-100 scale-x-100'
                  }`}
                >
                  {title && (
                    <h1 className="text-lg sm:text-xl font-bold bg-gradient-primary bg-clip-text text-transparent truncate whitespace-nowrap">
                      {title}
                    </h1>
                  )}
                  {subtitle && (
                    <p className="text-xs sm:text-sm text-muted-foreground truncate whitespace-nowrap">
                      {subtitle}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Mobile search with smooth expansion animation */}
            <div
              className={`md:hidden transition-all duration-300 ease-out overflow-hidden ${
                isMobileSearchExpanded
                  ? 'min-w-0 flex-1 opacity-100 scale-x-100'
                  : 'w-0 opacity-0 scale-x-0'
              }`}
            >
              {isMobileSearchExpanded && (
                <HeaderSearch
                  isExpanded={isMobileSearchExpanded}
                  onToggle={setIsMobileSearchExpanded}
                  inputId={searchInputId}
                />
              )}
            </div>
          </div>

          {/* Right: Search, Custom Content, and Theme Toggle */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {!isMobileSearchExpanded && (
              <HeaderSearch
                isExpanded={isMobileSearchExpanded}
                onToggle={setIsMobileSearchExpanded}
                inputId={searchInputId}
              />
            )}
            {rightContent}

            {user && <NotificationBell />}
            {/* Log In button - only show when not logged in */}
            {!user && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/auth')}
                className="flex shrink-0 items-center gap-1"
                aria-label="Log in"
              >
                <LogIn className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Log In</span>
              </Button>
            )}
            {/* Profile button - only show when logged in */}
            {user && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/profile')}
                className="flex shrink-0 items-center gap-1"
                aria-label="Profile"
              >
                <User className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Profile</span>
              </Button>
            )}

            {/* 2.0 has one look, so there is no theme to switch */}
            {!isWigg2 && (
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
