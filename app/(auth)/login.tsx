import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
} from "react-native";

import { AuthInput } from "@/components/auth-input";
import { useTheme } from "@/contexts/theme-context";
import type { Palette } from "@/lib/theme";
import { signIn } from "@/services/auth";
import { WEB_FORM_CONTENT } from "@/lib/desktop-styles";

export default function LoginScreen() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { palette, darkMode } = useTheme();
  // Short screens (Android phones in a browser, small phones): smaller logo and spacing, so the
  // whole form fits without looking oversized. Taller screens keep the usual sizes.
  const compact = useWindowDimensions().height < 760;
  const styles = useMemo(() => createStyles(palette, compact), [palette, compact]);

  const handleLogin = async () => {
    setError(null);
    if (!identifier.trim() || !password) {
      setError("Enter your email or username and password.");
      return;
    }
    setLoading(true);
    const { error: signInError } = await signIn(identifier, password);
    setLoading(false);
    if (signInError) {
      setError(
        signInError === "Invalid login credentials" ? "Incorrect email/username or password." : signInError
      );
    }
    // A successful login updates the auth session -> root layout automatically switches to (tabs)
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <ScrollView contentContainerStyle={[styles.scrollContent, WEB_FORM_CONTENT]} keyboardShouldPersistTaps="handled">
          <Image
            source={darkMode ? require("@/assets/images/icon-dark.png") : require("@/assets/images/icon.png")}
            style={styles.logo}
            contentFit="contain"
          />
          <Text style={styles.title}>Welcome Back!</Text>
          <Text style={styles.subtitle}>Login to continue.</Text>

          <AuthInput
            label="Email or username"
            icon="person-outline"
            value={identifier}
            onChangeText={setIdentifier}
            keyboardType="email-address"
            autoCorrect={false}
            placeholder="you@email.com or username"
          />
          <AuthInput
            label="Password"
            icon="lock-closed-outline"
            isPassword
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
          />

          <Link href="/(auth)/forgot-password" style={styles.forgotLink}>
            <Text style={styles.linkText}>Forgot password?</Text>
          </Link>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable style={styles.button} onPress={handleLogin} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Login</Text>}
          </Pressable>

          <Link href="/(auth)/register" style={styles.link}>
            <Text style={styles.linkText}>
              Don&apos;t have an account? <Text style={styles.linkAccent}>Sign up</Text>
            </Text>
          </Link>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

function createStyles(p: Palette, compact: boolean) {
  return StyleSheet.create({
    flex: { flex: 1 },
    background: { flex: 1 },
    scrollContent: { flexGrow: 1, justifyContent: "center", padding: compact ? 20 : 28 },
    logo: {
      width: "100%",
      height: compact ? 76 : 110,
      marginBottom: compact ? 4 : 8,
    },
    title: { fontSize: compact ? 24 : 28, fontWeight: "700", color: p.text, marginBottom: 4 },
    subtitle: { fontSize: 14, color: p.accent, marginBottom: compact ? 16 : 24 },
    error: { color: "#D0342C", fontSize: 13, marginBottom: 10 },
    forgotLink: { alignSelf: "flex-end", marginBottom: 14, marginTop: -6 },
    button: {
      backgroundColor: p.buttonBg,
      paddingVertical: 15,
      borderRadius: 28,
      alignItems: "center",
      marginTop: 10,
    },
    buttonText: { color: p.buttonText, fontWeight: "700", fontSize: 16 },
    link: { marginTop: 18, alignSelf: "center" },
    linkText: { color: p.text, fontSize: 13 },
    linkAccent: { color: p.accent, fontWeight: "700" },
  });
}
