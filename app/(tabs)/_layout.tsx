import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { Tabs } from "expo-router";
import { Platform } from "react-native";

import { useTheme } from "@/contexts/theme-context";

export default function TabLayout() {
  const { darkMode, palette } = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.text,
        // The website has a top navigation bar instead (components/app-nav-bar.web.tsx).
        tabBarStyle:
          Platform.OS === "web"
            ? { display: "none" }
            : darkMode
              ? { backgroundColor: palette.card, borderTopColor: palette.gradient[0] }
              : undefined,
        headerShown: false,
      }}
    >
      {/* SPOTLIGHT */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Spotlight",
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <Image
              source={
                focused
                  ? require("@/assets/images/homePurple.png")
                  : darkMode
                    ? require("@/assets/images/homeLight.png")
                    : require("@/assets/images/homeBlue.png")
              }
              style={{ width: 24, height: 24 }}
              contentFit="contain"
            />
          ),
        }}
      />

      {/*  EVENTS */}
      <Tabs.Screen
        name="events"
        options={{
          title: "Events",
          tabBarIcon: ({ color }) => (
            <Ionicons name="calendar" size={24} color={color as string} />
          ),
        }}
      />

      {/*  SEARCH */}
      <Tabs.Screen
        name="search"
        options={{
          title: "Search",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "search" : "search-outline"} size={24} color={color as string} />
          ),
        }}
      />

      {/*  INBOX */}
      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "chatbubbles" : "chatbubbles-outline"} size={24} color={color as string} />
          ),
        }}
      />

      {/*  PROFILE */}
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "person-circle" : "person-circle-outline"} size={26} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
