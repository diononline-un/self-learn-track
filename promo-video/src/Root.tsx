import React from "react";
import { Composition } from "remotion";
import { ExplainerLandscape, ExplainerPortrait, TOTAL_FRAMES } from "./ExplainerVideo";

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
    </>
  );
};
