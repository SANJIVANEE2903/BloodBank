import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { BloodGroup } from '@/types/raktsetu';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Haversine great-circle distance in kilometers between two lat/lng points.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function getGoogleMapsUrl(lat: number, lng: number, label?: string): string {
  const query = encodeURIComponent(label ? `${lat},${lng} (${label})` : `${lat},${lng}`);
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&query=${query}`;
}

export function formatRelativeTime(isoDate: string | null, nowMs: number = Date.now()): string {
  if (!isoDate) return 'Never verified';
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ${diffMin % 60}m ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `${diffDays}d ago`;
}

export function isStockStale(lastVerifiedAt: string | null, nowMs: number = Date.now()): boolean {
  if (!lastVerifiedAt) return true;
  const diffMinutes = (nowMs - new Date(lastVerifiedAt).getTime()) / 60000;
  return diffMinutes > 120; // > 2 hours considered stale
}

export function formatCountdown(expiresAt: string | null, nowMs: number = Date.now()): {
  label: string;
  secondsLeft: number;
  isExpired: boolean;
  isUrgent: boolean;
} {
  if (!expiresAt) {
    return { label: '00:00', secondsLeft: 0, isExpired: true, isUrgent: false };
  }
  const secondsLeft = Math.max(0, Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000));
  if (secondsLeft <= 0) {
    return { label: 'Expired', secondsLeft: 0, isExpired: true, isUrgent: false };
  }
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    secondsLeft,
    isExpired: false,
    isUrgent: secondsLeft <= 600,
  };
}

export function daysUntilExpiry(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const COMPATIBLE_DONORS: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};
