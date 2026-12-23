import React from 'react';
import { Composition } from 'remotion';
import { FPS, TOTAL_FRAMES } from './beats';
import { ExportOpsIntro } from './ExportOpsIntro';
import { LandingFilm } from './landing/LandingFilm';
import { FPS as LANDING_FPS, TOTAL_FRAMES as LANDING_TOTAL_FRAMES } from './landing/timeline';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="ExportOpsIntro"
        component={ExportOpsIntro}
        durationInFrames={TOTAL_FRAMES}
        fps={FPS}
        width={1920}
        height={1080}
      />
      <Composition
        id="LandingFilm"
        component={LandingFilm}
        durationInFrames={LANDING_TOTAL_FRAMES}
        fps={LANDING_FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
