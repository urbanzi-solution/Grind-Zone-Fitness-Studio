"use client";

import { useState } from "react";

const variants = {
  primary:
    "bg-gradient-to-r from-[var(--primary)] to-[var(--primary-light)] text-white shadow-[0_18px_50px_rgba(124,58,237,0.45)] hover:shadow-[0_22px_60px_rgba(124,58,237,0.5)]",
  secondary:
    "border border-white/20 bg-transparent text-white/85 hover:border-white/50 hover:text-white",
};

export default function AuthButton({
  children,
  variant = "primary",
  className = "",
  credentials,
  onSuccess,
  onError,
  ...props
}) {
  const variantClasses = variants[variant] ?? variants.primary;
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event?.preventDefault();

    const username = credentials?.username?.trim();
    const password = credentials?.password;

    if (!username || !password) {
      onError?.("Please provide username and password.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "Login failed");
      }

      onSuccess?.(data);
    } catch (error) {
      onError?.(error.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      disabled={loading || props.disabled}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-70 ${variantClasses} ${className}`}
      onClick={handleLogin}
      {...props}
    >
      {loading ? "Signing in..." : children}
    </button>
  );
}
