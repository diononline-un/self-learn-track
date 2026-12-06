import React from "react";
import { Composition } from "remotion";
import { ExplainerLandscape, ExplainerPortrait, TOTAL_FRAMES } from "./ExplainerVideo";
import { SHORT_TOTAL_FRAMES, ShortLandscape, ShortPortrait } from "./ShortVideo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Promo-Landscape"
        component={ExplainerLandscape}
        durationInFrames={TOTAL_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="Promo-Portrait"
        component={ExplainerPortrait}
        durationInFrames={TOTAL_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="TikTok-Portrait"
        component={ShortPortrait}
        durationInFrames={SHORT_TOTAL_FRAMES}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="TikTok-Landscape"
        component={ShortLandscape}
        durationInFrames={SHORT_TOTAL_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
