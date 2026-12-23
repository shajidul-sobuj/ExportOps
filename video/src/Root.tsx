import React from 'react';
import { Composition } from 'remotion';
import { FPS, TOTAL_FRAMES } from './beats';
import { DeskLoop } from './desk/DeskLoop';
import { DESK_TOTAL_FRAMES, FPS as DESK_FPS } from './desk/timeline';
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
      <Composition
        id="DeskLoop"
        component={DeskLoop}
        durationInFrames={DESK_TOTAL_FRAMES}
        fps={DESK_FPS}
        width={1920}
        height={1080}
      />
    </>
  );
};
