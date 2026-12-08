import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export const ACCENT_COLORS: Record<string, { hex: string; soft: string; ring: string }> = {
  blue: { hex: '#2563eb', soft: '#eff6ff', ring: 'focus-visible:ring-blue-500' },
  indigo: { hex: '#4f46e5', soft: '#eef2ff', ring: 'focus-visible:ring-indigo-500' },
  emerald: { hex: '#059669', soft: '#ecfdf5', ring: 'focus-visible:ring-emerald-500' },
  teal: { hex: '#0d9488', soft: '#f0fdfa', ring: 'focus-visible:ring-teal-500' },
  amber: { hex: '#d97706', soft: '#fffbeb', ring: 'focus-visible:ring-amber-500' },
};
