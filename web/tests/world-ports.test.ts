import { describe, expect, it } from 'vitest';
import {
  buildMaritimeCorridor,
  formatCoordinates,
  getPortByLocode,
  PORT_REGIONS,
  resolveWorldPort,
  searchWorldPorts,
  WORLD_PORTS,
} from '@/lib/ports';

describe('World Ports Registry & Maritime Routing', () => {
  it('contains valid unique UN/LOCODEs and WGS-84 coordinates across all 9 regions', () => {
    expect(WORLD_PORTS.length).toBeGreaterThanOrEqual(60);

    const locodes = new Set<string>();
    const regionsFound = new Set<string>();

    for (const p of WORLD_PORTS) {
      expect(p.locode).toMatch(/^[A-Z]{5}$/);
      expect(locodes.has(p.locode)).toBe(false);
      locodes.add(p.locode);

      expect(p.lat).toBeGreaterThanOrEqual(-90);
      expect(p.lat).toBeLessThanOrEqual(90);
      expect(p.lon).toBeGreaterThanOrEqual(-180);
      expect(p.lon).toBeLessThanOrEqual(180);
      expect(p.name.length).toBeGreaterThan(2);
      expect(p.country.length).toBeGreaterThan(2);
      regionsFound.add(p.region);
    }

    for (const region of PORT_REGIONS) {
      expect(regionsFound.has(region)).toBe(true);
    }
  });

  it('resolves UN/LOCODEs, 3-letter codes, and RMG port aliases accurately', () => {
    expect(resolveWorldPort('BDCGP', true).locode).toBe('BDCGP');
    expect(resolveWorldPort('Chittagong Seaport', true).locode).toBe('BDCGP');
    expect(resolveWorldPort('Mongla', true).locode).toBe('BDMGL');
    expect(resolveWorldPort('Hamburg, Germany', false).locode).toBe('DEHAM');
    expect(resolveWorldPort('Felixstowe UK', false).locode).toBe('GBFXT');
    expect(resolveWorldPort('Port of Los Angeles', false).locode).toBe('USLAX');
    expect(resolveWorldPort('Jebel Ali', false).locode).toBe('AEJEA');
    expect(resolveWorldPort('Rotterdam', false).locode).toBe('NLRTM');
  });

  it('searches ports by text and filters by trading region', () => {
    const bdPorts = searchWorldPorts('Bangladesh', 'South Asia');
    expect(bdPorts.length).toBeGreaterThanOrEqual(5);
    expect(bdPorts.some((p) => p.locode === 'BDCGP')).toBe(true);
    expect(bdPorts.some((p) => p.locode === 'BDMGL')).toBe(true);

    const euOnly = searchWorldPorts('', 'Europe');
    expect(euOnly.every((p) => p.region === 'Europe')).toBe(true);
    expect(euOnly.some((p) => p.locode === 'DEHAM')).toBe(true);
  });

  it('computes realistic maritime sea-lane corridor from Chattogram to Hamburg via Suez', () => {
    const cgp = getPortByLocode('BDCGP')!;
    const ham = getPortByLocode('DEHAM')!;
    const corridor = buildMaritimeCorridor(cgp, ham);

    expect(corridor.waypoints.length).toBeGreaterThan(5);
    expect(corridor.corridorName).toContain('Suez');
    // Real Chattogram -> Hamburg sea voyage via Suez is ~13,500–16,000 km (~7,500–8,500 nm)
    expect(corridor.seaDistanceKm).toBeGreaterThan(12000);
    expect(corridor.seaDistanceNm).toBeGreaterThan(6500);
  });

  it('formats WGS-84 coordinates cleanly', () => {
    expect(formatCoordinates(22.3264, 91.8126)).toBe('22.33°N, 91.81°E');
    expect(formatCoordinates(-33.969, 151.213)).toBe('33.97°S, 151.21°E');
    expect(formatCoordinates(33.7405, -118.272)).toBe('33.74°N, 118.27°W');
  });
});
