"use client";

import type { ReactNode } from "react";

type PillProps = {
  children: ReactNode;
  variant?: "red" | "dark" | "listen";
  onClick?: () => void;
  type?: "button" | "submit";
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
};

export function Pill({
  children,
  variant = "red",
  onClick,
  type = "button",
  className,
  ariaLabel,
  disabled = false,
}: PillProps) {
  const variantClass =
    variant === "listen"
      ? "pill pill--listen"
      : variant === "dark"
        ? "pill pill--dark"
        : "pill";
  const merged = className ? `${variantClass} ${className}` : variantClass;

  return (
    <button
      type={type}
      className={merged}
      onClick={onClick}
      aria-label={ariaLabel}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
