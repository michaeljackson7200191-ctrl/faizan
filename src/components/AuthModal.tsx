import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { AuthResponse, UserRole } from '../shared/types.ts';
import { apiRequest, ApiError } from '../lib/api.ts';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (auth: AuthResponse) => void;
  onDemoLogin: (role: UserRole) => Promise<void>;
  demoLoadingRole: UserRole | null;
}

export function AuthModal({
  initialMode,
  onClose,
  onAuthenticated,
  onDemoLogin,
  demoLoadingRole,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        mode === 'register'
          ? { name, email, password, rollNumber }
          : { email, password };
      const auth = await apiRequest<AuthResponse>(endpoint, {
        method: 'POST',
        body: payload,
      });
      onAuthenticated(auth);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-md rounded-xl border border-[#E5E5E0] bg-white p-6 shadow-xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-md text-[#57534E] transition-colors hover:bg-[#F1F1EC] hover:text-[#141413]"
        >
          <X className="h-4 w-4" />
        </button>

        <h2
          id="auth-modal-title"
          className="font-display text-2xl font-semibold tracking-tight text-[#141413]"
        >
          {mode === 'login' ? 'Sign in to Campus Tiffin' : 'Create Student Account'}
        </h2>
        <p className="mt-1.5 text-sm text-[#57534E]">
          {mode === 'login'
            ? 'Use your campus account to place orders and track tokens.'
            : 'Register as a student to browse the live menu and order ahead.'}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-[#F1F1EC] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`min-h-[38px] rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
              mode === 'login'
                ? 'bg-white text-[#141413] shadow-xs'
                : 'text-[#57534E] hover:text-[#141413]'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`min-h-[38px] rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
              mode === 'register'
                ? 'bg-white text-[#141413] shadow-xs'
                : 'text-[#57534E] hover:text-[#141413]'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-xs font-medium text-[#57534E]"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ananya Patel"
                  className="h-11 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                />
              </div>
              <div>
                <label
                  htmlFor="auth-roll"
                  className="mb-1.5 block text-xs font-medium text-[#57534E]"
                >
                  Roll No. (optional)
                </label>
                <input
                  id="auth-roll"
                  type="text"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  placeholder="CS26-089"
                  className="h-11 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 font-mono text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block text-xs font-medium text-[#57534E]"
            >
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@campus.edu"
              className="h-11 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-[#57534E]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
              className="h-11 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
            />
          </div>

          {error && (
            <p className="rounded-md border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#991B1B]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 w-full items-center justify-center rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] disabled:opacity-60"
          >
            {submitting
              ? mode === 'login'
                ? 'Signing in…'
                : 'Creating account…'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Student Account'}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E5E5E0] pt-4">
          <p className="text-xs font-medium text-[#57534E]">Or try an instant demo role:</p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {(['student', 'staff', 'admin'] as const).map((role) => (
              <button
                key={role}
                type="button"
                disabled={demoLoadingRole !== null}
                onClick={async () => {
                  await onDemoLogin(role);
                  onClose();
                }}
                className="h-10 rounded-lg border border-[#D0D0C8] bg-white px-2 text-xs font-semibold capitalize text-[#141413] transition-colors hover:border-[#15613B] hover:bg-[#EAF4EE] hover:text-[#15613B] disabled:opacity-60 whitespace-nowrap"
              >
                {demoLoadingRole === role ? 'Opening…' : role}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
