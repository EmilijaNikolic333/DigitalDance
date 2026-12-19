import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import MapView, { Marker, type Region } from "react-native-maps";

import { CharCounter } from "@/components/char-counter";
import { useTheme } from "@/contexts/theme-context";
import type { EventType } from "@/lib/database.types";
import { LIMITS, parsePrice } from "@/lib/field-limits";
import { isExpoGo } from "@/lib/is-expo-go";
import { DARK_MAP_STYLE } from "@/lib/map-style";
import { DANCE_STYLES } from "@/lib/profile-options";
import { supabase } from "@/lib/supabase";
import type { Palette } from "@/lib/theme";
import { WEB_PAGE_CONTENT } from "@/lib/desktop-styles";
import {
  deleteEvent,
  getEventById,
  type GeocodedPlace,
  reverseGeocode,
  searchPlace,
  updateEvent,
  uploadEventCover,
} from "@/services/events";

const EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: "audition", label: "Audition" },
  { value: "festival", label: "Festival" },
  { value: "workshop", label: "Workshop" },
  { value: "concert", label: "Concert" },
  { value: "music_video", label: "Music video" },
  { value: "promotion", label: "Promotion" },
  { value: "celebration", label: "Celebration" },
  { value: "corporate_event", label: "Corporate event" },
  { value: "other", label: "Other" },
];

const DEFAULT_REGION: Region = {
  latitude: 44.7866,
  longitude: 20.4489,
  latitudeDelta: 0.1,
  longitudeDelta: 0.1,
};

type Step = "form" | "location" | "date" | "time";

