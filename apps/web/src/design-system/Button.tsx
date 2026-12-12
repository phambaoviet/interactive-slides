import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./Spinner";

/**
 * Nút theo §3 "Buttons".
 * - Loại: primary | secondary (viền) | ghost | danger | toggle (trạng thái bật/tắt).
 * - Cỡ: sm 32px · md 40px · lg 48px (Student).
 * - Mỗi vùng chỉ 1 nút primary; hành động không đảo ngược dùng danger + hộp thoại xác nhận.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap",
    "rounded-input font-medium transition-colors duration-[var(--dur-fade)]",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-ink hover:bg-primary-hover active:bg-primary-hover",
        secondary: "border border-border bg-surface text-ink hover:bg-neutral-soft active:bg-neutral-soft",
        ghost: "bg-transparent text-ink hover:bg-neutral-soft active:bg-neutral-soft",
        danger: "bg-danger text-white hover:bg-danger-hover active:bg-danger-hover",
        toggle: [
          "border border-border bg-surface text-ink-muted hover:bg-neutral-soft",
          "aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white aria-pressed:hover:bg-ink/90",
        ],
      },
      size: {
        sm: "h-8 px-3 text-sm [&_svg]:size-4",
        md: "h-10 px-4 text-sm [&_svg]:size-4",
        lg: "h-12 px-5 text-base [&_svg]:size-5",
      },
      fullWidth: {
        true: "w-full",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    /** Render thành phần tử con (ví dụ <Link>) theo kiểu shadcn. */
    asChild?: boolean;
    /** Giữ nguyên chữ, thêm spinner và vô hiệu hóa nút. */
    loading?: boolean;
    /** Chỉ dùng với variant="toggle". */
    pressed?: boolean;
  };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    fullWidth,
    asChild = false,
    loading = false,
    pressed,
    disabled,
    children,
    type,
    ...props
  },
  ref,
) {
  const classes = cn(buttonVariants({ variant, size, fullWidth }), className);

  if (asChild) {
    return (
      <Slot ref={ref} className={classes} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={variant === "toggle" ? Boolean(pressed) : undefined}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
});
