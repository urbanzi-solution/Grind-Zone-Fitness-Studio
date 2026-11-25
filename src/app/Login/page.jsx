"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthButton from "@/components/AuthButton";
import AuthInput from "@/components/AuthInput";
import AuthLogo from "@/components/AuthLogo";
import { useNotification } from "@/context/NotificationContext";

export default function LoginPage() {
  const router = useRouter();
  const notify = useNotification();
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);

  const canSubmit = useMemo(() => {
    return credentials.username.trim().length > 0 && credentials.password.length > 0;
  }, [credentials]);

  const handleChange = (field) => (event) => {
    setCredentials((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSuccess = (data) => {
    const name = data?.user?.user_name || data?.user_name || "";
    const role = data?.user?.user_role || data?.user_role || "";
    notify(
      "success",
      `Welcome ${name}${role ? ` (${role})` : ""}. Session established for 24h via refresh token.`
    );
    router.push("/Dashboard");
  };

  const handleError = (message) => {
    notify("error", message || "Unable to log in.");
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_12%_18%,rgba(124,58,237,0.22),transparent_35%),radial-gradient(circle_at_85%_12%,rgba(244,63,94,0.16),transparent_30%),#0b0b0e] px-4">
      <div className="header-glow pointer-events-none" aria-hidden />

      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(124,58,237,0.08),rgba(11,11,14,0)_55%)]" aria-hidden />

      <div className="relative z-10 w-full max-w-xl">
        <div className="glass relative overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(145deg,rgba(21,7,43,0.96),rgba(11,11,14,0.94))] px-8 py-10 shadow-[0_30px_120px_rgba(124,58,237,0.25)] sm:px-10 sm:py-12">
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              background:
                "radial-gradient(circle at 25% 20%, rgba(124,58,237,0.35), transparent 35%), radial-gradient(circle at 80% 10%, rgba(244,63,94,0.28), transparent 30%)",
            }}
            aria-hidden
          />

          <div className="relative space-y-8">
            <AuthLogo />

            <div className="space-y-2">
              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Welcome Back</h1>
              <p className="text-sm text-white/65">Log in to your premium fitness experience</p>
            </div>

            <form className="space-y-4" onSubmit={(event) => event.preventDefault()}>
              <AuthInput
                label="Username"
                name="username"
                placeholder="Enter your username"
                value={credentials.username}
                onChange={handleChange("username")}
              />
              <AuthInput
                label="Password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={credentials.password}
                onChange={handleChange("password")}
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="text-white/40 transition hover:text-white/80 focus:outline-none"
                  >
                    {showPassword ? (
                      // Eye-off icon
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      // Eye icon
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                }
              />

              <div className="flex items-center justify-end">
                <Link
                  href="#"
                  className="text-xs font-semibold text-[var(--primary-light)] transition hover:text-white"
                >
                  Forgot Password?
                </Link>
              </div>

              <AuthButton
                credentials={credentials}
                onSuccess={handleSuccess}
                onError={handleError}
                disabled={!canSubmit}
              >
                Login
              </AuthButton>

              <div className="text-center text-xs text-white/55">
                Don&apos;t have an account?
                <Link
                  href="#"
                  className="ml-2 font-semibold text-white transition hover:text-[var(--primary-light)]"
                >
                  Sign Up
                </Link>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
