/**
 * Website camera (laptop webcam or phone camera in the browser). The phone app uses
 * camera-recorder.tsx with expo-camera, which can't record in a browser.
 *
 * The camera picture is cut to an upright 9:16 frame on a canvas and recorded with the browser's
 * MediaRecorder, so a landscape laptop webcam gives the same shape of video as a phone. MP4 is
 * used whenever the browser can make it: WebM videos don't play in the iPhone app, so a browser
 * that can only record WebM is told to upload a video instead.
 */
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";

import { useSongSearch } from "@/hooks/use-song-search";
import type { Song } from "@/services/music";

interface CameraRecorderProps {
  visible: boolean;
  onClose: () => void;
  onRecorded: (uri: string, song: Song | null) => void;
}

const MAX_DURATION_SECONDS = 60;
const COUNTDOWN_SECONDS = 3;
const ACCENT = "#C06BE4";
/** Size of the recorded video: upright, like a phone video. */
const OUT_WIDTH = 720;
const OUT_HEIGHT = 1280;

/** MP4 first: it plays everywhere, including the iPhone app. */
const MP4_TYPES = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"];

function pickMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return MP4_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

/** Whether this browser can record a video the whole app can play (MP4, camera access). */
export function canRecordVideo() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && pickMimeType() !== null;
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function CameraRecorder({ visible, onClose, onRecorded }: CameraRecorderProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [hasSeveralCameras, setHasSeveralCameras] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [timerEnabled, setTimerEnabled] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [showSongPicker, setShowSongPicker] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const { songQuery, setSongQuery, songResults, searching, resetSongSearch } = useSongSearch();

  const previewRef = useRef<HTMLVideoElement | null>(null);
  const songRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const discardRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mimeType = pickMimeType();

  // Opens the camera while the screen is shown; switching cameras opens the other one.
  useEffect(() => {
    if (!visible || !mimeType) return;
    let cancelled = false;
    let opened: MediaStream | null = null;

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true,
      })
      .then(async (media) => {
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        opened = media;
        setCameraError(null);
        setStream(media);
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) setHasSeveralCameras(devices.filter((d) => d.kind === "videoinput").length > 1);
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            "Camera and microphone access are needed to record a video. Allow them for this site in your browser, then try again."
          );
        }
      });

    return () => {
      cancelled = true;
      opened?.getTracks().forEach((t) => t.stop());
      setStream(null);
    };
  }, [visible, facing, mimeType, retryKey]);

  // The preview shows the live camera.
  useEffect(() => {
    const video = previewRef.current;
    if (!video) return;
    video.srcObject = stream;
    if (stream) video.play().catch(() => undefined);
  }, [stream]);

  const clearTimers = useCallback(() => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    countdownTimerRef.current = null;
    elapsedTimerRef.current = null;
    stopTimerRef.current = null;
    frameRef.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const stopSong = () => {
    songRef.current?.pause();
  };

  const stopRecording = () => {
    stopSong();
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  };

  const beginRecording = async () => {
    const source = previewRef.current;
    if (!stream || !source || !mimeType) return;
    const song = selectedSong;

    // The song is started first and the recording only once it is really playing: a song that
    // takes a moment to start would otherwise be ahead of the dancing when the video plays.
    if (song && songRef.current) {
      songRef.current.currentTime = 0;
      try {
        await songRef.current.play();
      } catch {
        // The browser refused to play it; record anyway.
      }
    }

    // Each frame: the middle of the camera picture, cut to 9:16, drawn on the canvas.
    const canvas = document.createElement("canvas");
    canvas.width = OUT_WIDTH;
    canvas.height = OUT_HEIGHT;
    const context = canvas.getContext("2d");
    const draw = () => {
      const vw = source.videoWidth;
      const vh = source.videoHeight;
      if (context && vw && vh) {
        const target = OUT_WIDTH / OUT_HEIGHT;
        const sw = vw / vh > target ? vh * target : vw;
        const sh = vw / vh > target ? vh : vw / target;
        context.drawImage(source, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, OUT_WIDTH, OUT_HEIGHT);
      }
      frameRef.current = requestAnimationFrame(draw);
    };
    draw();

    const output = canvas.captureStream(30);
    // With a song picked the video is recorded without the mic: the feed plays the song over it.
    if (!selectedSong) stream.getAudioTracks().forEach((track) => output.addTrack(track));

    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(output, { mimeType, videoBitsPerSecond: 2_500_000 });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      clearTimers();
      output.getVideoTracks().forEach((track) => track.stop());
      setRecording(false);
      recorderRef.current = null;
      if (discardRef.current) {
        discardRef.current = false;
        return;
      }
      if (chunks.length === 0) return;
      const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
      setSelectedSong(null);
      onRecorded(URL.createObjectURL(blob), song);
    };

    recorder.start(1000);
    setRecording(true);
    setElapsed(0);
    elapsedTimerRef.current = setInterval(() => setElapsed((s) => s + 1), 1000);
    stopTimerRef.current = setTimeout(stopRecording, MAX_DURATION_SECONDS * 1000);
  };

  const handleRecordPress = () => {
    if (recording) {
      stopRecording();
      return;
    }
    if (countdown !== null) {
      clearTimers();
      setCountdown(null);
      return;
    }
    if (!timerEnabled) {
      beginRecording();
      return;
    }
    setCountdown(COUNTDOWN_SECONDS);
    countdownTimerRef.current = setInterval(() => {
      setCountdown((c) => {
        if (c === null) return null;
        if (c <= 1) {
          if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
          beginRecording();
          return null;
        }
        return c - 1;
      });
    }, 1000);
  };

  const handleClose = () => {
    if (recording) {
      discardRef.current = true;
      stopRecording();
    }
    clearTimers();
    stopSong();
    setCountdown(null);
    setSelectedSong(null);
    setShowSongPicker(false);
    resetSongSearch();
    onClose();
  };

  if (!visible) return null;

  // An upright frame that fits the window: the whole screen on a phone, centred on a laptop.
  const frameHeight = Math.min(windowHeight, (windowWidth * 16) / 9);
  const frameWidth = Math.min(windowWidth, (frameHeight * 9) / 16);

  let message: string | null = null;
  if (!mimeType) {
    message =
      "This browser can't record videos that play on every phone. Use Chrome, Edge or Safari (up to date), or upload a video instead.";
  } else if (cameraError) {
    message = cameraError;
  }

  if (message) {
    return (
      <Modal visible animationType="fade" onRequestClose={handleClose}>
        <View style={styles.permissionContainer}>
          <Ionicons name="camera-outline" size={48} color="#fff" />
          <Text style={styles.permissionText}>{message}</Text>
          {mimeType ? (
            <Pressable style={styles.permissionButton} onPress={() => setRetryKey((k) => k + 1)}>
              <Text style={styles.permissionButtonText}>Try again</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={handleClose} hitSlop={12}>
            <Text style={styles.permissionCancel}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    );
  }

  const idle = !recording && countdown === null;

  return (
    <Modal visible animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={[styles.frame, { width: frameWidth, height: frameHeight }]}>
          <video
            ref={previewRef}
            muted
            playsInline
            autoPlay
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              // Front camera: shown like a mirror; the recording itself is not mirrored.
              transform: facing === "user" ? "scaleX(-1)" : undefined,
            }}
          />
          {selectedSong ? <audio ref={songRef} src={selectedSong.previewUrl} loop preload="auto" /> : null}

          {!stream ? (
            <View style={styles.countdownOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color="#fff" />
            </View>
          ) : null}

          <Pressable style={styles.closeButton} onPress={handleClose} hitSlop={12} accessibilityLabel="Close camera">
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>

          {idle && hasSeveralCameras ? (
            <Pressable
              style={styles.flipButton}
              onPress={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
              hitSlop={12}
              accessibilityLabel="Switch camera"
            >
              <Ionicons name="camera-reverse-outline" size={26} color="#fff" />
            </Pressable>
          ) : null}

          {idle ? (
            <Pressable
              style={[styles.timerButton, timerEnabled && styles.timerButtonActive]}
              onPress={() => setTimerEnabled((t) => !t)}
              hitSlop={12}
              accessibilityLabel="3 second timer"
            >
              <Ionicons name="timer-outline" size={22} color={timerEnabled ? "#170F2B" : "#fff"} />
            </Pressable>
          ) : null}

          {idle ? (
            selectedSong ? (
              <View style={styles.songChip}>
                <Pressable style={styles.songChipTap} onPress={() => setShowSongPicker(true)}>
                  <Ionicons name="musical-notes" size={14} color="#fff" />
                  <Text style={styles.songChipText} numberOfLines={1}>
                    {selectedSong.title} - {selectedSong.artist}
                  </Text>
                </Pressable>
                <Pressable onPress={() => setSelectedSong(null)} hitSlop={8}>
                  <Ionicons name="close-circle" size={16} color="#fff" />
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.songChip} onPress={() => setShowSongPicker(true)}>
                <Ionicons name="musical-notes-outline" size={14} color="#fff" />
                <Text style={styles.songChipText}>Add sound</Text>
              </Pressable>
            )
          ) : null}

          {countdown !== null ? (
            <View style={styles.countdownOverlay} pointerEvents="none">
              <Text style={styles.countdownText}>{countdown}</Text>
            </View>
          ) : null}

          {recording ? (
            <View style={styles.elapsedRow} pointerEvents="none">
              <View style={styles.recDot} />
              <Text style={styles.elapsedText}>
                {formatTime(elapsed)} / {formatTime(MAX_DURATION_SECONDS)}
              </Text>
            </View>
          ) : null}

          <View style={styles.bottomRow}>
            <Pressable
              onPress={handleRecordPress}
              style={[styles.recordOuter, !stream && styles.recordDisabled]}
              disabled={!stream}
              hitSlop={12}
              accessibilityLabel={recording ? "Stop recording" : "Start recording"}
            >
              <View style={[styles.recordInner, recording && styles.recordInnerActive]} />
            </Pressable>
          </View>

          {showSongPicker ? (
            <View style={styles.songPickerOverlay}>
              <View style={styles.songPickerCard}>
                <View style={styles.songPickerHeader}>
                  <Text style={styles.songPickerTitle}>Add sound</Text>
                  <Pressable onPress={() => setShowSongPicker(false)} hitSlop={8}>
                    <Ionicons name="close" size={22} color="#fff" />
                  </Pressable>
                </View>
                <TextInput
                  style={styles.songInput}
                  value={songQuery}
                  onChangeText={setSongQuery}
                  placeholder="Search for a song..."
                  placeholderTextColor="rgba(255,255,255,0.5)"
                  autoFocus
                />
                {searching ? <ActivityIndicator color="#fff" style={{ marginVertical: 12 }} /> : null}
                <ScrollView style={styles.songResultsScroll} keyboardShouldPersistTaps="handled">
                  {songResults.map((song) => (
                    <Pressable
                      key={song.id}
                      style={styles.songResultRow}
                      onPress={() => {
                        setSelectedSong(song);
                        resetSongSearch();
                        setShowSongPicker(false);
                      }}
                    >
                      <Image source={{ uri: song.artworkUrl }} style={styles.songArtwork} />
                      <View style={styles.songResultInfo}>
                        <Text style={styles.songResultTitle} numberOfLines={1}>
                          {song.title}
                        </Text>
                        <Text style={styles.songResultArtist} numberOfLines={1}>
                          {song.artist}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  frame: { overflow: "hidden", backgroundColor: "#111" },
  permissionContainer: {
    flex: 1,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 16,
  },
  permissionText: { color: "#fff", fontSize: 15, textAlign: "center", maxWidth: 420 },
  permissionButton: { backgroundColor: ACCENT, paddingVertical: 14, paddingHorizontal: 32, borderRadius: 24 },
  permissionButtonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  permissionCancel: { color: "rgba(255,255,255,0.7)", fontSize: 14, fontWeight: "600" },
  closeButton: { position: "absolute", top: 20, left: 16, zIndex: 10 },
  flipButton: { position: "absolute", top: 20, right: 16, zIndex: 10 },
  timerButton: {
    position: "absolute",
    top: 66,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  timerButtonActive: { backgroundColor: ACCENT },
  songChip: {
    position: "absolute",
    top: 20,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 18,
    paddingVertical: 8,
    paddingHorizontal: 14,
    maxWidth: "60%",
    zIndex: 10,
  },
  songChipTap: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  songChipText: { color: "#fff", fontSize: 12, fontWeight: "700", flexShrink: 1 },
  countdownOverlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  countdownText: { color: "#fff", fontSize: 96, fontWeight: "800", textShadowColor: "rgba(0,0,0,0.5)", textShadowRadius: 12 },
  elapsedRow: {
    position: "absolute",
    top: 72,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#D0342C" },
  elapsedText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  bottomRow: { position: "absolute", bottom: 36, alignSelf: "center" },
  recordOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 5,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  recordDisabled: { opacity: 0.4 },
  recordInner: { width: 66, height: 66, borderRadius: 33, backgroundColor: "#D0342C" },
  recordInnerActive: { width: 32, height: 32, borderRadius: 6 },
  songPickerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
    zIndex: 20,
  },
  songPickerCard: {
    backgroundColor: "#1C1235",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: "70%",
  },
  songPickerHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  songPickerTitle: { color: "#fff", fontSize: 16, fontWeight: "700" },
  songInput: {
    backgroundColor: "rgba(255,255,255,0.1)",
    color: "#fff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
  },
  songResultsScroll: { marginTop: 8 },
  songResultRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  songArtwork: { width: 44, height: 44, borderRadius: 8 },
  songResultInfo: { flex: 1 },
  songResultTitle: { color: "#fff", fontSize: 14, fontWeight: "700" },
  songResultArtist: { color: "rgba(255,255,255,0.6)", fontSize: 12 },
});
