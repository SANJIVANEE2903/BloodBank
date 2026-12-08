'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarker {
  id: string;
  title: string;
  subtitle?: string;
  lat: number;
  lng: number;
  kind: 'blood_bank' | 'hospital' | 'camp' | 'coverage';
}

export default function LeafletMapInner({
  markers,
  center = [18.5204, 73.8567],
  zoom = 12,
  heightClass = 'h-72',
}: {
  markers: MapMarker[];
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current).setView(center, zoom);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const colors: Record<MapMarker['kind'], string> = {
      blood_bank: '#06b6d4',
      hospital: '#ef4444',
      camp: '#10b981',
      coverage: '#3b82f6',
    };

    markers.forEach((m) => {
      if (m.kind === 'coverage') {
        L.circle([m.lat, m.lng], {
          radius: 2200,
          color: '#3b82f6',
          fillColor: '#3b82f6',
          fillOpacity: 0.14,
          weight: 1,
        })
          .bindPopup(`<strong>${m.title}</strong><br/>${m.subtitle || ''}`)
          .addTo(map);
      } else {
        L.circleMarker([m.lat, m.lng], {
          radius: 9,
          color: '#ffffff',
          weight: 2,
          fillColor: colors[m.kind],
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<strong>${m.title}</strong>${m.subtitle ? `<br/><span>${m.subtitle}</span>` : ''}<br/><a href="https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}" target="_blank" rel="noopener noreferrer">Open Route Navigation</a>`
          )
          .addTo(map);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [markers, center, zoom]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-xl border border-cyan-500/20 ${heightClass}`}
    />
  );
}
