"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function RecenterOnChange({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [lat, lng, map]);
  return null;
}

export default function LocationPicker({ lat, lng, onSelect }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[220px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] flex items-center justify-center text-xs text-[var(--ink-muted)]">
        Loading map pin picker...
      </div>
    );
  }

  return (
    <div className="h-[220px] w-full rounded-[8px] overflow-hidden border border-[var(--border-hairline)] relative z-0">
      <MapContainer center={[lat, lng]} zoom={12} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <RecenterOnChange lat={lat} lng={lng} />
        <MapClickHandler onSelect={onSelect} />
        <CircleMarker
          center={[lat, lng]}
          radius={9}
          pathOptions={{
            color: "#FFFFFF",
            weight: 2,
            fillColor: "#0E6B47",
            fillOpacity: 0.95,
          }}
        />
      </MapContainer>
    </div>
  );
}
