'use client';

import dynamic from 'next/dynamic';
import type { MapMarker } from './LeafletMapInner';

const LeafletMapInner = dynamic(() => import('./LeafletMapInner'), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 w-full animate-pulse items-center justify-center rounded-xl border border-cyan-500/20 bg-slate-900/70 text-xs text-slate-400">
      Loading OpenStreetMap layer...
    </div>
  ),
});

export function LeafletMap({
  markers,
  center,
  zoom,
  heightClass,
}: {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
}) {
  return <LeafletMapInner markers={markers} center={center} zoom={zoom} heightClass={heightClass} />;
}
