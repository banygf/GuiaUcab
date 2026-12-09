import React, { useMemo, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Send,
  Trash2,
  X,
  Zap,
} from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Field, IconCircle, Row, Select, SelectOrType, Txt, toast } from "./ui";
import { HOURS, MONTHS, ROOM_GROUPS, SEM, TODAY, fmtDate, iso, parse, type CalEvent, type Tut } from "./data";
import {
  createCalendarEventInDb,
  deleteCalendarEventInDb,
  updateCalendarEventInDb,
} from "./calendarDb";

const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const SHORT_WEEK = ["L", "M", "M", "J", "V", "S", "D"];
const plain = (p?: string) => (p ?? "").replace(/^Aula\s*/i, "").trim();

const isValidIsoDate = (d: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, day] = d.split("-").map(Number);
  const dt = new Date(y, m - 1, day);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === day;
};

const formatFullSpanishDate = (isoStr: string) => {
  if (!isValidIsoDate(isoStr)) return "Elegir fecha";
  const dt = parse(isoStr);
  const dayName = WEEKDAYS[dt.getDay()];
  const dayNum = dt.getDate();
  const monthName = MONTHS[dt.getMonth()].toLowerCase();
  const year = dt.getFullYear();
  return `${dayName}, ${dayNum} de ${monthName} de ${year}`;
};

const getNextWeekdayIso = () => {
  const baseDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
  for (let offset = 0; offset < 14; offset++) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    if (dt.getDay() >= 1 && dt.getDay() <= 5) return iso(dt);
  }
  return iso(TODAY);
};

function CalendarDateModal({
  visible,
  value,
  weekdaysOnly = true,
  onSelect,
  onClose,
}: {
  visible: boolean;
  value: string;
  weekdaysOnly?: boolean;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
}) {
  const { c, dark } = useTheme();
  const initial = isValidIsoDate(value) ? parse(value) : TODAY;
  const [viewMonth, setViewMonth] = useState(
    new Date(initial.getFullYear(), initial.getMonth(), 1)
  );

  React.useEffect(() => {
    if (visible) {
      const target = isValidIsoDate(value) ? parse(value) : TODAY;
      setViewMonth(new Date(target.getFullYear(), target.getMonth(), 1));
    }
  }, [visible, value]);

  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const totalDays = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(offset).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const todayIso = iso(TODAY);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.45)",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: c.card,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: c.border,
            padding: 18,
            gap: 14,
            shadowColor: "#000",
            shadowOpacity: 0.25,
            shadowRadius: 16,
            elevation: 12,
          }}
        >
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <View>
              <Txt size={12} muted style={{ textTransform: "uppercase", letterSpacing: 1 }}>
                Selecciona la fecha
              </Txt>
              <Txt size={15} weight="700" style={{ marginTop: 2 }}>
                {formatFullSpanishDate(value)}
              </Txt>
            </View>
            <Pressable
              onPress={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: c.muted,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={16} color={c.fg} />
            </Pressable>
          </Row>

          <View
            style={{
              backgroundColor: c.sky,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: c.skyBorder,
              padding: 12,
            }}
          >
            <Row style={{ justifyContent: "space-between", marginBottom: 10 }}>
              <Pressable
                onPress={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                }
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: dark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.85)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ChevronLeft size={16} color={c.skyText} />
              </Pressable>
              <Txt size={15.5} weight="700" color={c.skyText} style={{ textTransform: "capitalize" }}>
                {MONTHS[viewMonth.getMonth()]} {viewMonth.getFullYear()}
              </Txt>
              <Pressable
                onPress={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                }
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: dark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.85)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <ChevronRight size={16} color={c.skyText} />
              </Pressable>
            </Row>

            <Row style={{ marginBottom: 6 }}>
              {SHORT_WEEK.map((d, idx) => (
                <View key={idx} style={{ width: `${100 / 7}%`, alignItems: "center" }}>
                  <Txt
                    size={12}
                    weight="700"
                    color={weekdaysOnly && idx >= 5 ? c.mutedFg : c.skyText}
                  >
                    {d}
                  </Txt>
                </View>
              ))}
            </Row>

            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {cells.map((d, idx) => {
                if (!d) return <View key={idx} style={{ width: `${100 / 7}%`, height: 40 }} />;
                const dt = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), d);
                const key = iso(dt);
                const dow = dt.getDay();
                const isWeekend = dow === 0 || dow === 6;
                const disabled = weekdaysOnly && isWeekend;
                const selected = key === value;
                const isToday = key === todayIso;

                return (
                  <Pressable
                    key={idx}
                    disabled={disabled}
                    onPress={() => {
                      onSelect(key);
                      onClose();
                    }}
                    style={{
                      width: `${100 / 7}%`,
                      height: 40,
                      alignItems: "center",
                      justifyContent: "center",
                      padding: 2,
                    }}
                  >
                    <View
                      style={{
                        width: "100%",
                        height: "100%",
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: disabled ? 0.32 : 1,
                        backgroundColor: selected
                          ? c.primary
                          : isToday
                          ? dark
                            ? "rgba(255,255,255,0.2)"
                            : "rgba(255,255,255,0.9)"
                          : "transparent",
                        borderWidth: isToday && !selected ? 1 : 0,
                        borderColor: c.primary,
                      }}
                    >
                      <Txt
                        size={13.5}
                        weight={selected || isToday ? "700" : "400"}
                        color={selected ? c.primaryFg : c.skyText}
                      >
                        {d}
                      </Txt>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {weekdaysOnly && (
            <Txt size={12} muted align="center">
              Solo días hábiles disponibles (Lunes a Viernes)
            </Txt>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Tutoría de última hora: muestra los salones libres para una fecha y hora, y avisa a los inscritos. */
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [date, setDate] = useState(() => getNextWeekdayIso());
  const [hour, setHour] = useState(HOURS[2]);
  const [room, setRoom] = useState("");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const mine = events
    .filter((e) => e.lastMinute && e.course === t.name && e.byName === name)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));

  const validDate = isValidIsoDate(date);
  const weekday = validDate ? WEEKDAYS[parse(date).getDay()] : "";
  const normalizedHour = hour.trim();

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
    setDate(getNextWeekdayIso());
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
      return toast.error("Elige una fecha válida y la hora");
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
          description: `${t.enrolled.length} inscritos · Aula ${chosen} · ${fmtDate(date)} (${normalizedHour})`,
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
                  {formatFullSpanishDate(e.date)} · {e.time} · {e.place}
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
              Fecha
            </Txt>
            <Pressable
              onPress={() => setPickerOpen(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.border,
                borderRadius: 14,
                paddingHorizontal: 14,
                minHeight: 48,
              }}
            >
              <CalendarDays size={18} color={c.primary} />
              <Txt size={14} style={{ flex: 1, textTransform: "capitalize" }}>
                {formatFullSpanishDate(date)}
              </Txt>
              <ChevronDown size={16} color={c.mutedFg} />
            </Pressable>
          </View>

          <CalendarDateModal
            visible={pickerOpen}
            value={date}
            weekdaysOnly
            onSelect={(selectedIso) => {
              setDate(selectedIso);
              setRoom("");
            }}
            onClose={() => setPickerOpen(false)}
          />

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