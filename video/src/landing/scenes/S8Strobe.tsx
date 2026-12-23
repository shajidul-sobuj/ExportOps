import React from 'react';
import { AbsoluteFill, Freeze, useCurrentFrame } from 'remotion';
import { S1Logo } from './S1Logo';
import { S2Kinetic } from './S2Kinetic';
import { S3Reads } from './S3Reads';
import { S4Mismatch } from './S4Mismatch';
import { S5Rules } from './S5Rules';
import { S6Ledger } from './S6Ledger';
import { S7Numbers } from './S7Numbers';

interface StrobeCut {
  Scene: React.FC;
  localFrame: number;
  duration: number;
}

/**
 * 16 rapid flashes (3-4 frames each = 60 frames = 2 beats at 120 BPM).
 * Re-renders real scene components at fixed local frames via <Freeze> (no screenshots).
 */
const STROBE_CUTS: StrobeCut[] = [
  { Scene: S1Logo, localFrame: 120, duration: 4 },
  { Scene: S2Kinetic, localFrame: 98, duration: 4 },
  { Scene: S2Kinetic, localFrame: 120, duration: 3 },
  { Scene: S2Kinetic, localFrame: 155, duration: 4 },
  { Scene: S3Reads, localFrame: 165, duration: 4 },
  { Scene: S4Mismatch, localFrame: 94, duration: 4 },
  { Scene: S4Mismatch, localFrame: 245, duration: 4 },
  { Scene: S5Rules, localFrame: 140, duration: 3 },
  { Scene: S5Rules, localFrame: 205, duration: 4 },
  { Scene: S5Rules, localFrame: 275, duration: 4 },
  { Scene: S6Ledger, localFrame: 135, duration: 4 },
  { Scene: S6Ledger, localFrame: 270, duration: 4 },
  { Scene: S7Numbers, localFrame: 105, duration: 4 },
  { Scene: S3Reads, localFrame: 110, duration: 3 },
  { Scene: S5Rules, localFrame: 285, duration: 4 },
  { Scene: S2Kinetic, localFrame: 165, duration: 3 },
];

export const S8Strobe: React.FC = () => {
  const frame = useCurrentFrame();

  let cursor = 0;
  let active: StrobeCut = STROBE_CUTS[STROBE_CUTS.length - 1];
  for (const cut of STROBE_CUTS) {
    if (frame >= cursor && frame < cursor + cut.duration) {
      active = cut;
      break;
    }
    cursor += cut.duration;
  }

  const ActiveScene = active.Scene;

  return (
    <AbsoluteFill>
      <Freeze frame={active.localFrame}>
        <ActiveScene />
      </Freeze>
    </AbsoluteFill>
  );
};
