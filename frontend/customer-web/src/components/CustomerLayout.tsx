import { useState, type FormEvent, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  ChevronDown,
  LogOut,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, AlertDescription } from './ui/alert';
import { Avatar } from './ui/avatar';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Input } from './ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './ui/sheet';
import { ensureActiveSession } from '../lib/api';
import { logoutSession } from '../lib/authApi';
import { useAuthStore } from '../store/authStore';

interface CustomerLayoutProps {
  children: ReactNode;
}

export function CustomerLayout({ children }: CustomerLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const {
    accessToken,
    refreshToken,
    user,
    transientAuthError,
    setTransientAuthError,
    clearSession,
  } = useAuthStore();

  const hasSession = Boolean(accessToken && refreshToken && user);
  const [signingOut, setSigningOut] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerQuery, setHeaderQuery] = useState('');

  const handleRetrySession = async () => {
    setTransientAuthError(null);
    const ok = await ensureActiveSession();
    if (ok) {
      await queryClient.invalidateQueries();
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logoutSession(refreshToken);
    } catch {
      // Clear local session even if token revocation fails
    } finally {
      clearSession();
      setSigningOut(false);
      setMobileOpen(false);
      navigate('/login', { replace: true });
    }
  };

  const handleHeaderSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = headerQuery.trim();
    setMobileOpen(false);
    navigate(
      trimmed ? `/services?q=${encodeURIComponent(trimmed)}` : '/services',
    );
  };

  const navLinkClass = (path: string) =>
    location.pathname === path ||
    (path !== '/' && location.pathname.startsWith(path))
      ? 'rounded-md bg-primary-subtle px-3 py-1.5 text-sm font-medium text-primary-subtle-foreground transition-colors duration-200'
      : 'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground';

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Services', to: '/services' },
    ...(hasSession
      ? [
          { label: 'Bookings', to: '/bookings' },
          { label: 'Profile', to: '/profile' },
          { label: 'Addresses', to: '/addresses' },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-md"
      >
        Skip to content
      </a>

      <header className="no-print sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4 lg:gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground shadow-xs">
                HS
              </span>
              <span>HomeServe</span>
            </Link>

            <nav
              className="hidden items-center gap-1 lg:flex"
              aria-label="Customer"
            >
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className={navLinkClass(item.to)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <form
            onSubmit={handleHeaderSearch}
            className="hidden max-w-xs flex-1 items-center gap-1.5 md:flex"
            role="search"
            aria-label="Quick service search"
          >
            <div className="relative w-full">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                aria-label="Quick search services"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                placeholder="Search AC, plumbing, cleaning..."
                className="h-9 pl-9 text-xs"
              />
            </div>
          </form>

          <div className="flex items-center gap-2">
            {hasSession && user ? (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="hidden gap-2 px-2 sm:inline-flex"
                    >
                      <span aria-hidden="true">
                        <Avatar name={user.name} size="sm" />
                      </span>
                      <span className="max-w-[120px] truncate text-sm font-medium text-foreground">
                        {user.name}
                      </span>
                      <span className="sr-only">account menu</span>
                      <ChevronDown
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-muted-foreground"
                      />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>
                      <p className="truncate font-semibold text-foreground">
                        {user.name}
                      </p>
                      <p className="truncate text-xs font-normal text-muted-foreground">
                        {user.email}
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/bookings" className="flex items-center gap-2">
                        <CalendarCheck
                          aria-hidden="true"
                          className="h-4 w-4 text-muted-foreground"
                        />
                        My Bookings
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/profile" className="flex items-center gap-2">
                        <User
                          aria-hidden="true"
                          className="h-4 w-4 text-muted-foreground"
                        />
                        Profile &amp; Security
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/addresses" className="flex items-center gap-2">
                        <MapPin
                          aria-hidden="true"
                          className="h-4 w-4 text-muted-foreground"
                        />
                        Saved Addresses
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={signingOut}
                      onSelect={() => {
                        void handleLogout();
                      }}
                      className="text-danger focus:text-danger"
                    >
                      <LogOut aria-hidden="true" className="h-4 w-4" />
                      {signingOut ? 'Logging out...' : 'Logout'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={signingOut}
                  onClick={() => {
                    void handleLogout();
                  }}
                  className="hidden lg:inline-flex"
                >
                  {signingOut ? 'Logging out...' : 'Logout'}
                </Button>
              </>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/login">Sign in</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link to="/register">Register</Link>
                </Button>
              </div>
            )}

            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Open navigation menu"
                >
                  <Menu aria-hidden="true" className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex flex-col">
                <SheetHeader>
                  <SheetTitle>HomeServe</SheetTitle>
                  <SheetDescription>
                    Trusted home repair and maintenance
                  </SheetDescription>
                </SheetHeader>

                <form onSubmit={handleHeaderSearch} className="mt-2 flex gap-2">
                  <Input
                    type="search"
                    aria-label="Mobile search services"
                    value={headerQuery}
                    onChange={(e) => setHeaderQuery(e.target.value)}
                    placeholder="Search services..."
                  />
                  <Button type="submit" size="icon" aria-label="Search">
                    <Search aria-hidden="true" className="h-4 w-4" />
                  </Button>
                </form>

                <nav
                  className="mt-4 flex flex-col gap-1"
                  aria-label="Mobile navigation"
                >
                  {navItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={navLinkClass(item.to)}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>

                <div className="mt-auto border-t border-border pt-4">
                  {hasSession && user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={user.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {user.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        className="w-full"
                        disabled={signingOut}
                        onClick={() => {
                          void handleLogout();
                        }}
                      >
                        <LogOut aria-hidden="true" className="h-4 w-4" />
                        {signingOut ? 'Logging out...' : 'Logout'}
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        asChild
                        onClick={() => setMobileOpen(false)}
                      >
                        <Link to="/login">Sign in</Link>
                      </Button>
                      <Button asChild onClick={() => setMobileOpen(false)}>
                        <Link to="/register">Register</Link>
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6"
      >
        {transientAuthError && (
          <Alert variant="warning" className="no-print mb-6 items-center">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{transientAuthError}</span>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  void handleRetrySession();
                }}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {children}
      </main>

      <footer className="no-print border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-accent" />
              <span>HomeServe Marketplace</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Verified home specialists, transparent INR pricing, and
              OTP-confirmed job completion.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-4 text-xs"
          >
            <Link to="/" className="hover:text-foreground hover:underline">
              Home
            </Link>
            <Link
              to="/services"
              className="hover:text-foreground hover:underline"
            >
              Browse Services
            </Link>
            {hasSession ? (
              <>
                <Link
                  to="/bookings"
                  className="hover:text-foreground hover:underline"
                >
                  My Bookings
                </Link>
                <Link
                  to="/profile"
                  className="hover:text-foreground hover:underline"
                >
                  Account Settings
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hover:text-foreground hover:underline"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="hover:text-foreground hover:underline"
                >
                  Create account
                </Link>
              </>
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
