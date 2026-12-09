import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { ChevronDown, ChevronRight, Pencil, Send, Trash2, Zap } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Field, IconCircle, Row, Select, SelectOrType, Txt, toast } from "./ui";
import { HOURS, ROOM_GROUPS, SEM, TODAY, fmtDate, iso, parse, type CalEvent, type Tut } from "./data";
import {
  createCalendarEventInDb,
  deleteCalendarEventInDb,
  updateCalendarEventInDb,
} from "./calendarDb";

const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const plain = (p?: string) => (p ?? "").replace(/^Aula\s*/i, "").trim();

const isValidIsoDate = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, day] = d.split("-").map(Number);
  const dt = new Date(y, m - 1, day);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === day;
};

/** Genera las próximas fechas hábiles (Lunes a Viernes) a partir de hoy (o incluyendo una fecha en edición). */
const buildWeekdayOptions = (extraIsoDate?: string) => {
  const baseDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
  const opts: { label: string; value: string }[] = [];

  for (let offset = 0; offset < 14 && opts.length < 5; offset++) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    const dow = dt.getDay();
    if (dow >= 1 && dow <= 5) {
      const value = iso(dt);
      const dayName = WEEKDAYS[dow];
      opts.push({
        label: `${dayName} (${fmtDate(value)})`,
        value,
      });
    }
  }

  if (extraIsoDate && isValidIsoDate(extraIsoDate) && !opts.some((o) => o.value === extraIsoDate)) {
    const parsed = parse(extraIsoDate);
    const dayName = WEEKDAYS[parsed.getDay()];
    opts.unshift({
      label: `${dayName} (${fmtDate(extraIsoDate)})`,
      value: extraIsoDate,
    });
  }

  return opts;
};

