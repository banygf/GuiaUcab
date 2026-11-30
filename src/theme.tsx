import React, { createContext, useContext } from "react";

export type Palette = {
  bg: string; fg: string; card: string; primary: string; primaryFg: string; secondary: string; secondaryFg: string;
  muted: string; mutedFg: string; accent: string; accentFg: string; destructive: string; border: string; input: string;
  nav: string; okBg: string; okFg: string; warnBg: string; warnFg: string; link: string; sky: string; skyBorder: string; skyText: string; arrowBg: string; arrowFg: string;
};

export const LIGHT: Palette = {
  bg: "#eef4f1", fg: "#14231b", card: "#ffffff", primary: "#23703e", primaryFg: "#ffffff", secondary: "#e3f0f9", secondaryFg: "#1d4f7c",
  muted: "#e8efeb", mutedFg: "#5a6b62", accent: "#f2c14e", accentFg: "#3b2a00", destructive: "#d4183d", border: "rgba(20,35,27,0.1)", input: "#ffffff",
  nav: "#14231b", okBg: "#e1f1e6", okFg: "#1c5a33", warnBg: "#fbeec7", warnFg: "#6b4a00", link: "#2a73c5", sky: "#bcd7ee", skyBorder: "#a3c6e3", skyText: "#1c3553",
  arrowBg: "#8fd4a4", arrowFg: "#12512a",
};

export const DARK: Palette = {
  bg: "#0a1a33", fg: "#e8eefc", card: "#12284a", primary: "#2f8a4e", primaryFg: "#ffffff", secondary: "#16335c", secondaryFg: "#bcd9f5",
  muted: "#14305a", mutedFg: "#93a7c6", accent: "#f2c14e", accentFg: "#3b2a00", destructive: "#d4183d", border: "rgba(255,255,255,0.12)", input: "#12284a",
  nav: "#050d1c", okBg: "#163824", okFg: "#b7e4c7", warnBg: "#3d3110", warnFg: "#f8df8b", link: "#6fb1db", sky: "#1b3d6e", skyBorder: "rgba(255,255,255,0.15)", skyText: "#e8eefc",
  arrowBg: "#2a73c5", arrowFg: "#ffffff",
};

type Ctx = { dark: boolean; toggle: () => void; c: Palette };
export const ThemeContext = createContext<Ctx>({ dark: false, toggle: () => {}, c: LIGHT });
export const useTheme = () => useContext(ThemeContext);
