import { Platform, type ViewStyle } from "react-native";

/**
 * Website: bottom sheets (comments, likes, share, menus...) are kept to a comfortable width and
 * centred instead of stretching across a wide window. On phones it is null and changes nothing.
 */
export const WEB_SHEET: ViewStyle | null =
  Platform.OS === "web" ? { width: "100%", maxWidth: 560, alignSelf: "center" } : null;

/** Website desktop layout: page content centred at a readable width (see useIsDesktop). */
export const DESKTOP_PAGE: ViewStyle = { width: "100%", maxWidth: 1100, alignSelf: "center" };

/** Website: login, register and password reset forms, kept narrow. On phones it is null. */
export const WEB_FORM_CONTENT: ViewStyle | null =
  Platform.OS === "web" ? { width: "100%", maxWidth: 460, alignSelf: "center" } : null;

/**
 * Website: the scrolling area spans the whole window (scrollbar at the window edge) while the
 * page content inside it stays centred at a readable width. On phones it is null.
 */
export const WEB_PAGE_CONTENT: ViewStyle | null =
  Platform.OS === "web" ? { width: "100%", maxWidth: 820, alignSelf: "center" } : null;
