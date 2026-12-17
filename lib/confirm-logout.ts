import { Alert } from "react-native";

import { signOut } from "@/services/auth";

/** Asks before logging out; the root layout then shows the logged-out pages. */
export function confirmLogout() {
  Alert.alert("Log out?", "Are you sure you want to log out?", [
    { text: "Cancel", style: "cancel" },
    { text: "Log out", style: "destructive", onPress: () => signOut() },
  ]);
}
