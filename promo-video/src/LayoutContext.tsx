import React, { createContext, useContext } from "react";

export interface LayoutInfo {
  width: number;
  height: number;
  isPortrait: boolean;
  padding: number;
  fontScale: number;
}

const LayoutContext = createContext<LayoutInfo>({
  width: 1920,
  height: 1080,
  isPortrait: false,
  padding: 84,
  fontScale: 1,
});

export const useLayout = () => useContext(LayoutContext);

export const LayoutProvider: React.FC<{
  width: number;
  height: number;
  children: React.ReactNode;
}> = ({ width, height, children }) => {
  const isPortrait = height > width;
  return (
    <LayoutContext.Provider
      value={{
        width,
        height,
        isPortrait,
        padding: isPortrait ? 56 : 84,
        fontScale: isPortrait ? 0.92 : 1,
      }}
    >
      {children}
    </LayoutContext.Provider>
  );
};
