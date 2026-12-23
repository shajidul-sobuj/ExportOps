import '../fonts';
import React from 'react';
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile } from 'remotion';
import { COLORS } from '../theme';
import {
  b,
  FPS,
  MUSIC_FILE,
  MUSIC_OFFSET_SEC,
  sceneDuration,
  SCENES,
  sceneStart,
  SceneId,
  TOTAL_FRAMES,
} from './timeline';
import { S1Logo } from './scenes/S1Logo';
import { S2Kinetic } from './scenes/S2Kinetic';
import { S3Reads } from './scenes/S3Reads';
import { S4Mismatch } from './scenes/S4Mismatch';
import { S5Rules } from './scenes/S5Rules';
import { S6Ledger } from './scenes/S6Ledger';
import { S7Numbers } from './scenes/S7Numbers';
import { S8Strobe } from './scenes/S8Strobe';
import { S9Outro } from './scenes/S9Outro';

const SCENE_COMPONENTS: Record<SceneId, React.FC> = {
  S1Logo,
  S2Kinetic,
  S3Reads,
  S4Mismatch,
  S5Rules,
  S6Ledger,
  S7Numbers,
  S8Strobe,
  S9Outro,
};

export const LandingFilm: React.FC = () => {
  const offsetFrames = Math.round(MUSIC_OFFSET_SEC * FPS);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas }}>
      <Audio
        src={staticFile(MUSIC_FILE)}
        startFrom={offsetFrames}
        endAt={offsetFrames + TOTAL_FRAMES}
        volume={(f) =>
          interpolate(f, [TOTAL_FRAMES - b(1), TOTAL_FRAMES], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        }
      />

      {SCENES.map((scene) => {
        const Component = SCENE_COMPONENTS[scene.id];
        return (
          <Sequence
            key={scene.id}
            from={sceneStart(scene.id)}
            durationInFrames={sceneDuration(scene.id)}
            name={scene.id}
          >
            <Component />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
