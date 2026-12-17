export interface Palette {
  /** Gradient background colors, light theme first. */
  gradient: [string, string];
  card: string;
  text: string;
  textMuted: string;
  accent: string;
  selectedBg: string;
  selectedText: string;
  buttonBg: string;
  buttonText: string;
  /** Cards lying directly on the page gradient; lighter than `card` in dark mode so they stand out. */
  raisedCard: string;
  raisedCardBorder: string;
  /** Cards of events the user has applied to: background, and text/icons readable on it. */
  appliedBg: string;
  appliedText: string;
  /** Application status colors, readable on both `card` and `appliedBg`. */
  statusAccepted: string;
  statusRejected: string;
}

export const LIGHT_PALETTE: Palette = {
  gradient: ["#F8ECFF", "#D294FB"],
  card: "#fff",
  text: "#093A7D",
  textMuted: "#9B7FC7",
  accent: "#C06BE4",
  selectedBg: "#093A7D",
  selectedText: "#fff",
  buttonBg: "#093A7D",
  buttonText: "#fff",
  raisedCard: "#fff",
  raisedCardBorder: "#fff",
  appliedBg: "#E6C8FC",
  appliedText: "#093A7D",
  statusAccepted: "#146034",
  statusRejected: "#A8211A",
};

export const DARK_PALETTE: Palette = {
  gradient: ["#1C1235", "#3A2359"],
  card: "#2E2150",
  text: "#7EB6FF",
  textMuted: "#B9A3DE",
  accent: "#C06BE4",
  selectedBg: "#C06BE4",
  selectedText: "#170F2B",
  buttonBg: "#C06BE4",
  buttonText: "#170F2B",
  raisedCard: "#4A3579",
  raisedCardBorder: "#664E9C",
  appliedBg: "#6B4AA3",
  appliedText: "#fff",
  statusAccepted: "#A6F0C4",
  statusRejected: "#FFC9C3",
};

export function getPalette(darkMode: boolean): Palette {
  return darkMode ? DARK_PALETTE : LIGHT_PALETTE;
}
