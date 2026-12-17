/**
 * Web stand-in for @react-native-community/datetimepicker (wired up in metro.config.js, web
 * builds only). The package renders nothing on web, so this uses the browser's own date/time
 * input with the same props the app passes. iOS/Android use the real picker.
 */
import type { CSSProperties } from "react";

import { useTheme } from "@/contexts/theme-context";

type PickerEvent = { type: "set"; nativeEvent: { timestamp: number } };

interface DateTimePickerProps {
  value: Date;
  mode?: "date" | "time" | "datetime";
  minimumDate?: Date;
  maximumDate?: Date;
  onChange?: (event: PickerEvent, date?: Date) => void;
  // Native-only props the app passes; ignored on web.
  display?: string;
  themeVariant?: string;
  accentColor?: string;
  textColor?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const toDateString = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toTimeString = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export default function DateTimePicker({ value, mode = "date", minimumDate, maximumDate, onChange }: DateTimePickerProps) {
  const { palette } = useTheme();
  const isTime = mode === "time";

  const style: CSSProperties = {
    fontSize: 20,
    padding: "12px 16px",
    borderRadius: 14,
    border: `2px solid ${palette.accent}`,
    background: palette.card,
    color: palette.text,
    width: "100%",
    boxSizing: "border-box",
    colorScheme: palette.card === "#fff" ? "light" : "dark",
  };

  return (
    <input
      type={isTime ? "time" : "date"}
      style={style}
      value={isTime ? toTimeString(value) : toDateString(value)}
      min={!isTime && minimumDate ? toDateString(minimumDate) : undefined}
      max={!isTime && maximumDate ? toDateString(maximumDate) : undefined}
      onChange={(e) => {
        if (!e.target.value) return;
        // Change only the part this input edits, like the native picker.
        const next = new Date(value);
        if (isTime) {
          const [h, m] = e.target.value.split(":").map(Number);
          next.setHours(h, m, 0, 0);
        } else {
          const [y, mo, d] = e.target.value.split("-").map(Number);
          next.setFullYear(y, mo - 1, d);
        }
        onChange?.({ type: "set", nativeEvent: { timestamp: next.getTime() } }, next);
      }}
    />
  );
}
