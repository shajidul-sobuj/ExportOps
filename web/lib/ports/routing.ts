import { WORLD_PORTS, type PortRegion, type WorldPort } from './world-ports';

export const DEFAULT_ORIGIN_PORT: WorldPort =
  WORLD_PORTS.find((p) => p.locode === 'BDCGP') ?? WORLD_PORTS[0];

export const DEFAULT_DEST_PORT: WorldPort =
  WORLD_PORTS.find((p) => p.locode === 'DEHAM') ?? WORLD_PORTS[1];

const BY_LOCODE = new Map<string, WorldPort>();
const BY_CODE = new Map<string, WorldPort>();

for (const port of WORLD_PORTS) {
  BY_LOCODE.set(port.locode.toUpperCase(), port);
  BY_CODE.set(port.code.toUpperCase(), port);
}

/** Resolve any free-text port string (UN/LOCODE, 3-letter code, city, country, or alias) */
export function resolveWorldPort(
  raw: string | null | undefined,
  isOrigin = false
): WorldPort {
  const clean = (raw ?? '').trim();
  if (!clean) return isOrigin ? DEFAULT_ORIGIN_PORT : DEFAULT_DEST_PORT;

  const upper = clean.toUpperCase();
  const exactLocode = BY_LOCODE.get(upper);
  if (exactLocode) return exactLocode;

  const exactCode = BY_CODE.get(upper);
  if (exactCode) return exactCode;

  const lower = clean.toLowerCase();

  // Check exact city / port name / alias substring matches (longest alias first for specificity)
  let best: { port: WorldPort; score: number } | null = null;
  for (const port of WORLD_PORTS) {
    const candidates = [
      port.locode.toLowerCase(),
      port.code.toLowerCase(),
      port.name.toLowerCase(),
      port.city.toLowerCase(),
      ...port.aliases.map((a) => a.toLowerCase()),
    ];
    for (const c of candidates) {
      if (!c) continue;
      if (lower === c) {
        return port;
      }
      if (lower.includes(c) && c.length >= 3) {
        const score = c.length + (c === port.city.toLowerCase() ? 10 : 0);
        if (!best || score > best.score) {
          best = { port, score };
        }
      }
    }
  }
  if (best) return best.port;

  // Country fallback
  for (const port of WORLD_PORTS) {
    if (lower.includes(port.country.toLowerCase())) {
      return port;
    }
  }

  return isOrigin ? DEFAULT_ORIGIN_PORT : DEFAULT_DEST_PORT;
}

export function getPortByLocode(locode: string): WorldPort | undefined {
  return BY_LOCODE.get(locode.trim().toUpperCase());
}

export function searchWorldPorts(
  query: string,
  region?: PortRegion | 'All'
): WorldPort[] {
  const q = query.trim().toLowerCase();
  return WORLD_PORTS.filter((p) => {
    if (region && region !== 'All' && p.region !== region) return false;
    if (!q) return true;
    return (
      p.locode.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.country.toLowerCase().includes(q) ||
      p.region.toLowerCase().includes(q) ||
      p.aliases.some((a) => a.toLowerCase().includes(q))
    );
  });
}

/** Format WGS-84 coordinates cleanly as e.g. "22.33°N, 91.81°E" */
export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}

/** Great-circle Haversine distance in kilometers */
export function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function kmToNauticalMiles(km: number): number {
  return Math.round(km / 1.852);
}

export interface MaritimeCorridor {
  waypoints: [number, number][];
  corridorName: string;
  seaDistanceKm: number;
  seaDistanceNm: number;
}

/**
 * Generates authentic maritime sea-lane waypoints ([lon, lat]) avoiding overland crossings
 * (e.g., Bay of Bengal → Sri Lanka → Bab el-Mandeb → Suez Canal → Gibraltar → North Europe).
 */
