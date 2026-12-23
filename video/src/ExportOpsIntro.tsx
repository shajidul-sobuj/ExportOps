import './fonts';
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile } from 'remotion';
import { bar, bars } from './beats';
import { COLORS } from './theme';
import { Scene1Intro } from './scenes/Scene1Intro';
import { Scene2Problem } from './scenes/Scene2Problem';
import { Scene3AIReads } from './scenes/Scene3AIReads';
import { Scene4RulesJudge } from './scenes/Scene4RulesJudge';
import { Scene5Fix } from './scenes/Scene5Fix';
import { Scene6Ledger } from './scenes/Scene6Ledger';
import { Scene7CTA } from './scenes/Scene7CTA';

export const ExportOpsIntro: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.canvas }}>
      <Audio src={staticFile('music.wav')} />

      {/* Scene 1: Bars 1–2 (0–4 s) */}
      <Sequence from={bar(1)} durationInFrames={bars(2)} name="Scene 1 - Intro">
        <Scene1Intro />
      </Sequence>

      {/* Scene 2: Bars 3–5 (4–10 s) */}
      <Sequence from={bar(3)} durationInFrames={bars(3)} name="Scene 2 - Problem">
        <Scene2Problem />
      </Sequence>

      {/* Scene 3: Bars 6–8 (10–16 s) */}
      <Sequence from={bar(6)} durationInFrames={bars(3)} name="Scene 3 - AI Reads">
        <Scene3AIReads />
      </Sequence>

      {/* Scene 4: Bars 9–13 (16–26 s) */}
      <Sequence from={bar(9)} durationInFrames={bars(5)} name="Scene 4 - Rules Judge">
        <Scene4RulesJudge />
      </Sequence>

      {/* Scene 5: Bars 14–16 (26–32 s) */}
      <Sequence from={bar(14)} durationInFrames={bars(3)} name="Scene 5 - Fix">
        <Scene5Fix />
      </Sequence>

      {/* Scene 6: Bars 17–20 (32–40 s) */}
      <Sequence from={bar(17)} durationInFrames={bars(4)} name="Scene 6 - Ledger">
        <Scene6Ledger />
      </Sequence>

      {/* Scene 7: Bars 21–24 (40–48 s) */}
      <Sequence from={bar(21)} durationInFrames={bars(4)} name="Scene 7 - CTA">
        <Scene7CTA />
      </Sequence>
    </AbsoluteFill>
  );
};