/** Tutoría de última hora: muestra los salones libres para un día (Lunes a Viernes) y hora, y avisa a los inscritos. */
export function LastMinute({
  t,
  tuts,
  events,
  setEvents,
  role,
  name,
  currentUserId,
  onSync,
}: {
  t: Tut;
  tuts: Tut[];
  events: CalEvent[];
  setEvents: React.Dispatch<React.SetStateAction<CalEvent[]>>;
  role: "tutor" | "prep";
  name: string;
  currentUserId?: number;
  onSync?: () => Promise<void> | void;
}) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const initialOptions = useMemo(() => buildWeekdayOptions(), []);
  const [date, setDate] = useState(initialOptions[0]?.value ?? iso(TODAY));
  const [hour, setHour] = useState(HOURS[2]);
  const [room, setRoom] = useState("");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const dayOptions = useMemo(
    () => buildWeekdayOptions(editId !== null ? date : undefined),
    [editId, date]
  );

  const mine = events
    .filter((e) => e.lastMinute && e.course === t.name && e.byName === name)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));

  const validDate = isValidIsoDate(date);
  const weekday = validDate ? WEEKDAYS[parse(date).getDay()] : "";
  const normalizedHour = hour.trim();

  // Un salón se considera ocupado si otra tutoría u otro evento lo usa a esa fecha y hora.
  const busy = (r: string) =>
    tuts.some(
      (x) => x.sem === SEM && x.room === r && x.day === weekday && x.hour === normalizedHour
    ) ||
    events.some(
      (e) =>
        e.id !== editId &&
        plain(e.place) === r &&
        e.date === date &&
        (e.time ?? "").trim() === normalizedHour
    );

  const groups = ROOM_GROUPS.map((g) => ({ ...g, free: g.rooms.filter((r) => !busy(r)) })).filter(
    (g) => g.free.length > 0
  );
  const chosen = room && !busy(room) ? room : "";

  const reset = () => {
    setOpen(false);
    setEditId(null);
    setRoom("");
    setTitle("");
    setDate(initialOptions[0]?.value ?? iso(TODAY));
    setHour(HOURS[2]);
  };

  const startEdit = (e: CalEvent) => {
    setEditId(e.id);
    setDate(e.date);
    setHour(e.time ?? HOURS[2]);
    setRoom(plain(e.place));
    setTitle(e.title);
    setOpen(true);
  };

  const notify = async () => {
    if (saving) return;
    if (!validDate || !normalizedHour) {
      return toast.error("Elige un día (Lunes a Viernes) y la hora");
    }
    if (!chosen) return toast.error("Elige un salón");

    const data = {
      title: title.trim() || `Tutoría de última hora · ${t.name}`,
      date,
      time: normalizedHour,
      place: `Aula ${chosen}`,
    };

    const snapshot = events;
    setSaving(true);

    try {
      if (editId !== null) {
        setEvents((prev) => prev.map((e) => (e.id === editId ? { ...e, ...data } : e)));
        const { error } = await updateCalendarEventInDb(editId, {
          title: data.title,
          date: data.date,
          time: data.time,
          place: data.place,
        });

        if (error) {
          setEvents(snapshot);
          toast.error("No se pudo actualizar en Supabase");
          return;
        }

        if (onSync) await onSync();
        toast.success("Tutoría modificada", {
          description: `${t.enrolled.length} inscritos notificados del cambio.`,
        });
      } else {
        const newEvt: CalEvent = {
          id: Date.now(),
          kind: "tutoria",
          course: t.name,
          ...data,
          by: role,
          byName: name,
          confirmed: true,
          remind: true,
          lastMinute: true,
        };

        setEvents((prev) => [...prev, newEvt]);
        const { error } = await createCalendarEventInDb({
          kind: "tutoria",
          title: newEvt.title,
          course: newEvt.course,
          date: newEvt.date,
          time: newEvt.time,
          place: newEvt.place,
          by: role,
          byName: name,
          userId: currentUserId,
          confirmed: true,
          remind: true,
        });

        if (error) {
          setEvents(snapshot);
          toast.error("No se pudo guardar en Supabase");
          return;
        }

        if (onSync) await onSync();
        toast.success("Tutoría programada y estudiantes notificados", {
          description: `${t.enrolled.length} inscritos · Aula ${chosen} · ${weekday} (${normalizedHour})`,
        });
      }

      reset();
    } catch {
      setEvents(snapshot);
      toast.error(
        editId !== null
          ? "No se pudo actualizar en Supabase"
          : "No se pudo guardar en Supabase"
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e: CalEvent) => {
    if (deletingId === e.id) return;

    const snapshot = events;
    setDeletingId(e.id);
    setEvents((prev) => prev.filter((x) => x.id !== e.id));

    try {
      const { error } = await deleteCalendarEventInDb(e.id);
      if (error) {
        setEvents(snapshot);
        toast.error("No se pudo cancelar en Supabase");
        return;
      }

      if (editId === e.id) reset();
      if (onSync) await onSync();
      toast("Tutoría cancelada", {
        description: `${t.enrolled.length} inscritos notificados.`,
      });
    } catch {
      setEvents(snapshot);
      toast.error("No se pudo cancelar en Supabase");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <View style={{ borderRadius: 16, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>
      <Pressable
        onPress={() => (open ? reset() : setOpen(true))}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}
      >
        <IconCircle icon={Zap} bg={c.accent} fg={c.accentFg} radius={12} iconSize={20} />
        <View style={{ flex: 1 }}>
          <Txt size={14.5} weight="600">
            Tutoría de última hora
          </Txt>
          <Txt size={12.5} muted>
            Elige un salón libre y avisa a tus estudiantes
          </Txt>
        </View>
        {open ? (
          <ChevronDown size={20} color={c.mutedFg} />
        ) : (
          <ChevronRight size={20} color={c.mutedFg} />
        )}
      </Pressable>

      {mine.length > 0 && (
        <View
          style={{
            padding: 14,
            paddingTop: 12,
            gap: 8,
            borderTopWidth: 1,
            borderTopColor: c.border,
          }}
        >
          <Txt size={12} muted style={{ textTransform: "uppercase", letterSpacing: 1 }}>
            Tus tutorías de última hora
          </Txt>
          {mine.map((e) => (
            <Row
              key={e.id}
              gap={8}
              style={{ backgroundColor: c.muted, borderRadius: 12, padding: 10 }}
            >
              <View style={{ flex: 1 }}>
                <Txt size={13.5} weight="600" numberOfLines={1}>
                  {e.title}
                </Txt>
                <Txt size={12} muted numberOfLines={1}>
                  {WEEKDAYS[parse(e.date).getDay()]} · {fmtDate(e.date)} · {e.time} · {e.place}
                </Txt>
              </View>
              <Pressable
                onPress={() => startEdit(e)}
                accessibilityLabel="Modificar"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: c.accent,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Pencil size={14} color={c.accentFg} />
              </Pressable>
              <Pressable
                disabled={deletingId === e.id}
                onPress={() => void remove(e)}
                accessibilityLabel="Eliminar"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: c.card,
                  opacity: deletingId === e.id ? 0.5 : 1,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Trash2 size={14} color={c.mutedFg} />
              </Pressable>
            </Row>
          ))}
        </View>
      )}

      {open && (
        <View
          style={{
            padding: 14,
            paddingTop: 12,
            gap: 12,
            borderTopWidth: 1,
            borderTopColor: c.border,
          }}
        >
          <Txt size={14} weight="600">
            {editId !== null ? "Modificar tutoría" : "Nueva tutoría"}
          </Txt>
          <Field
            value={title}
            onChangeText={setTitle}
            placeholder="Tema, ej. Repaso rápido antes del parcial"
          />
          <View>
            <Txt size={13} weight="600" style={{ marginBottom: 6 }}>
              Día (Lunes a Viernes)
            </Txt>
            <Select
              title="Día de la tutoría"
              placeholder="Elige un día"
              value={date}
              onChange={(v) => {
                setDate(v);
                setRoom("");
              }}
              options={dayOptions}
            />
          </View>
          <View>
            <Txt size={13} weight="600" style={{ marginBottom: 6 }}>
              Horario
            </Txt>
            <SelectOrType
              title="Hora"
              value={hour}
              onChange={(v) => {
                setHour(v);
                setRoom("");
              }}
              options={HOURS.map((h) => ({ label: h, value: h }))}
              placeholder="Ej. 4:15 – 5:45 p. m."
            />
          </View>
          <View>
            <Txt size={13} weight="600" style={{ marginBottom: 6 }}>
              Salones disponibles
            </Txt>
            {groups.length === 0 ? (
              <Txt size={13} muted>
                No hay salones libres a esa hora.
              </Txt>
            ) : (
              <Select
                title="Elige un salón libre"
                placeholder="Elige un salón libre"
                value={chosen}
                onChange={setRoom}
                options={groups.flatMap((g) =>
                  g.free.map((r) => ({ label: `Aula ${r}`, value: r, group: g.label }))
                )}
              />
            )}
          </View>
          <Btn
            label={
              saving
                ? "Guardando…"
                : chosen
                  ? `${editId !== null ? "Guardar y notificar" : "Reservar"} Aula ${chosen}`
                  : "Elige un salón"
            }
            icon={Send}
            disabled={!chosen || !validDate || !normalizedHour || saving}
            onPress={() => void notify()}
          />
        </View>
      )}
    </View>
  );
}