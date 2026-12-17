/**
 * Web stand-in for expo-location (wired up in metro.config.js, web builds only). Everything
 * comes from the real package (permissions and current position work in the browser), except
 * address search, which throws on web: that uses OpenStreetMap's Nominatim instead.
 * iOS/Android use the real package, including the native geocoder.
 */
import type { LocationGeocodedAddress, LocationGeocodedLocation } from "expo-location";

export * from "expo-location";

const NOMINATIM = "https://nominatim.openstreetmap.org";

/** Address or place name -> coordinates. */
export async function geocodeAsync(address: string): Promise<LocationGeocodedLocation[]> {
  const url = `${NOMINATIM}/search?format=jsonv2&limit=1&q=${encodeURIComponent(address)}`;
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) return [];
  const results: { lat: string; lon: string }[] = await response.json();
  return results.map((r) => ({ latitude: Number(r.lat), longitude: Number(r.lon) }));
}

type NominatimAddress = {
  road?: string;
  house_number?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  country?: string;
  postcode?: string;
};

/** Coordinates -> address, in the same shape as expo-location's native result. */
export async function reverseGeocodeAsync(location: {
  latitude: number;
  longitude: number;
}): Promise<LocationGeocodedAddress[]> {
  const url = `${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&lat=${location.latitude}&lon=${location.longitude}`;
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) return [];
  const result: { name?: string; address?: NominatimAddress } = await response.json();
  const a = result.address ?? {};
  return [
    {
      city: a.city ?? a.town ?? a.village ?? null,
      district: null,
      streetNumber: a.house_number ?? null,
      street: a.road ?? null,
      region: a.state ?? null,
      subregion: a.county ?? null,
      country: a.country ?? null,
      postalCode: a.postcode ?? null,
      name: result.name ?? null,
      isoCountryCode: null,
      timezone: null,
      formattedAddress: null,
    },
  ];
}
