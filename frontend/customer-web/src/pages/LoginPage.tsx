import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card';
import { FormField } from '../components/ui/form-field';
import { Input } from '../components/ui/input';
import { toast } from '../components/ui/toast';
import { extractApiErrorMessage, login } from '../lib/authApi';
import { useAuthStore } from '../store/authStore';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .email('Enter a valid email address'),
  password: z
    .string()
    .min(1, 'Password is required')
    .max(72, 'Password must be at most 72 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const sessionMessage = useAuthStore((state) => state.sessionMessage);
  const clearSessionMessage = useAuthStore(
    (state) => state.clearSessionMessage,
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    clearSessionMessage();
    try {
      const response = await login(values);
      if (response.user.role !== 'CUSTOMER') {
        setServerError('This account does not have CUSTOMER access.');
        return;
      }
      setSession(response);
      toast.success('Welcome back to HomeServe.');
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(
        extractApiErrorMessage(
          error,
          'Unable to sign in right now. Please try again.',
        ),
      );
    }
  };

  return (
    <main className="grid min-h-screen bg-background text-foreground lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-neutral-900 via-primary to-accent p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-accent/30 blur-3xl"
        />

        <Link
          to="/"
          className="relative z-10 inline-flex items-center gap-2 text-lg font-bold tracking-tight"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-sm font-bold backdrop-blur-sm">
            HS
          </span>
          <span>HomeServe</span>
        </Link>

        <div className="relative z-10 max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Reliable home specialists, booked in minutes.
          </h2>
          <p className="text-sm leading-relaxed text-white/85">
            Track your visit from confirmation to completion, verify service
            with your 6-digit OTP, and keep clear INR invoices for every job.
          </p>
          <ul className="space-y-3 text-sm text-white/90">
            <li className="flex items-center gap-3">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>ID-verified professionals checked before onboarding</span>
            </li>
            <li className="flex items-center gap-3">
              <Lock aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>Completion confirmed with your private 6-digit OTP</span>
            </li>
            <li className="flex items-center gap-3">
              <Clock aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>Upfront pricing with instant GST-ready snapshots</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 flex items-center gap-2 text-xs text-white/75">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          <span>Customer portal for Tamil Nadu and regional service zones</span>
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-base font-bold text-foreground"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                HS
              </span>
              <span>HomeServe</span>
            </Link>
            <Link
              to="/services"
              className="text-xs font-medium text-primary hover:underline"
            >
              Browse services
            </Link>
          </div>

          <Card className="shadow-md">
            <CardHeader>
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Customer Sign In
              </p>
              <CardTitle className="text-2xl">Sign in</CardTitle>
              <CardDescription>
                Access your bookings, saved addresses, and service invoices.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {sessionMessage && (
                <Alert variant="warning">
                  <AlertDescription>{sessionMessage}</AlertDescription>
                </Alert>
              )}

              <form
                onSubmit={(e) => {
                  void handleSubmit(onSubmit)(e);
                }}
                className="space-y-4"
                noValidate
              >
                <FormField
                  label="Email"
                  htmlFor="email"
                  error={errors.email?.message}
                  required
                >
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-invalid={Boolean(errors.email)}
                    {...register('email')}
                  />
                </FormField>

                <FormField
                  label="Password"
                  htmlFor="password"
                  error={errors.password?.message}
                  required
                >
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      className="pr-10"
                      aria-invalid={Boolean(errors.password)}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <Eye aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </FormField>

                {serverError && (
                  <Alert variant="danger">
                    <AlertDescription>{serverError}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" loading={isSubmitting} className="w-full">
                  Sign in
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground">
                New to HomeServe?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-primary hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