export function buildMaritimeCorridor(
  origin: WorldPort,
  dest: WorldPort
): MaritimeCorridor {
  const start: [number, number] = [origin.lon, origin.lat];
  const end: [number, number] = [dest.lon, dest.lat];

  if (origin.locode === dest.locode) {
    return {
      waypoints: [start, end],
      corridorName: 'Local Terminal',
      seaDistanceKm: 0,
      seaDistanceNm: 0,
    };
  }

  const pts: [number, number][] = [start];
  let corridorName = 'Direct Ocean Corridor';

  const isBayOfBengalOrigin = origin.lon >= 82 && origin.lon <= 95 && origin.lat >= 15 && origin.lat <= 26;
  const isWestboundToEuropeOrUseast =
    isBayOfBengalOrigin && (dest.region === 'Europe' || (dest.region === 'North America' && dest.lon > -98));
  const isMiddleEastDest = isBayOfBengalOrigin && dest.region === 'Middle East';
  const isEastboundAsiaOceania =
    isBayOfBengalOrigin &&
    (dest.region === 'Southeast Asia' || dest.region === 'East Asia' || dest.region === 'Oceania');
  const isUsWestCoastFromAsia =
    origin.lon >= 65 && dest.region === 'North America' && dest.lon <= -98;
  const isAfricaSouthEast =
    isBayOfBengalOrigin && dest.region === 'Africa' && dest.lat < 20;

  if (isWestboundToEuropeOrUseast) {
    pts.push([85.5, 12.0]); // Bay of Bengal exit
    pts.push([80.1, 5.4]); // South of Sri Lanka / Colombo approach
    pts.push([60.0, 12.8]); // Arabian Sea
    pts.push([43.3, 12.7]); // Bab el-Mandeb
    pts.push([37.8, 21.8]); // Central Red Sea
    pts.push([32.4, 30.8]); // Suez Canal

    if (dest.region === 'North America') {
      pts.push([14.5, 36.2]); // Central Med
      pts.push([-5.6, 35.95]); // Strait of Gibraltar
      pts.push([-40.0, 38.5]); // North Atlantic
      corridorName = 'Suez · North Atlantic Lane';
    } else if (dest.lat > 46 || dest.lon < -5) {
      pts.push([14.0, 36.2]); // Strait of Sicily
      pts.push([-5.6, 35.95]); // Strait of Gibraltar
      pts.push([-9.8, 43.2]); // Cape Finisterre
      if (dest.lat > 48.5) {
        pts.push([-3.5, 49.4]); // English Channel
        if (dest.lon > 12) {
          pts.push([7.2, 55.8]); // Skagerrak / Baltic entry
        }
      }
      corridorName = 'Suez · North Europe Lane';
    } else {
      pts.push([21.0, 35.6]); // East Med
      corridorName = 'Suez · Mediterranean Lane';
    }
  } else if (isMiddleEastDest) {
    pts.push([85.0, 11.5]);
    pts.push([80.0, 5.5]);
    pts.push([62.0, 18.0]);
    if (dest.locode === 'AEJEA' || dest.locode === 'QADOH') {
      pts.push([56.4, 26.3]); // Strait of Hormuz
      corridorName = 'Indian Ocean · Gulf Lane';
    } else if (dest.locode === 'SAJED' || dest.locode === 'EGPSD') {
      pts.push([43.3, 12.7]);
      corridorName = 'Arabian Sea · Red Sea Lane';
    } else {
      corridorName = 'Arabian Sea Lane';
    }
  } else if (isEastboundAsiaOceania) {
    pts.push([95.5, 9.5]); // Andaman Sea
    pts.push([100.2, 3.8]); // Strait of Malacca
    pts.push([103.85, 1.22]); // Singapore Strait
    if (dest.region === 'Oceania') {
      pts.push([115.5, -8.8]); // Lombok / Timor Sea
      pts.push([138.0, -12.0]);
      corridorName = 'Malacca · Oceania Lane';
    } else if (dest.region === 'East Asia') {
      pts.push([113.0, 13.5]); // South China Sea
      if (dest.lat > 32) {
        pts.push([123.5, 27.5]); // East China Sea
      }
      corridorName = 'Malacca · East Asia Lane';
    } else {
      corridorName = 'Bay of Bengal · Malacca Lane';
    }
  } else if (isUsWestCoastFromAsia) {
    // Keep route cleanly inside 2D Natural Earth projection via Suez/Panama or Atlantic
    pts.push([80.1, 5.4]);
    pts.push([43.3, 12.7]);
    pts.push([32.4, 30.8]);
    pts.push([-5.6, 35.95]);
    pts.push([-79.5, 9.0]); // Panama Canal
    corridorName = 'Suez · Panama · USWC Lane';
  } else if (isAfricaSouthEast) {
    pts.push([80.1, 5.4]);
    pts.push([54.0, -6.0]); // Western Indian Ocean
    if (dest.lon < 15) {
      pts.push([18.4, -34.5]); // Cape of Good Hope
      corridorName = 'Indian Ocean · Cape Lane';
    } else {
      corridorName = 'Indian Ocean · East Africa Lane';
    }
  }

  pts.push(end);

  let totalKm = 0;
  for (let i = 1; i < pts.length; i += 1) {
    totalKm += haversineKm(pts[i - 1], pts[i]);
  }
  const seaDistanceKm = Math.round(totalKm);

  return {
    waypoints: pts,
    corridorName,
    seaDistanceKm,
    seaDistanceNm: kmToNauticalMiles(seaDistanceKm),
  };
}
