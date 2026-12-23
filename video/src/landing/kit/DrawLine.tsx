import React from 'react';
import { evolvePath } from '@remotion/paths';

export interface DrawLineProps {
  d: string;
  progress: number;
  stroke: string;
  strokeWidth?: number;
  strokeLinecap?: 'butt' | 'round' | 'square';
  strokeLinejoin?: 'miter' | 'round' | 'bevel';
  opacity?: number;
  fill?: string;
}

export const DrawLine: React.FC<DrawLineProps> = ({
  d,
  progress,
  stroke,
  strokeWidth = 2.5,
  strokeLinecap = 'round',
  strokeLinejoin = 'round',
  opacity = 1,
  fill = 'none',
}) => {
  const clamped = Math.max(0, Math.min(1, progress));
  if (clamped <= 0.001) {
    return null;
  }

  const evolved = evolvePath(clamped, d);

  return (
    <path
      d={d}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      strokeDasharray={evolved.strokeDasharray}
      strokeDashoffset={evolved.strokeDashoffset}
      opacity={opacity}
    />
  );
};
