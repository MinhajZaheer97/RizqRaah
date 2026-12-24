"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import { KARACHI_CENTER } from "@/lib/constants/karachi";
import type { PublicDispatchViewRow } from "@/lib/types/database";

interface KarachiMapProps {
  dispatches: PublicDispatchViewRow[];
}

export default function KarachiMap({ dispatches }: KarachiMapProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[380px] sm:h-[440px] bg-[var(--bg-subtle)] flex items-center justify-center text-xs text-[var(--ink-muted)]">
        Initializing Karachi map...
      </div>
    );
  }

  const uniqueNgos = new Map<
    string,
    { id: string; name: string; area: string; lat: number; lng: number; verified: boolean }
  >();
  const uniqueDonors = new Map<
    string,
    { id: string; name: string; area: string; lat: number; lng: number }
  >();

  dispatches.forEach((d) => {
    if (!uniqueNgos.has(d.ngo_id)) {
      uniqueNgos.set(d.ngo_id, {
        id: d.ngo_id,
        name: d.ngo_org_name,
        area: d.ngo_area,
        lat: d.ngo_lat,
        lng: d.ngo_lng,
        verified: d.ngo_verified,
      });
    }
    if (!uniqueDonors.has(d.donation_id)) {
      uniqueDonors.set(d.donation_id, {
        id: d.donation_id,
        name: d.donor_org_name,
        area: d.donor_area,
        lat: d.donor_lat,
        lng: d.donor_lng,
      });
    }
  });

  const activeRoutes = dispatches.filter((d) =>
    ["matched", "accepted", "picked_up", "delivered"].includes(d.status)
  );

  return (
    <div className="h-[380px] sm:h-[440px] w-full relative z-0">
      <MapContainer
        center={KARACHI_CENTER}
        zoom={12}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Pickup -> Drop-off polylines */}
        {activeRoutes.map((route) => {
          const isDelivered = route.status === "delivered";
          return (
            <Polyline
              key={`line-${route.dispatch_id}`}
              positions={[
                [route.donor_lat, route.donor_lng],
                [route.ngo_lat, route.ngo_lng],
              ]}
              pathOptions={{
                color: isDelivered ? "#0E6B47" : "#1D5B79",
                weight: isDelivered ? 2 : 3.5,
                opacity: isDelivered ? 0.55 : 0.9,
                dashArray: isDelivered ? "6 6" : undefined,
              }}
            />
          );
        })}

        {/* Donor pins */}
        {Array.from(uniqueDonors.values()).map((donor) => (
          <CircleMarker
            key={`donor-${donor.id}`}
            center={[donor.lat, donor.lng]}
            radius={8}
            pathOptions={{
              color: "#FFFFFF",
              weight: 2,
              fillColor: "#B45309",
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <div className="text-xs leading-snug">
                <p className="font-semibold text-[#132018]">{donor.name}</p>
                <p className="text-[#415147]">Donor · {donor.area}</p>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* NGO hub pins */}
        {Array.from(uniqueNgos.values()).map((ngo) => (
          <CircleMarker
            key={`ngo-${ngo.id}`}
            center={[ngo.lat, ngo.lng]}
            radius={9}
            pathOptions={{
              color: "#FFFFFF",
              weight: 2,
              fillColor: ngo.verified ? "#0E6B47" : "#6B7280",
              fillOpacity: 0.95,
            }}
          >
            <Popup>
              <div className="text-xs leading-snug">
                <p className="font-semibold text-[#132018]">{ngo.name}</p>
                <p className="text-[#415147]">
                  {ngo.verified ? "Verified NGO" : "Pending NGO"} · {ngo.area}
                </p>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
