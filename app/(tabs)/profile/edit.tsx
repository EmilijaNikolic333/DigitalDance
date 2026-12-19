import Ionicons from "@expo/vector-icons/Ionicons";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Avatar } from "@/components/avatar";
import { DesktopColumn } from "@/components/desktop-column";
import { useTheme } from "@/contexts/theme-context";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import type { ExperienceLevel } from "@/lib/database.types";
import { isValidWebsite, LIMITS } from "@/lib/field-limits";
import { DANCE_STYLES, EXPERIENCE_LEVELS } from "@/lib/profile-options";
import type { Palette } from "@/lib/theme";
import { cleanUsername, getUsernameError, USERNAME_TAKEN } from "@/lib/username";
import { changePassword } from "@/services/auth";
import { getOwnProfile, updateOwnProfile, uploadAvatar } from "@/services/profiles";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";


export default function EditProfileScreen() {
  const [userId, setUserId] = useState<string | null>(null);
  const [isDancer, setIsDancer] = useState(false);
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [localImageUri, setLocalImageUri] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [city, setCity] = useState("");

  // dancer fields
  const [bio, setBio] = useState("");
  const [danceStyles, setDanceStyles] = useState<string[]>([]);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel | null>(null);
  const [availability, setAvailability] = useState("");

  // organizer fields
  const [about, setAbout] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [website, setWebsite] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  // Website, wide window: picture and basics on the left, the rest on the right.
  const desktop = useIsDesktop();

  // `loading` starts true for the first load; retry turns it back on in retryLoadProfile.
  const loadProfile = useCallback(() => {
    getOwnProfile().then(({ data: profile, error: fetchError }) => {
      if (profile) {
        setUserId(profile.id);
        setIsDancer(profile.is_dancer);
        setIsOrganizer(profile.is_organizer);
        setAvatarUrl(profile.avatar_url);
        setName(profile.full_name ?? "");
        setUsername(profile.username ?? "");
        setCity(profile.city ?? "");
        setBio(profile.bio ?? "");
        setDanceStyles(profile.dance_styles ?? []);
        setExperienceLevel(profile.experience_level);
        setAvailability(profile.availability ?? "");
        setAbout(profile.about ?? "");
        setOrganizationName(profile.organization_name ?? "");
        setWebsite(profile.website ?? "");
      }
      setLoadError(fetchError ?? null);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const retryLoadProfile = () => {
    setLoading(true);
    loadProfile();
  };

  const toggleDanceStyle = (style: string) => {
    setDanceStyles((current) =>
      current.includes(style) ? current.filter((s) => s !== style) : [...current, style]
    );
  };

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Allow photo library access to change your picture.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets[0]) {
      setLocalImageUri(result.assets[0].uri);
    }
  };

  const handleSave = () => {
    setError(null);

    if (!name.trim()) {
      setError("Name can't be empty.");
      return;
    }
    const usernameError = getUsernameError(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }
    if (!isDancer && !isOrganizer) {
      setError("Choose at least one: dancer or organizer.");
      return;
    }
    if (isOrganizer && !isValidWebsite(website)) {
      setError("Enter a valid website, e.g. example.com.");
      return;
    }

    Alert.alert("Save changes", "Are you sure you want to save these changes?", [
      { text: "No", style: "cancel" },
      { text: "Yes", onPress: saveProfile },
    ]);
  };

  const saveProfile = async () => {
    setSaving(true);

    let newAvatarUrl = avatarUrl;
    if (localImageUri && userId) {
      const { publicUrl, error: uploadError } = await uploadAvatar(userId, localImageUri);
      if (uploadError) {
        setSaving(false);
        setError(`Couldn't upload picture: ${uploadError.message}`);
        return;
      }
      newAvatarUrl = publicUrl ?? newAvatarUrl;
    }

    const { error: updateError } = await updateOwnProfile({
      full_name: name.trim(),
      username,
      city: city.trim(),
      is_dancer: isDancer,
      is_organizer: isOrganizer,
      ...(newAvatarUrl ? { avatar_url: newAvatarUrl } : {}),
      ...(isDancer
        ? {
            bio: bio.trim(),
            dance_styles: danceStyles,
            experience_level: experienceLevel,
            availability: availability.trim(),
          }
        : {}),
      ...(isOrganizer
        ? {
            about: about.trim(),
            organization_name: organizationName.trim(),
            website: website.trim(),
          }
        : {}),
    });

    setSaving(false);

    if (updateError) {
      // 23505 = unique violation: someone else has this username.
      const taken = "code" in updateError && updateError.code === "23505";
      setError(taken ? USERNAME_TAKEN : updateError.message);
      return;
    }

    router.back();
  };

  const handleChangePassword = () => {
    setPasswordError(null);

    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords don't match.");
      return;
    }

    Alert.alert("Change password", "Are you sure you want to change your password?", [
      { text: "No", style: "cancel" },
      { text: "Yes", onPress: savePassword },
    ]);
  };

  const savePassword = async () => {
    setPasswordSaving(true);
    const { error: passwordUpdateError } = await changePassword(newPassword);
    setPasswordSaving(false);

    if (passwordUpdateError) {
      setPasswordError(passwordUpdateError.message);
      return;
    }

    setShowPasswordModal(false);
    setNewPassword("");
    setConfirmPassword("");
    Alert.alert("Password changed", "Your password has been updated successfully.");
  };

  if (loading) {
    return (
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={palette.text} />
        </View>
      </LinearGradient>
    );
  }

  if (loadError) {
    return (
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <View style={styles.centered}>
          <Text style={styles.error}>Couldn&apos;t load your profile. Check your connection.</Text>
          <Pressable style={styles.saveButton} onPress={retryLoadProfile}>
            <Text style={styles.saveButtonText}>Try again</Text>
          </Pressable>
        </View>
      </LinearGradient>
    );
  }

  const passwordCard = (
    <Pressable style={styles.passwordCard} onPress={() => setShowPasswordModal(true)}>
      <Ionicons name="lock-closed-outline" size={18} color={palette.text} />
      <Text style={styles.passwordCardText}>Change password</Text>
      <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <ScrollView
          contentContainerStyle={desktop ? styles.desktopPage : [styles.scrollContent, WEB_PAGE_CONTENT]}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={() => router.back()} style={styles.closeButton} hitSlop={12}>
            <Ionicons name="close" size={26} color={palette.text} />
          </Pressable>

          {desktop ? <Text style={styles.desktopTitle}>Edit profile</Text> : null}
          <DesktopColumn desktop={desktop} style={styles.desktopRow}>
          <DesktopColumn desktop={desktop} style={styles.desktopSide}>
          <Text style={styles.label}>Profile picture</Text>
          <Pressable style={styles.avatarWrapper} onPress={pickImage}>
            <Avatar url={localImageUri ?? avatarUrl} size={110} />
            <View style={styles.avatarEditBadge}>
              <Ionicons name="add" size={18} color="#fff" />
            </View>
          </Pressable>

          <Field label="Name" value={name} onChangeText={setName} max={LIMITS.name} palette={palette} />
          <Field
            label="Username"
            value={username}
            onChangeText={(value) => setUsername(cleanUsername(value))}
            max={LIMITS.username}
            placeholder="e.g. ana_petrovic"
            autoCapitalize="none"
            palette={palette}
          />
          <Field label="City" value={city} onChangeText={setCity} max={LIMITS.city} placeholder="e.g. Belgrade" palette={palette} />

          <Text style={styles.label}>I am a...</Text>
          <View style={styles.roleRow}>
            <Pressable style={styles.roleOption} onPress={() => setIsDancer((v) => !v)}>
              <Ionicons name={isDancer ? "checkbox" : "square-outline"} size={20} color={palette.text} />
              <Text style={styles.roleOptionText}>Dancer</Text>
            </Pressable>
            <Pressable style={styles.roleOption} onPress={() => setIsOrganizer((v) => !v)}>
              <Ionicons name={isOrganizer ? "checkbox" : "square-outline"} size={20} color={palette.text} />
              <Text style={styles.roleOptionText}>Organizer</Text>
            </Pressable>
          </View>

          {desktop ? passwordCard : null}
          </DesktopColumn>

          <DesktopColumn desktop={desktop} style={styles.desktopMain}>
          {isDancer ? (
            <>
              <Field
                label="Bio"
                value={bio}
                onChangeText={setBio}
                max={LIMITS.bio}
                multiline
                placeholder="Tell others about yourself"
                palette={palette}
              />

              <Text style={styles.label}>Dance styles</Text>
              <View style={styles.chipRow}>
                {DANCE_STYLES.map((style) => (
                  <Pressable
                    key={style}
                    style={[styles.chip, danceStyles.includes(style) && styles.chipSelected]}
                    onPress={() => toggleDanceStyle(style)}
                  >
                    <Text style={[styles.chipText, danceStyles.includes(style) && styles.chipTextSelected]}>
                      {style}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Experience level</Text>
              <View style={styles.chipRow}>
                {EXPERIENCE_LEVELS.map((level) => (
                  <Pressable
                    key={level.value}
                    style={[styles.chip, experienceLevel === level.value && styles.chipSelected]}
                    onPress={() => setExperienceLevel(level.value)}
                  >
                    <Text style={[styles.chipText, experienceLevel === level.value && styles.chipTextSelected]}>
                      {level.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Field
                label="Availability"
                value={availability}
                onChangeText={setAvailability}
                max={LIMITS.availability}
                placeholder="e.g. Available weekends"
                palette={palette}
              />
            </>
          ) : null}

          {isOrganizer ? (
            <>
              <Field
                label="About"
                value={about}
                onChangeText={setAbout}
                max={LIMITS.about}
                multiline
                placeholder="Tell dancers about your organization"
                palette={palette}
              />
              <Field
                label="Organization name"
                value={organizationName}
                onChangeText={setOrganizationName}
                max={LIMITS.organizationName}
                palette={palette}
              />
              <Field
                label="Website"
                value={website}
                onChangeText={setWebsite}
                max={LIMITS.website}
                placeholder="https://..."
                keyboardType="url"
                palette={palette}
              />
            </>
          ) : null}

          {desktop ? null : passwordCard}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable style={styles.saveButton} onPress={handleSave} disabled={saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save changes</Text>}
          </Pressable>
          </DesktopColumn>
          </DesktopColumn>
        </ScrollView>
      </LinearGradient>

      <Modal
        visible={showPasswordModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Pressable onPress={() => setShowPasswordModal(false)} style={styles.modalCloseButton} hitSlop={12}>
              <Ionicons name="close" size={22} color={palette.text} />
            </Pressable>

            <Text style={styles.modalTitle}>Change password</Text>
            <Text style={styles.modalSubtitle}>Enter a new password for your account.</Text>

            <TextInput
              style={styles.modalInput}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="New password"
              placeholderTextColor={palette.textMuted}
              secureTextEntry
            />
            <TextInput
              style={styles.modalInput}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Confirm new password"
              placeholderTextColor={palette.textMuted}
              secureTextEntry
            />

            {passwordError ? <Text style={styles.error}>{passwordError}</Text> : null}

            <Pressable style={styles.saveButton} onPress={handleChangePassword} disabled={passwordSaving}>
              {passwordSaving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>Save password</Text>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  max?: number;
  multiline?: boolean;
  placeholder?: string;
  keyboardType?: "default" | "url";
  autoCapitalize?: "none" | "sentences";
  palette: Palette;
}

function Field({ label, value, onChangeText, max, multiline, placeholder, keyboardType, autoCapitalize, palette }: FieldProps) {
  return (
    <View style={fieldStyles.fieldWrapper}>
      <Text style={[fieldStyles.label, { color: palette.text }]}>{label}</Text>
      <TextInput
        style={[
          fieldStyles.input,
          multiline && fieldStyles.inputMultiline,
          { backgroundColor: palette.raisedCard, borderColor: palette.raisedCardBorder, color: palette.raisedText },
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.raisedTextMuted}
        multiline={multiline}
        maxLength={max}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize ?? (keyboardType === "url" ? "none" : "sentences")}
        autoCorrect={autoCapitalize === "none" ? false : undefined}
      />
      {max ? (
        <Text style={[fieldStyles.counter, { color: palette.textMuted }]}>
          {value.length}/{max}
        </Text>
      ) : null}
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  fieldWrapper: { width: "100%", marginTop: 16 },
  label: { fontSize: 14, fontWeight: "700", alignSelf: "flex-start", marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontSize: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  inputMultiline: { minHeight: 80, textAlignVertical: "top" },
  counter: { alignSelf: "flex-end", fontSize: 11, marginTop: 4 },
});

function createStyles(p: Palette) {
  return StyleSheet.create({
    flex: { flex: 1 },
    background: { flex: 1 },
    centered: { flex: 1, justifyContent: "center", alignItems: "center" },
    scrollContent: { flexGrow: 1, alignItems: "center", padding: 28, paddingTop: 60, paddingBottom: 60 },
    // Website desktop layout (see useIsDesktop); never used on phones.
    desktopPage: { width: "100%", maxWidth: 1100, alignSelf: "center", paddingHorizontal: 32, paddingVertical: 32 },
    desktopTitle: { fontSize: 32, fontWeight: "800", color: p.text, marginBottom: 20, marginLeft: 56 },
    desktopRow: { flexDirection: "row", alignItems: "flex-start", gap: 48 },
    desktopSide: { width: 340, alignItems: "center" },
    desktopMain: { flex: 1, minWidth: 0, alignItems: "center" },
    closeButton: { position: "absolute", top: 16, right: 16 },
    label: { fontSize: 14, fontWeight: "700", color: p.text, alignSelf: "flex-start", marginBottom: 8 },
    avatarWrapper: { position: "relative", marginBottom: 8 },
    avatarEditBadge: {
      position: "absolute",
      bottom: 0,
      right: 0,
      backgroundColor: p.buttonBg,
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: p.card,
    },
    fieldWrapper: { width: "100%", marginTop: 16 },
    roleRow: { flexDirection: "row", gap: 20, marginBottom: 4 },
    roleOption: { flexDirection: "row", alignItems: "center", gap: 8 },
    roleOptionText: { color: p.text, fontSize: 14, fontWeight: "700" },
    input: {
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 20,
      paddingHorizontal: 18,
      paddingVertical: 12,
      fontSize: 15,
      color: p.raisedText,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 4,
      elevation: 2,
    },
    inputMultiline: { minHeight: 80, textAlignVertical: "top" },
    counter: { alignSelf: "flex-end", fontSize: 11, color: p.textMuted, marginTop: 4 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, width: "100%", marginTop: 16 },
    chip: {
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 18,
    },
    chipSelected: { backgroundColor: p.selectedBg, borderColor: p.selectedBg },
    chipText: { color: p.raisedText, fontSize: 13, fontWeight: "700" },
    chipTextSelected: { color: p.selectedText },
    error: { color: "#D0342C", fontSize: 13, marginTop: 16, textAlign: "center" },
    saveButton: {
      marginTop: 28,
      backgroundColor: p.buttonBg,
      paddingVertical: 15,
      paddingHorizontal: 48,
      borderRadius: 28,
      alignItems: "center",
    },
    saveButtonText: { color: p.buttonText, fontWeight: "700", fontSize: 16 },
    passwordCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      width: "100%",
      backgroundColor: p.raisedCard,
      borderWidth: 1,
      borderColor: p.raisedCardBorder,
      borderRadius: 20,
      paddingHorizontal: 18,
      paddingVertical: 14,
      marginTop: 24,
    },
    passwordCardText: { flex: 1, color: p.raisedText, fontSize: 14, fontWeight: "700" },
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(9, 58, 125, 0.4)",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    modalCard: {
      width: "100%",
      // Website: a compact dialog instead of one stretched across the window.
      maxWidth: Platform.OS === "web" ? 460 : undefined,
      backgroundColor: p.card,
      borderRadius: 20,
      padding: 24,
    },
    modalCloseButton: { position: "absolute", top: 14, left: 14, zIndex: 1 },
    modalTitle: { fontSize: 18, fontWeight: "700", color: p.text, textAlign: "center", marginBottom: 6 },
    modalSubtitle: { fontSize: 12, color: p.textMuted, textAlign: "center", marginBottom: 16 },
    modalInput: {
      width: "100%",
      backgroundColor: p.gradient[0],
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 14,
      color: p.text,
      marginBottom: 12,
    },
  });
}
