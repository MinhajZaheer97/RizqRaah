export interface KarachiZone {
  name: string;
  lat: number;
  lng: number;
}

export const KARACHI_CENTER: [number, number] = [24.8934, 67.0641];

export const KARACHI_ZONES: KarachiZone[] = [
  { name: "Gulshan-e-Iqbal", lat: 24.9207, lng: 67.0933 },
  { name: "Bahadurabad", lat: 24.8825, lng: 67.0694 },
  { name: "Nazimabad", lat: 24.9182, lng: 67.0329 },
  { name: "Shahrah-e-Faisal", lat: 24.8644, lng: 67.0715 },
  { name: "Saddar", lat: 24.8607, lng: 67.0291 },
  { name: "Clifton", lat: 24.8138, lng: 67.0300 },
  { name: "PECHS", lat: 24.8719, lng: 67.0595 },
  { name: "North Nazimabad", lat: 24.9372, lng: 67.0422 },
];

export const DEMO_PROFILES = {
  donor: {
    id: "11111111-1111-4111-8111-111111111101",
    label: "Royal Palm Shaadi Hall",
    area: "Gulshan-e-Iqbal",
    role: "donor" as const,
  },
  ngo: {
    id: "22222222-2222-4222-8222-222222222201",
    label: "Saylani Dastarkhwan Gulshan",
    area: "Gulshan-e-Iqbal",
    role: "ngo" as const,
  },
  rider: {
    id: "33333333-3333-4333-8333-333333333301",
    label: "Bilal Ahmed (Rider)",
    area: "Bahadurabad",
    role: "rider" as const,
  },
  admin: {
    id: "44444444-4444-4444-8444-444444444401",
    label: "RizqRaah Dispatch Ops",
    area: "Shahrah-e-Faisal",
    role: "admin" as const,
  },
} as const;
