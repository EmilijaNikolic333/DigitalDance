import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Link, router } from "expo-router";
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
  View,
} from "react-native";

import { AuthInput } from "@/components/auth-input";
import { useTheme } from "@/contexts/theme-context";
import { LIMITS } from "@/lib/field-limits";
import type { Palette } from "@/lib/theme";
import { cleanUsername, getUsernameError, USERNAME_TAKEN } from "@/lib/username";
import { signUp } from "@/services/auth";
import { isUsernameAvailable } from "@/services/profiles";
import { WEB_FORM_CONTENT } from "@/lib/desktop-styles";

export default function RegisterScreen() {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isDancer, setIsDancer] = useState(false);
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { palette, darkMode } = useTheme();
  // Short screens (Android phones in a browser, small phones): smaller logo and spacing, so the
  // whole form fits without looking oversized. Taller screens keep the usual sizes.
  const compact = useWindowDimensions().height < 760;
  const styles = useMemo(() => createStyles(palette, compact), [palette, compact]);

  const handleRegister = async () => {
    setError(null);
    setInfo(null);

    if (!fullName.trim()) {
      setError("Enter your name.");
      return;
    }
    const usernameError = getUsernameError(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match.");
      return;
    }
    if (!isDancer && !isOrganizer) {
      setError("Choose at least one: dancer or organizer.");
      return;
    }

    setLoading(true);
    const { available, error: checkError } = await isUsernameAvailable(username);
    if (!available) {
      setLoading(false);
      setError(checkError ? "Couldn't check the username. Check your connection and try again." : USERNAME_TAKEN);
      return;
    }

    const { data, error: signUpError } = await signUp(email.trim(), password, fullName.trim(), username, {
      isDancer,
      isOrganizer,
    });
    setLoading(false);

    if (signUpError) {
      setError(
        signUpError.message.toLowerCase().includes("already registered")
          ? "An account with this email already exists."
          : signUpError.message
      );
      return;
    }

    // Supabase silently "succeeds" (resending the confirmation email) instead of
    // erroring when you sign up again with an email that's already registered but
    // unconfirmed - an empty identities array is the only way to detect that here.
    if (data?.user && data.user.identities?.length === 0) {
      setError("An account with this email already exists.");
      return;
    }

    if (data?.session) {
      // On the website the root layout decides: back to the event they came from, or the profile.
      if (Platform.OS !== "web") router.replace("/(tabs)/profile");
    } else {
      setInfo("Account created! Check your email to confirm your account, then log in.");
    }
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
          <Text style={styles.title}>Welcome!</Text>
          <Text style={styles.subtitle}>Create your account.</Text>

          <AuthInput
            label="Name"
            icon="person-outline"
            value={fullName}
            onChangeText={setFullName}
            maxLength={LIMITS.name}
            autoCapitalize="words"
            placeholder="Full name"
          />
          <AuthInput
            label="Username"
            icon="at-outline"
            value={username}
            onChangeText={(value) => setUsername(cleanUsername(value))}
            maxLength={LIMITS.username}
            autoCorrect={false}
            placeholder="e.g. ana_petrovic"
          />
          <AuthInput
            label="Email"
            icon="mail-outline"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            placeholder="you@email.com"
          />
          <AuthInput
            label="Password"
            icon="lock-closed-outline"
            isPassword
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
          />
          <AuthInput
            label="Confirm password"
            icon="lock-closed-outline"
            isPassword
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Confirm password"
          />

          <Text style={styles.roleLabel}>I am a... (choose one or both)</Text>
          <View style={styles.roleRow}>
            <Pressable style={styles.roleOption} onPress={() => setIsDancer((v) => !v)}>
              <Ionicons
                name={isDancer ? "checkbox" : "square-outline"}
                size={20}
                color={palette.text}
              />
              <Text style={styles.roleOptionText}>Dancer</Text>
            </Pressable>
            <Pressable style={styles.roleOption} onPress={() => setIsOrganizer((v) => !v)}>
              <Ionicons
                name={isOrganizer ? "checkbox" : "square-outline"}
                size={20}
                color={palette.text}
              />
              <Text style={styles.roleOptionText}>Organizer</Text>
            </Pressable>
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {info ? <Text style={styles.info}>{info}</Text> : null}

          <Pressable style={styles.button} onPress={handleRegister} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign up</Text>}
          </Pressable>

          <Link href="/(auth)/login" style={styles.link}>
            <Text style={styles.linkText}>
              Already have an account? <Text style={styles.linkAccent}>Login</Text>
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
    roleLabel: { fontSize: 13, fontWeight: "700", color: p.text, marginBottom: 8 },
    roleRow: { flexDirection: "row", gap: 20, marginBottom: 16 },
    roleOption: { flexDirection: "row", alignItems: "center", gap: 8 },
    roleOptionText: { color: p.text, fontSize: 14, fontWeight: "700" },
    error: { color: "#D0342C", fontSize: 13, marginBottom: 10 },
    info: { color: p.text, fontSize: 13, marginBottom: 10 },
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
