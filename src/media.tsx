import React, { useEffect } from "react";
import { Image, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from "expo-audio";
import { ImagePlus, Mic, Pause, Play, Square, X } from "lucide-react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";
import { useTheme } from "./theme";
import { Row, toast } from "./ui";

/** Elige una foto de la galería (equivale al <input type="file"> web). */
export function PhotoPicker({ img, onChange, label }: { img?: string; onChange: (uri?: string) => void; label: string }) {
  const { c } = useTheme();
  const pick = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
      if (!r.canceled && r.assets[0]) onChange(r.assets[0].uri);
    } catch {
      toast.error("No se pudo abrir la galería");
    }
  };
  return (
    <Row gap={8}>
      <Pressable onPress={() => void pick()} accessibilityLabel={label} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.secondary, alignItems: "center", justifyContent: "center" }}>
        <ImagePlus size={18} color={c.secondaryFg} />
      </Pressable>
      {img && (
        <View>
          <Image source={{ uri: img }} style={{ width: 40, height: 40, borderRadius: 12, borderWidth: 1, borderColor: c.border }} />
          <Pressable onPress={() => onChange(undefined)} accessibilityLabel="Quitar foto" style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: c.fg, alignItems: "center", justifyContent: "center" }}>
            <X size={12} color={c.bg} />
          </Pressable>
        </View>
      )}
    </Row>
  );
}

/** Graba una nota de voz con el micrófono usando expo-audio. */
export function AudioRecorder({ onChange }: { onChange: (uri?: string) => void }) {
  const { c } = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 200);
  const on = recorderState.isRecording;

  const toggle = async () => {
    try {
      if (on) {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        if (recorder.uri) onChange(recorder.uri);
        return;
      }

      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        toast.error("No se pudo usar el micrófono", { description: "Activa el permiso en los ajustes del teléfono." });
        return;
      }

      onChange(undefined);
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      toast.error("No se pudo grabar el audio");
    }
  };

  return (
    <Pressable onPress={() => void toggle()} accessibilityLabel={on ? "Detener grabación" : "Grabar audio"} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: on ? c.destructive : c.secondary, alignItems: "center", justifyContent: "center" }}>
      {on ? <Square size={16} color="#fff" /> : <Mic size={18} color={c.secondaryFg} />}
    </Pressable>
  );
}

/** Reproductor sencillo de una nota de voz usando expo-audio. */
export function AudioPlayer({ uri, onRemove }: { uri: string; onRemove?: () => void }) {
  const { c } = useTheme();
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  const playing = Boolean(status.playing);
  const safeCurrent = Number.isFinite(status.currentTime) ? status.currentTime : 0;
  const safeDuration = Number.isFinite(status.duration) ? status.duration : 0;
  const pos = safeCurrent * 1000;
  const dur = safeDuration * 1000;

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {
        // Ignorar si el reproductor ya fue liberado
      }
    };
  }, [player]);

  const toggle = async () => {
    try {
      if (playing) {
        player.pause();
      } else {
        if (status.didJustFinish || (safeDuration > 0 && safeCurrent >= safeDuration)) {
          player.seekTo(0);
        }
        player.play();
      }
    } catch {
      toast.error("No se pudo reproducir el audio");
    }
  };

  const fmt = (ms: number) => {
    const safeMs = Math.max(0, Math.floor(ms || 0));
    return `${Math.floor(safeMs / 60000)}:${String(Math.floor((safeMs % 60000) / 1000)).padStart(2, "0")}`;
  };

  return (
    <Row gap={10} style={{ backgroundColor: c.muted, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 6 }}>
      <Pressable onPress={() => void toggle()} accessibilityLabel={playing ? "Pausar" : "Reproducir"} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
        {playing ? <Pause size={14} color="#fff" /> : <Play size={14} color="#fff" />}
      </Pressable>
      <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.border }}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.primary, width: `${dur > 0 ? Math.min(100, (pos / dur) * 100) : 0}%` }} />
      </View>
      <Text style={{ color: c.mutedFg, fontSize: 12 }}>{fmt(dur > 0 ? dur : pos)}</Text>
      {onRemove && (
        <Pressable onPress={onRemove} accessibilityLabel="Quitar audio" style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" }}>
          <X size={14} color={c.mutedFg} />
        </Pressable>
      )}
    </Row>
  );
}

/* ───── Gráficas de barras (react-native-svg) ───── */

export type BarDatum = { name: string; a: number; b: number };
const niceMax = (v: number) => {
  if (v <= 4) return 4;
  const step = v <= 10 ? 2 : v <= 20 ? 5 : 10;
  return Math.ceil(v / step) * step;
};

/** Barras agrupadas (lado a lado) o apiladas por categoría. */
export function Bars({
  data,
  colors,
  width,
  height = 200,
  stacked,
  barWidth = 16,
}: {
  data: BarDatum[];
  colors: [string, string];
  width: number;
  height?: number;
  stacked?: boolean;
  barWidth?: number;
}) {
  const { c } = useTheme();
  const L = 28,
    B = 24,
    T = 8;
  const max = niceMax(Math.max(1, ...data.map((d) => (stacked ? d.a + d.b : Math.max(d.a, d.b)))));
  const ph = height - B - T;
  const gw = (width - L) / Math.max(data.length, 1);
  const y = (v: number) => T + ph - (v / max) * ph;
  const ticks = [0, max / 4, max / 2, (max * 3) / 4, max];
  return (
    <Svg width={width} height={height}>
      {ticks.map((t, i) => (
        <React.Fragment key={i}>
          <Line x1={L} x2={width} y1={y(t)} y2={y(t)} stroke={c.border} strokeWidth={1} />
          <SvgText x={L - 6} y={y(t) + 3.5} fontSize={10} fill={c.mutedFg} textAnchor="end">
            {Math.round(t * 10) / 10}
          </SvgText>
        </React.Fragment>
      ))}
      {data.map((d, i) => {
        const cx = L + gw * i + gw / 2;
        return (
          <React.Fragment key={d.name + i}>
            {stacked ? (
              <>
                <Rect x={cx - barWidth / 2} y={y(d.a)} width={barWidth} height={ph - (y(d.a) - T)} fill={colors[0]} />
                <Rect x={cx - barWidth / 2} y={y(d.a + d.b)} width={barWidth} height={y(d.a) - y(d.a + d.b)} fill={colors[1]} rx={d.b > 0 ? 4 : 0} />
              </>
            ) : (
              <>
                <Rect x={cx - barWidth - 2} y={y(d.a)} width={barWidth} height={ph - (y(d.a) - T)} fill={colors[0]} rx={4} />
                <Rect x={cx + 2} y={y(d.b)} width={barWidth} height={ph - (y(d.b) - T)} fill={colors[1]} rx={4} />
              </>
            )}
            <SvgText x={cx} y={height - 7} fontSize={10} fill={c.mutedFg} textAnchor="middle">
              {d.name}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}