function formatDate(date: Date) {
  return date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function formatTime(date: Date) {
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export default function EditEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [step, setStep] = useState<Step>("form");

  const [loading, setLoading] = useState(true);
  const [coverUri, setCoverUri] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [requirements, setRequirements] = useState("");
  const [price, setPrice] = useState("");
  const [dateTime, setDateTime] = useState<Date | null>(null);
  const [place, setPlace] = useState<GeocodedPlace | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { darkMode, palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  // location step local state
  const [locationQuery, setLocationQuery] = useState("");
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [marker, setMarker] = useState<{ latitude: number; longitude: number } | null>(null);

  // date/time step local drafts
  const [dateDraft, setDateDraft] = useState(new Date());
  const [timeDraft, setTimeDraft] = useState(new Date());

  useEffect(() => {
    getEventById(id).then((event) => {
      if (event) {
        setCoverUri(event.cover_image_url);
        setTitle(event.title);
        setDescription(event.description ?? "");
        setEventType(event.event_type);
        setSelectedStyles(event.dance_styles ?? []);
        setRequirements(event.requirements ?? "");
        setPrice(event.price !== null ? String(event.price) : "");

        const eventDate = new Date(event.event_date);
        setDateTime(eventDate);
        setDateDraft(eventDate);
        setTimeDraft(eventDate);

        const city = event.city ?? "";
        const coordinate = { latitude: event.location_lat ?? DEFAULT_REGION.latitude, longitude: event.location_lng ?? DEFAULT_REGION.longitude };
        setPlace({ address: city, city, ...coordinate });
        setLocationQuery(city);
        setMarker(coordinate);
        setRegion({ ...coordinate, latitudeDelta: 0.05, longitudeDelta: 0.05 });
      }
      setLoading(false);
    });
  }, [id]);

  const toggleStyle = (styleValue: string) => {
    setSelectedStyles((current) =>
      current.includes(styleValue) ? current.filter((s) => s !== styleValue) : [...current, styleValue]
    );
  };

  const pickCover = async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo library access is needed to choose a cover. Please allow it in your device settings.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.7,
    });
    if (!result.canceled && result.assets[0]) {
      setCoverUri(result.assets[0].uri);
    }
  };

  const handleSearchLocation = async () => {
    setSearchingLocation(true);
    const result = await searchPlace(locationQuery);
    setSearchingLocation(false);
    if (result) {
      setMarker({ latitude: result.latitude, longitude: result.longitude });
      setRegion({ latitude: result.latitude, longitude: result.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 });
      setLocationQuery(result.address);
    }
  };

  const handleMapPress = async (coordinate: { latitude: number; longitude: number }) => {
    setMarker(coordinate);
    const resolved = await reverseGeocode(coordinate.latitude, coordinate.longitude, locationQuery || "Selected location");
    setLocationQuery(resolved.address);
  };

  const [locatingMe, setLocatingMe] = useState(false);

  const useCurrentLocation = async () => {
    setError(null);
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      if (permission.canAskAgain) {
        setError("Location access is needed to use your current location.");
      } else {
        Alert.alert(
          "Location access needed",
          "Allow location access in Settings to use your current location.",
          [
            { text: "Cancel", style: "cancel" },
            { text: "Open Settings", onPress: () => Linking.openSettings() },
          ]
        );
      }
      return;
    }

    setLocatingMe(true);
    const position = await Location.getCurrentPositionAsync({});
    const coordinate = { latitude: position.coords.latitude, longitude: position.coords.longitude };
    const resolved = await reverseGeocode(coordinate.latitude, coordinate.longitude, "Current location");
    setLocatingMe(false);

    setMarker(coordinate);
    setRegion({ ...coordinate, latitudeDelta: 0.05, longitudeDelta: 0.05 });
    setLocationQuery(resolved.address);
  };

  const confirmLocation = () => {
    if (!marker) return;
    const address = locationQuery || "Selected location";
    setPlace({ address, city: address, latitude: marker.latitude, longitude: marker.longitude });
    setStep("form");
  };

  const confirmDate = () => {
    setDateTime((current) => {
      const merged = current ? new Date(current) : new Date();
      merged.setFullYear(dateDraft.getFullYear(), dateDraft.getMonth(), dateDraft.getDate());
      return merged;
    });
    setStep("form");
  };

  const confirmTime = () => {
    setDateTime((current) => {
      const merged = current ? new Date(current) : new Date();
      merged.setHours(timeDraft.getHours(), timeDraft.getMinutes(), 0, 0);
      return merged;
    });
    setStep("form");
  };

  const handleSave = () => {
    setError(null);

    if (!title.trim()) {
      setError("Give your event a title.");
      return;
    }
    if (!description.trim()) {
      setError("Write a description.");
      return;
    }
    if (!eventType) {
      setError("Pick an event type.");
      return;
    }
    if (!place) {
      setError("Set a location.");
      return;
    }
    if (!dateTime) {
      setError("Set a date and time.");
      return;
    }
    const parsedPrice = parsePrice(price);
    if (parsedPrice.error) {
      setError(parsedPrice.error);
      return;
    }

    Alert.alert("Save changes", "Are you sure you want to save these changes?", [
      { text: "No", style: "cancel" },
      { text: "Yes", onPress: saveEvent },
    ]);
  };

  const saveEvent = async () => {
    if (!eventType || !place || !dateTime) return;
    const parsedPrice = parsePrice(price);
    if (parsedPrice.error) return;

    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      setError("Not authenticated.");
      return;
    }

    // Only re-upload the cover if the user picked a new local one; otherwise keep the existing URL.
    let coverUrl: string | null = coverUri;
    if (coverUri && (coverUri.startsWith("file://") || coverUri.startsWith("content://"))) {
      const { publicUrl, error: uploadError } = await uploadEventCover(user.id, coverUri);
      if (uploadError) {
        setSaving(false);
        setError(`Couldn't upload cover: ${uploadError.message}`);
        return;
      }
      coverUrl = publicUrl ?? null;
    }

    const { error: updateError } = await updateEvent(id, {
      title: title.trim(),
      description: description.trim(),
      event_type: eventType,
      city: place.city,
      location_lat: place.latitude,
      location_lng: place.longitude,
      event_date: dateTime.toISOString(),
      requirements: requirements.trim(),
      cover_image_url: coverUrl,
      price: parsedPrice.value,
      dance_styles: selectedStyles,
    });

    setSaving(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    Alert.alert("Successfully edited event", undefined, [{ text: "OK", onPress: () => router.back() }]);
  };

  const handleDelete = () => {
    Alert.alert("Delete event", "Are you sure you want to delete this event?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          const { error: deleteError } = await deleteEvent(id);
          setDeleting(false);

          if (deleteError) {
            setError(deleteError.message);
            return;
          }

          Alert.alert("Successfully deleted event", undefined, [{ text: "OK", onPress: () => router.back() }]);
        },
      },
    ]);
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

  if (step === "location") {
    return (
      <View style={[styles.flex, { backgroundColor: palette.gradient[0] }]}>
        <View style={styles.stepHeader}>
          <Pressable onPress={() => setStep("form")} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color={palette.text} />
          </Pressable>
          <Text style={styles.stepTitle}>Set location</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.searchRow}>
          <Ionicons name="search" size={18} color={palette.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={locationQuery}
            onChangeText={setLocationQuery}
            placeholder="Search location..."
            placeholderTextColor={palette.textMuted}
            onSubmitEditing={handleSearchLocation}
            returnKeyType="search"
          />
          {searchingLocation ? <ActivityIndicator color={palette.text} /> : null}
        </View>

        {error ? <Text style={styles.locationError}>{error}</Text> : null}

        <View style={styles.mapWrapper}>
          {isExpoGo ? (
            <MapView
              style={styles.map}
              region={region}
              onPress={(e) => handleMapPress(e.nativeEvent.coordinate)}
              userInterfaceStyle={darkMode ? "dark" : "light"}
              customMapStyle={darkMode ? DARK_MAP_STYLE : undefined}
            >
              {marker ? (
                <Marker coordinate={marker} anchor={{ x: 0.5, y: 1 }}>
                  <View style={styles.markerWrapper}>
                    <View style={styles.markerLabel}>
                      <Text style={styles.markerLabelText} numberOfLines={1}>
                        {locationQuery || "Selected location"}
                      </Text>
                    </View>
                    <Ionicons name="location" size={34} color={palette.accent} />
                  </View>
                </Marker>
              ) : null}
            </MapView>
          ) : (
            <View style={styles.mapUnavailable}>
              <Ionicons name={marker ? "checkmark-circle" : "map-outline"} size={28} color="#fff" />
              <Text style={styles.mapUnavailableText}>
                {marker ? locationQuery || "Location selected" : "Search above or use your current location"}
              </Text>
            </View>
          )}

          <Pressable style={styles.locateButton} onPress={useCurrentLocation} disabled={locatingMe}>
            {locatingMe ? (
              <ActivityIndicator size="small" color={palette.text} />
            ) : (
              <Ionicons name="locate" size={20} color={palette.text} />
            )}
          </Pressable>
        </View>

        <Pressable style={styles.confirmButton} onPress={confirmLocation} disabled={!marker}>
          <Text style={styles.confirmButtonText}>Set location</Text>
        </Pressable>
      </View>
    );
  }

  if (step === "date") {
    return (
      <LinearGradient colors={palette.gradient} style={styles.flex}>
        <View style={styles.stepHeader}>
          <Pressable onPress={() => setStep("form")} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color={palette.text} />
          </Pressable>
          <Text style={styles.stepTitle}>Set date</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.pickerContainer}>
          <View style={styles.calendarCard}>
            <DateTimePicker
              value={dateDraft}
              mode="date"
              display={Platform.OS === "ios" ? "inline" : "default"}
              themeVariant={darkMode ? "dark" : "light"}
              accentColor={palette.accent}
              minimumDate={new Date()}
              onChange={(_, selected) => selected && setDateDraft(selected)}
            />
          </View>
        </View>

        <Pressable style={styles.confirmButton} onPress={confirmDate}>
          <Text style={styles.confirmButtonText}>Set date</Text>
        </Pressable>
      </LinearGradient>
    );
  }

  if (step === "time") {
    return (
      <LinearGradient colors={palette.gradient} style={styles.flex}>
        <View style={styles.stepHeader}>
          <Pressable onPress={() => setStep("form")} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color={palette.text} />
          </Pressable>
          <Text style={styles.stepTitle}>Set time</Text>
          <View style={{ width: 24 }} />
        </View>

        <View style={styles.pickerContainer}>
          <View style={styles.calendarCard}>
            <DateTimePicker
              value={timeDraft}
              mode="time"
              display="spinner"
              themeVariant={darkMode ? "dark" : "light"}
              textColor={palette.text}
              onChange={(_, selected) => selected && setTimeDraft(selected)}
            />
          </View>
        </View>

        <Pressable style={styles.confirmButton} onPress={confirmTime}>
          <Text style={styles.confirmButtonText}>Set time</Text>
        </Pressable>
      </LinearGradient>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <LinearGradient colors={palette.gradient} style={styles.background}>
        <ScrollView contentContainerStyle={[styles.formContainer, WEB_PAGE_CONTENT]} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.closeButton} hitSlop={12}>
            <Ionicons name="close" size={26} color={palette.text} />
          </Pressable>

          <Text style={styles.title}>Edit event</Text>

          <Pressable style={styles.coverBox} onPress={pickCover}>
            {coverUri ? (
              <Image source={{ uri: coverUri }} style={styles.coverImage} contentFit="cover" />
            ) : (
              <>
                <Ionicons name="image-outline" size={28} color={palette.text} />
                <Text style={styles.coverText}>Upload cover photo</Text>
              </>
            )}
          </Pressable>

          <Text style={styles.label}>Event title</Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Event title"
            placeholderTextColor={palette.textMuted}
            maxLength={LIMITS.eventTitle}
          />

          <Text style={styles.label}>Description</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={description}
            onChangeText={setDescription}
            placeholder="What's this event about?"
            placeholderTextColor={palette.textMuted}
            multiline
            maxLength={LIMITS.eventDescription}
          />
          <CharCounter value={description} max={LIMITS.eventDescription} />

          <Text style={styles.label}>Event type</Text>
          <View style={styles.chipRow}>
            {EVENT_TYPES.map((t) => (
              <Pressable
                key={t.value}
                style={[styles.chip, eventType === t.value && styles.chipSelected]}
                onPress={() => setEventType(t.value)}
              >
                <Text style={[styles.chipText, eventType === t.value && styles.chipTextSelected]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Dance styles (optional)</Text>
          <Text style={styles.helperText}>Helps us recommend this event to the right dancers</Text>
          <View style={styles.chipRow}>
            {DANCE_STYLES.map((s) => (
              <Pressable
                key={s}
                style={[styles.chip, selectedStyles.includes(s) && styles.chipSelected]}
                onPress={() => toggleStyle(s)}
              >
                <Text style={[styles.chipText, selectedStyles.includes(s) && styles.chipTextSelected]}>
                  #{s.replace(" ", "")}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Date</Text>
          <Pressable style={styles.fieldButton} onPress={() => setStep("date")}>
            <Ionicons name="calendar-outline" size={18} color={palette.text} />
            <Text style={styles.fieldButtonText}>{dateTime ? formatDate(dateTime) : "Select date"}</Text>
          </Pressable>

          <Text style={styles.label}>Time</Text>
          <Pressable style={styles.fieldButton} onPress={() => setStep("time")}>
            <Ionicons name="time-outline" size={18} color={palette.text} />
            <Text style={styles.fieldButtonText}>{dateTime ? formatTime(dateTime) : "Select time"}</Text>
          </Pressable>

          <Text style={styles.label}>Location</Text>
          <Pressable style={styles.fieldButton} onPress={() => setStep("location")}>
            <Ionicons name="location-outline" size={18} color={palette.text} />
            <Text style={styles.fieldButtonText}>{place ? place.city : "Select location"}</Text>
          </Pressable>

          <Text style={styles.label}>Requirements</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={requirements}
            onChangeText={setRequirements}
            placeholder="What are you looking for?"
            placeholderTextColor={palette.textMuted}
            multiline
            maxLength={LIMITS.eventRequirements}
          />
          <CharCounter value={requirements} max={LIMITS.eventRequirements} />

          <Text style={styles.label}>Price in din (optional)</Text>
          <TextInput
            style={styles.input}
            value={price}
            onChangeText={setPrice}
            placeholder="0 din"
            placeholderTextColor={palette.textMuted}
            keyboardType="number-pad"
            maxLength={10}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable style={styles.postButton} onPress={handleSave} disabled={saving || deleting}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.postButtonText}>Save changes</Text>}
          </Pressable>

          <Pressable style={styles.deleteButton} onPress={handleDelete} disabled={saving || deleting}>
            {deleting ? (
              <ActivityIndicator color="#D0342C" />
            ) : (
              <Text style={styles.deleteButtonText}>Delete event</Text>
            )}
          </Pressable>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

function createStyles(p: Palette) {
  return StyleSheet.create({
    flex: { flex: 1 },
    background: { flex: 1 },
    centered: { flex: 1, alignItems: "center", justifyContent: "center" },
    formContainer: { flexGrow: 1, alignItems: "center", padding: 24, paddingTop: 60, paddingBottom: 60 },
    closeButton: { position: "absolute", top: 16, left: 16 },
    title: { fontSize: 22, fontWeight: "700", color: p.text, marginBottom: 20 },
    error: { color: "#D0342C", fontSize: 13, marginBottom: 12, textAlign: "center" },
    coverBox: {
      width: "100%",
      height: 140,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginBottom: 20,
      overflow: "hidden",
    },
    coverImage: { width: "100%", height: "100%" },
    coverText: { color: p.raisedText, fontSize: 13, fontWeight: "700" },
    label: { fontSize: 14, fontWeight: "700", color: p.text, alignSelf: "flex-start", marginBottom: 6 },
    helperText: { fontSize: 12, color: p.textMuted, alignSelf: "flex-start", marginBottom: 10 },
    input: {
      width: "100%",
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 20,
      paddingHorizontal: 18,
      paddingVertical: 12,
      fontSize: 15,
      color: p.raisedText,
      marginBottom: 16,
    },
    inputMultiline: { minHeight: 70, textAlignVertical: "top" },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, width: "100%", marginBottom: 16 },
    chip: { backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 18 },
    chipSelected: { backgroundColor: p.selectedBg, borderColor: p.selectedBg },
    chipText: { color: p.raisedText, fontSize: 13, fontWeight: "700" },
    chipTextSelected: { color: p.selectedText },
    fieldButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      width: "100%",
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 20,
      paddingHorizontal: 18,
      paddingVertical: 14,
      marginBottom: 16,
    },
    fieldButtonText: { color: p.raisedText, fontSize: 15, fontWeight: "700" },
    postButton: {
      marginTop: 10,
      backgroundColor: p.buttonBg,
      paddingVertical: 15,
      paddingHorizontal: 48,
      borderRadius: 28,
      alignItems: "center",
      width: "100%",
    },
    postButtonText: { color: p.buttonText, fontWeight: "700", fontSize: 16 },
    deleteButton: {
      marginTop: 14,
      paddingVertical: 12,
      alignItems: "center",
      width: "100%",
    },
    deleteButtonText: { color: "#D0342C", fontWeight: "700", fontSize: 15 },

    // Step screens (location / date / time)
    stepHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingTop: 56,
      paddingHorizontal: 20,
      paddingBottom: 12,
    },
    stepTitle: { fontSize: 18, fontWeight: "700", color: p.text },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      marginHorizontal: 20,
      borderRadius: 20,
      paddingHorizontal: 16,
      paddingVertical: 10,
      marginBottom: 12,
    },
    searchInput: { flex: 1, fontSize: 15, color: p.raisedText },
    locationError: { color: "#D0342C", fontSize: 12, marginHorizontal: 20, marginBottom: 8, textAlign: "center" },
    mapWrapper: { flex: 1 },
    map: { flex: 1 },
    mapUnavailable: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: p.accent,
      paddingHorizontal: 40,
    },
    mapUnavailableText: { color: "#fff", fontSize: 13, fontWeight: "700", textAlign: "center" },
    locateButton: {
      position: "absolute",
      bottom: 16,
      right: 16,
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    markerWrapper: { alignItems: "center" },
    markerLabel: {
      backgroundColor: p.accent,
      paddingVertical: 5,
      paddingHorizontal: 10,
      borderRadius: 12,
      maxWidth: 180,
      marginBottom: 4,
    },
    markerLabelText: { color: "#fff", fontSize: 11, fontWeight: "700" },
    pickerContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
    calendarCard: {
      backgroundColor: p.raisedCard, borderWidth: 1, borderColor: p.raisedCardBorder,
      borderRadius: 20,
      padding: 12,
      marginHorizontal: 20,
    },
    confirmButton: {
      backgroundColor: p.buttonBg,
      paddingVertical: 15,
      alignItems: "center",
      margin: 20,
      borderRadius: 28,
    },
    confirmButtonText: { color: p.buttonText, fontWeight: "700", fontSize: 16 },
  });
}
