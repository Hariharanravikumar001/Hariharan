import React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AlertTriangle, Inbox, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ButtonStyleOptions {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function buttonVariants({
  variant = 'primary',
  size = 'md',
  className,
}: ButtonStyleOptions = {}) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
    size === 'sm' && 'min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 text-xs',
    size === 'md' && 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm',
    size === 'lg' && 'min-h-[44px] px-5 py-2.5 text-sm sm:text-base',
    variant === 'primary' &&
      'bg-[var(--accent)] text-white shadow-[0_1px_2px_rgba(37,99,235,0.25)] hover:opacity-95 hover:shadow-[0_4px_12px_-2px_rgba(37,99,235,0.35)]',
    variant === 'secondary' &&
      'bg-[#172B4D] text-white shadow-xs hover:bg-[#0F1E38]',
    variant === 'outline' &&
      'border border-[#CBD5E1] bg-white text-[#172B4D] shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#94A3B8] hover:bg-[#F8FAFC]',
    variant === 'ghost' && 'text-[#475569] hover:bg-[#F5F7FA] hover:text-[#172B4D]',
    variant === 'danger' && 'bg-rose-600 text-white hover:bg-rose-700',
    className
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button {...props} className={buttonVariants({ variant, size, className })}>
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(23,43,77,0.05),0_4px_12px_-4px_rgba(23,43,77,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-[#CBD5E1] hover:shadow-[0_10px_24px_-10px_rgba(23,43,77,0.1)]',
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = 'default',
  className,
}: {
  children: React.ReactNode;
  variant?: 'default' | 'accent' | 'success' | 'warning' | 'danger' | 'outline';
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-medium',
        variant === 'default' && 'bg-[#F5F7FA] text-[#475569] border border-[#E5E7EB]',
        variant === 'accent' && 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[#DBEAFE]',
        variant === 'success' && 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        variant === 'warning' && 'bg-amber-50 text-amber-800 border border-amber-200',
        variant === 'danger' && 'bg-rose-50 text-rose-700 border border-rose-200',
        variant === 'outline' && 'border border-[#E5E7EB] bg-white text-[#475569]',
        className
      )}
    >
      {children}
    </span>
  );
}

export function Input({
  label,
  error,
  className,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const generatedId = React.useId();
  const inputId = id || props.name || generatedId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[#172B4D]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        {...props}
        className={cn(
          'min-h-[42px] w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#172B4D] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20',
          error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
          className
        )}
      />
      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function Textarea({
  label,
  error,
  className,
  id,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }) {
  const generatedId = React.useId();
  const inputId = id || props.name || generatedId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[#172B4D]">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        {...props}
        className={cn(
          'w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#172B4D] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20',
          error && 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20',
          className
        )}
      />
      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function Select({
  label,
  error,
  className,
  id,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string }) {
  const generatedId = React.useId();
  const inputId = id || props.name || generatedId;
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[#172B4D]">
          {label}
        </label>
      )}
      <select
        id={inputId}
        {...props}
        className={cn(
          'min-h-[42px] w-full rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#172B4D] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20',
          error && 'border-rose-500',
          className
        )}
      >
        {children}
      </select>
      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#172B4D]/45 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            'fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-xl focus:outline-none',
            maxWidth
          )}
        >
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
            <DialogPrimitive.Title className="font-display text-lg font-semibold text-[#172B4D]">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close modal"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#172B4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="overflow-y-auto p-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#172B4D]/40 backdrop-blur-[1px]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-[min(88vw,340px)] flex-col border-l border-[#E5E7EB] bg-white shadow-xl focus:outline-none"
        >
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
            <DialogPrimitive.Title className="font-display text-base font-bold text-[#172B4D]">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close navigation menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#475569] hover:bg-[#F5F7FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <X className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto p-4">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm Delete',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <p className="text-sm text-[#475569]">{message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center bg-[#F5F7FA]/60 p-8 text-center">
      <div className="mb-3 rounded-full border border-[#E5E7EB] bg-white p-3 text-[#64748B]">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#172B4D]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#64748B]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-24 animate-pulse rounded-xl bg-[#F5F7FA]" />
      ))}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="border-rose-200 bg-rose-50/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    </Card>
  );
}
