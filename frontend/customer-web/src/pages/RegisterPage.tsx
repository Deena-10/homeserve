import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  ShieldCheck,
  Sparkles,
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
import { extractApiErrorMessage, registerCustomer } from '../lib/authApi';
import { useAuthStore } from '../store/authStore';

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name must be at most 120 characters'),
  email: z
    .string()
    .trim()
    .min(1, 'Email is required')
    .max(255, 'Email must be at most 255 characters')
    .email('Enter a valid email address'),
  phone: z
    .string()
    .trim()
    .regex(
      /^(\+91)?[6-9]\d{9}$/,
      'Enter a valid 10-digit Indian mobile number',
    ),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      const response = await registerCustomer(values);
      setSession(response);
      toast.success('Account created. Welcome to HomeServe.');
      navigate('/', { replace: true });
    } catch (error) {
      setServerError(
        extractApiErrorMessage(
          error,
          'Unable to create your account right now.',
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
            One account for every repair and upkeep task.
          </h2>
          <p className="text-sm leading-relaxed text-white/85">
            Save your home addresses once, choose clear upfront pricing, and
            rate specialists after every visit.
          </p>
          <ul className="space-y-3 text-sm text-white/90">
            <li className="flex items-center gap-3">
              <MapPin aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>Save multiple home or office addresses with one tap</span>
            </li>
            <li className="flex items-center gap-3">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>Only admin-approved providers can accept your request</span>
            </li>
            <li className="flex items-center gap-3">
              <Sparkles aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>Electrical, plumbing, AC service, cleaning, and more</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 flex items-center gap-2 text-xs text-white/75">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          <span>Pay on service with digital snapshot invoices</span>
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
                Customer Sign Up
              </p>
              <CardTitle className="text-2xl">Create your account</CardTitle>
              <CardDescription>
                Book vetted professionals for repairs, installation, and care.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <form
                onSubmit={(e) => {
                  void handleSubmit(onSubmit)(e);
                }}
                className="space-y-4"
                noValidate
              >
                <FormField
                  label="Full name"
                  htmlFor="name"
                  error={errors.name?.message}
                  required
                >
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Asha Nair"
                    aria-invalid={Boolean(errors.name)}
                    {...register('name')}
                  />
                </FormField>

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
                    placeholder="asha@example.com"
                    aria-invalid={Boolean(errors.email)}
                    {...register('email')}
                  />
                </FormField>

                <FormField
                  label="Phone"
                  htmlFor="phone"
                  hint="10-digit Indian mobile number (e.g. 9876543210)"
                  error={errors.phone?.message}
                  required
                >
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="9876543210"
                    autoComplete="tel"
                    aria-invalid={Boolean(errors.phone)}
                    {...register('phone')}
                  />
                </FormField>

                <FormField
                  label="Password"
                  htmlFor="password"
                  hint="Use 8 to 72 characters"
                  error={errors.password?.message}
                  required
                >
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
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
                  Register
                </Button>
              </form>

              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-primary hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </main>
  );
}
