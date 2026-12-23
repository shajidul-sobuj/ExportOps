import React from 'react';
import { Composition } from 'remotion';
import { FPS, TOTAL_FRAMES } from './beats';
import { ExportOpsIntro } from './ExportOpsIntro';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="ExportOpsIntro"
      component={ExportOpsIntro}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={1920}
      height={1080}
    />
  );
};
