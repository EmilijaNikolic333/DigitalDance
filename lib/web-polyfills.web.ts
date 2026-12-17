/**
 * Web build only (iOS/Android load web-polyfills.ts, which is empty).
 *
 * react-native-web's Alert.alert does nothing, so confirmations like "Delete event?" never
 * appeared and their buttons never ran. This shows the browser's own dialogs instead:
 * one button -> window.alert, a cancel button plus an action -> window.confirm.
 */
import "./web-touch.css";

import { Alert, type AlertButton } from "react-native";

Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
  const text = [title, message].filter(Boolean).join("\n\n");

  if (!buttons || buttons.length <= 1) {
    window.alert(text);
    buttons?.[0]?.onPress?.();
    return;
  }

  const cancel = buttons.find((b) => b.style === "cancel") ?? buttons[0];
  const action = buttons.find((b) => b !== cancel);
  if (window.confirm(text)) action?.onPress?.();
  else cancel.onPress?.();
};

/**
 * The tab icon is the onboarding dancer without a background: dark blue (app.json favicon) in a
 * light browser, light blue (public/favicon-dark.png) in a dark one, so it stands out on both.
 */
if (typeof document !== "undefined") {
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const lightHref = icon?.href;
  const darkBrowser = window.matchMedia("(prefers-color-scheme: dark)");
  const updateIcon = () => {
    if (icon && lightHref) icon.href = darkBrowser.matches ? "/favicon-dark.png" : lightHref;
  };
  updateIcon();
  darkBrowser.addEventListener("change", updateIcon);
}
