import React, { useContext, useMemo, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { AlertTriangle, Bell, BellRing, CalendarPlus, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, MapPin, Pencil, Plus, Trash2, X } from "lucide-react-native";
import { useTheme } from "./theme";
import { Btn, Card, Field, LinkText, Pill, Row, Select, SelectOrType, Txt, toast } from "./ui";
import { ScrollCtx } from "./parts";
import {
  ALLOWED,
  HOURS,
  KIND,
  MONTHS,
  ROOM_GROUPS,
  TODAY,
  canEdit,
  daysFrom,
  fmtDate,
  formatRoom,
  getOccupiedRooms,
  googleUrl,
  iso,
  parse,
  shown,
  visible,
  when,
  type CalEvent,
  type CalKind,
  type Role,
  type Tut,
} from "./data";
import { createCalendarEventInDb, deleteCalendarEventInDb, updateCalendarEventInDb } from "./calendarDb";

const WEEK = ["L", "M", "M", "J", "V", "S", "D"];
const WEEKDAYS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const buildWeekdayOptions = (extraIsoDate?: string) => {
  const baseDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
  const opts: { label: string; value: string }[] = [];

  for (let offset = 0; offset < 14 && opts.length < 5; offset++) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    const dow = dt.getDay();
    if (dow >= 1 && dow <= 5) {
      const value = iso(dt);
      opts.push({
        label: `${WEEKDAYS[dow]} (${fmtDate(value)})`,
        value,
      });
    }
  }

  if (extraIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(extraIsoDate) && !opts.some((o) => o.value === extraIsoDate)) {
    const parsed = parse(extraIsoDate);
    opts.unshift({
      label: `${WEEKDAYS[parsed.getDay()]} (${fmtDate(extraIsoDate)})`,
      value: extraIsoDate,
    });
  }

  return opts;
};

export function CalendarView({
  role,
  name,
  events,
  setEvents,
  courses,
  tuts = [],
  currentUserId,
  onSync,
}: {
  role: Role;
  name: string;
  events: CalEvent[];
  setEvents: React.Dispatch<React.SetStateAction<CalEvent[]>>;
  courses: string[];
  tuts?: Tut[];
  currentUserId?: number;
  onSync?: () => Promise<void> | void;
}) {
  const { c, dark } = useTheme();
  const { toTop } = useContext(ScrollCtx);
  const kinds = ALLOWED[role];
  const [month, setMonth] = useState(new Date(TODAY.getFullYear(), TODAY.getMonth(), 1));
  const [sel, setSel] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [kind, setKind] = useState<CalKind>(kinds[0]);
  const [title, setTitle] = useState("");
  const [course, setCourse] = useState("");
  const [date, setDate] = useState(iso(TODAY));
  const [time, setTime] = useState("");
  const [place, setPlace] = useState("");
  const [folded, setFolded] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const weekdayOptions = useMemo(() => buildWeekdayOptions(date), [date]);

  const vis = shown(events.filter((e) => visible(e, role, courses, name)));
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const total = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const courseVal = courses.includes(course) ? course : courses[0] ?? "";

  const occupiedRooms = useMemo(
    () =>
      getOccupiedRooms({
        tuts,
        events,
        date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
        time: time.trim() || undefined,
        ignoreEventId: editId ?? undefined,
      }),
    [tuts, events, date, time, editId]
  );

  const roomOptions = useMemo(
    () => [
      { label: "Virtual · Google Meet", value: "Virtual · Meet", group: "Modalidad en línea" },
      ...ROOM_GROUPS.flatMap((g) =>
        g.rooms.map((r) => {
          const isOccupied = occupiedRooms.has(r);
          return {
            label: isOccupied ? `${r} · Ocupado` : r,
            value: r,
            group: g.label,
            disabled: isOccupied,
          };
        })
      ),
    ],
    [occupiedRooms]
  );

  const reset = () => {
    setOpen(false);
    setEditId(null);
    setTitle("");
    setTime("");
    setPlace("");
    setKind(kinds[0]);
  };

  const getDefaultTutoriaDate = (candidate?: string | null) => {
    if (candidate) {
      const dow = parse(candidate).getDay();
      if (dow >= 1 && dow <= 5) return candidate;
    }
    return buildWeekdayOptions()[0]?.value ?? iso(TODAY);
  };

  const startNew = () => {
    reset();
    const defaultKind = kinds[0];
    setDate(defaultKind === "tutoria" ? getDefaultTutoriaDate(sel) : (sel ?? iso(TODAY)));
    setOpen(true);
    toTop();
  };

  const startEdit = (e: CalEvent) => {
    setEditId(e.id);
    setKind(e.kind);
    setTitle(e.title);
    setCourse(e.course);
    setDate(e.date);
    setTime(e.time ?? "");
    setPlace(e.place ? formatRoom(e.place) : "");
    setOpen(true);
    toTop();
  };

  const submit = async () => {
    if (!title.trim()) return toast.error("Ponle un título");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return toast.error("Escribe la fecha como AAAA-MM-DD");
    if (kind === "tutoria" && !time.trim()) return toast.error("Indica el horario de la tutoría");
    if (kind !== "personal" && !courseVal) return toast.error("Inscríbete en una tutoría para usar esta opción");

    const normalizedPlace = place.trim() ? formatRoom(place.trim()) : undefined;
    if (kind === "tutoria" && normalizedPlace && occupiedRooms.has(normalizedPlace)) {
      return toast.error(
        `El salón ${normalizedPlace} está ocupado el ${fmtDate(date)} (${time.trim()}). Elige otro salón libre.`
      );
    }

    const data = {
      kind,
      title: title.trim(),
      course: kind === "personal" ? "Personal" : courseVal,
      date,
      time: time.trim() || undefined,
      place: normalizedPlace,
    };

    const snapshot = events;

    if (editId !== null) {
      const prevEvent = events.find((e) => e.id === editId);
      const nextConfirmed: boolean =
        role === "tutor" && prevEvent?.kind === "evaluacion"
          ? true
          : (prevEvent?.confirmed ?? true);

      setEvents(
        events.map((e) =>
          e.id === editId ? { ...e, ...data, confirmed: nextConfirmed } : e
        )
      );

      setSaving(true);
      try {
        const { error } = await updateCalendarEventInDb(editId, {
          ...data,
          time: data.time ?? null,
          place: data.place ?? null,
          confirmed: nextConfirmed,
        });

        if (error) {
          setEvents(snapshot);
          toast.error(
            (error as any)?.message?.includes("Salón ocupado")
              ? (error as any).message
              : "No se pudo actualizar el evento en Supabase"
          );
          return;
        }

        if (onSync) await onSync();
        toast.success("Calendario actualizado", { description: "Los cambios se reflejan para los demás." });
      } finally {
        setSaving(false);
      }
    } else {
      const dup =
        kind === "evaluacion" &&
        events.some((e) => e.kind === "evaluacion" && e.confirmed && e.course === data.course && e.date === date);
      if (dup) {
        return toast("Esa evaluación ya está en el calendario", { description: `${data.course} · ${fmtDate(date)}` });
      }

      const confirmed = !(role === "student" && kind === "evaluacion");
      const rest =
        kind === "evaluacion" && confirmed
          ? events.filter((e) => !(e.kind === "evaluacion" && !e.confirmed && e.course === data.course && e.date === date))
          : events;

      const newEvt: CalEvent = {
        id: Date.now(),
        ...data,
        by: role,
        byName: name,
        confirmed,
        remind: Boolean(kind === "tutoria"),
      };

      setEvents([...rest, newEvt]);
      setSaving(true);
      try {
        const { error } = await createCalendarEventInDb({
          ...newEvt,
          userId: currentUserId,
        });

        if (error) {
          setEvents(snapshot);
          toast.error(
            (error as any)?.message?.includes("Salón ocupado")
              ? (error as any).message
              : "No se pudo guardar el evento en Supabase"
          );
          return;
        }

        if (onSync) await onSync();
        toast.success(
          kind === "personal"
            ? "Anotado en tu calendario"
            : kind === "evaluacion" && !confirmed
            ? "Evaluación reportada"
            : "Agregado al calendario",
          {
            description:
              kind === "personal"
                ? "Solo tú lo ves."
                : kind === "evaluacion" && !confirmed
                ? "Tus compañeros, el tutor y el preparador ya la ven; el profesor podrá confirmarla."
                : "Se guardó en el calendario de la materia.",
          }
        );
      } finally {
        setSaving(false);
      }
    }

    const parsedDate = parse(date);
    setSel(date);
    setMonth(new Date(parsedDate.getFullYear(), parsedDate.getMonth(), 1));
    reset();
  };

  const remove = async (e: CalEvent) => {
    const snapshot = events;
    setEvents((prev) => prev.filter((x) => x.id !== e.id));
    const { error } = await deleteCalendarEventInDb(e.id);
    if (error) {
      setEvents(snapshot);
      toast.error("No se pudo eliminar en Supabase");
      return;
    }
    if (onSync) await onSync();
    toast("Eliminado del calendario", { description: e.title });
  };

  const confirm = async (e: CalEvent) => {
    const snapshot = events;
    setEvents((prev) => prev.map((x) => (x.id === e.id ? { ...x, confirmed: true } : x)));
    const { error } = await updateCalendarEventInDb(e.id, { confirmed: true });
    if (error) {
      setEvents(snapshot);
      toast.error("No se pudo confirmar en Supabase");
      return;
    }
    if (onSync) await onSync();
    toast.success("Fecha de evaluación confirmada");
  };

  const toggleRemind = async (e: CalEvent) => {
    const nextRemind = !e.remind;
    const snapshot = events;
    setEvents((prev) => prev.map((x) => (x.id === e.id ? { ...x, remind: nextRemind } : x)));
    const { error } = await updateCalendarEventInDb(e.id, { remind: nextRemind });
    if (error) {
      setEvents(snapshot);
      toast.error("No se pudo actualizar el recordatorio");
      return;
    }
    toast(nextRemind ? "Recordatorio activo" : "Recordatorio desactivado", {
      description: nextRemind ? "Te avisaremos antes de la tutoría" : undefined,
    });
  };

  const focus = sel ?? iso(TODAY);
  const dayList = vis.filter((e) => e.date === focus).sort((a, b) => a.course.localeCompare(b.course));
  const inMonth = vis.filter((e) => parse(e.date).getMonth() === month.getMonth() && parse(e.date).getFullYear() === month.getFullYear());
  const upcomingList = inMonth.filter((e) => e.date > focus).sort((a, b) => a.date.localeCompare(b.date));
  const pastList = inMonth.filter((e) => e.date < focus).sort((a, b) => b.date.localeCompare(a.date));

  const card = (e: CalEvent, bare = false) => {
    const prior =
      e.kind === "evaluacion"
        ? vis
            .filter((x) => x.kind === "tutoria" && x.course === e.course && daysFrom(x.date) >= 0 && x.date < e.date)
            .sort((a, b) => a.date.localeCompare(b.date))[0]
        : null;
    const K = KIND[e.kind];
    const displayPlace = e.place ? formatRoom(e.place) : "";
    const Inner = (
      <View>
        <Row gap={8} style={{ flexWrap: "wrap" }}>
          <Pill label={fmtDate(e.date)} bg={K.bg} fg={K.fg} />
          {e.kind !== "personal" && <Pill label={e.course} bg={c.secondary} fg={c.secondaryFg} />}
          {daysFrom(e.date) >= 0 && daysFrom(e.date) <= 7 && <Txt size={11.5} muted>{when(e.date)}</Txt>}
          {!e.confirmed && <Pill label="Reportada por un estudiante · sin confirmar" bg={c.muted} fg={c.mutedFg} />}
        </Row>
        <Txt size={15} weight="600" style={{ marginTop: 8 }}>{e.title}</Txt>
        {e.time && <Row gap={6} style={{ marginTop: 4 }}><Clock size={14} color={c.mutedFg} /><Txt size={12.5} muted>{e.time}</Txt></Row>}
        {displayPlace ? <Row gap={6} style={{ marginTop: 2 }}><MapPin size={14} color={c.mutedFg} /><Txt size={12.5} muted>{displayPlace}</Txt></Row> : null}
        {e.kind === "evaluacion" && (
          <Row gap={6} style={{ marginTop: 6 }}>
            {prior ? <Check size={14} color={c.okFg} /> : <AlertTriangle size={14} color="#8a5a00" />}
            <Txt size={12} color={prior ? c.okFg : "#8a5a00"}>{prior ? `Tutoría previa: ${fmtDate(prior.date)}` : "Aún sin tutoría antes de esta evaluación"}</Txt>
          </Row>
        )}
        <Row gap={8} style={{ marginTop: 12, flexWrap: "wrap" }}>
          <Btn label="Añadir a Google Calendar" icon={CalendarPlus} variant="secondary" height={36} size={13} onPress={() => Linking.openURL(googleUrl(e))} />
          {role === "student" && e.kind === "tutoria" && (
            <Btn
              label={e.remind ? "Recordatorio activo" : "Recordarme"}
              icon={e.remind ? BellRing : Bell}
              variant={e.remind ? "accent" : "muted"}
              height={36}
              size={13}
              onPress={() => void toggleRemind(e)}
            />
          )}
          {role === "tutor" && !e.confirmed && <Btn label="Confirmar fecha" icon={Check} height={36} size={13} onPress={() => void confirm(e)} />}
          {canEdit(e, role, name) && (
            <>
              <Btn label="Editar" icon={Pencil} variant="accent" height={36} size={13} onPress={() => startEdit(e)} />
              <Pressable onPress={() => void remove(e)} accessibilityLabel="Eliminar" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.muted, alignItems: "center", justifyContent: "center" }}><Trash2 size={14} color={c.mutedFg} /></Pressable>
            </>
          )}
        </Row>
      </View>
    );
    return bare ? Inner : <Card key={e.id} pad={14} radius={16}>{Inner}</Card>;
  };

  const calBg = c.sky;
  const calText = c.skyText;
  return (
    <View style={{ gap: 20 }}>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Txt size={24} weight="700">Calendario</Txt>
          <Txt size={13} muted>{role === "student" ? "Evaluaciones, tutorías y tus anotaciones." : role === "tutor" ? "Fija las fechas de evaluación." : "Fija las fechas de tutoría y prepárate para cada evaluación."}</Txt>
        </View>
        <Btn label={open ? "Cerrar" : "Anotar"} icon={open ? X : Plus} variant="accent" height={40} size={14} onPress={() => (open ? reset() : startNew())} />
      </Row>

      {open && (
        <Card style={{ gap: 12 }}>
          <Txt size={15} weight="600">{editId !== null ? "Editar anotación" : "Nueva anotación"}</Txt>
          {editId === null && kinds.length > 1 && (
            <Row gap={8} style={{ flexWrap: "wrap" }}>
              {kinds.map((k) => (
                <Pressable
                  key={k}
                  onPress={() => {
                    setKind(k);
                    if (k === "tutoria") {
                      setDate(getDefaultTutoriaDate(date));
                    }
                  }}
                  style={{ borderRadius: 99, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: kind === k ? c.primary : c.border, backgroundColor: kind === k ? c.primary : c.card }}
                >
                  <Txt size={13} color={kind === k ? c.primaryFg : c.mutedFg}>{KIND[k].label}</Txt>
                </Pressable>
              ))}
            </Row>
          )}
          <Field value={title} onChangeText={setTitle} placeholder={kind === "evaluacion" ? "Ej. Segundo parcial" : kind === "tutoria" ? "Ej. Repaso previo al parcial" : "Título"} />
          {kind !== "personal" && courses.length > 0 && <Select title="Materia" value={courseVal} onChange={setCourse} options={courses.map((x) => ({ label: x, value: x }))} />}
          {kind === "tutoria" ? (
            <Select
              title="Día (Lunes a Viernes)"
              placeholder="Elige un día"
              value={date}
              onChange={(v) => {
                setDate(v);
                setPlace("");
              }}
              options={weekdayOptions}
            />
          ) : (
            <Field value={date} onChangeText={setDate} placeholder="Fecha AAAA-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} />
          )}
          {kind === "tutoria" ? (
            <SelectOrType
              title="Horario de la tutoría"
              value={time}
              onChange={setTime}
              options={HOURS.map((h) => ({ label: h, value: h }))}
              placeholder="Ej. 4:15 – 5:45 p. m."
            />
          ) : (
            <Field value={time} onChangeText={setTime} placeholder="Hora (opcional)" />
          )}
          {kind === "tutoria" && (
            <SelectOrType
              title="Salón o lugar"
              value={place}
              onChange={(val) => {
                const formatted = formatRoom(val);
                if (occupiedRooms.has(formatted)) {
                  toast.error(`${formatted} está ocupado en esa fecha y hora.`);
                  return;
                }
                setPlace(formatted);
              }}
              options={roomOptions}
              empty="Sin salón asignado"
              placeholder="Ej. Aula AR-12 o Virtual · Meet"
            />
          )}
          <Btn label={saving ? "Guardando…" : editId !== null ? "Guardar cambios" : kind === "personal" ? "Guardar en mi calendario" : "Guardar"} disabled={saving} onPress={() => void submit()} />
        </Card>
      )}

      <View style={{ backgroundColor: calBg, borderWidth: 1, borderColor: c.skyBorder, borderRadius: 24, padding: 16 }}>
        <Row style={{ justifyContent: "space-between", marginBottom: 12 }}>
          <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} accessibilityLabel="Mes anterior" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: dark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.8)", alignItems: "center", justifyContent: "center" }}><ChevronLeft size={16} color={calText} /></Pressable>
          <Txt size={16} weight="600" color={calText} style={{ textTransform: "capitalize" }}>{MONTHS[month.getMonth()]} {month.getFullYear()}</Txt>
          <Pressable onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} accessibilityLabel="Mes siguiente" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: dark ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.8)", alignItems: "center", justifyContent: "center" }}><ChevronRight size={16} color={calText} /></Pressable>
        </Row>
        <Row style={{ marginBottom: 4 }}>{WEEK.map((d, i) => <View key={i} style={{ width: `${100 / 7}%`, alignItems: "center" }}><Txt size={12} weight="700" color={calText}>{d}</Txt></View>)}</Row>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {cells.map((d, i) => {
            if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 44 }} />;
            const key = iso(new Date(month.getFullYear(), month.getMonth(), d));
            const kindsOn = [...new Set(vis.filter((e) => e.date === key).map((e) => e.kind))].slice(0, 3);
            const on = key === sel;
            const today = key === iso(TODAY);
            return (
              <Pressable key={i} onPress={() => setSel(sel === key ? null : key)} accessibilityLabel={fmtDate(key)} style={{ width: `${100 / 7}%`, height: 44, alignItems: "center", justifyContent: "center", padding: 2 }}>
                <View style={{ width: "100%", height: "100%", borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.primary : today ? (dark ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.9)") : "transparent", borderWidth: today && !on ? 1 : 0, borderColor: c.primary }}>
                  <Txt size={13.5} weight={today ? "600" : "400"} color={on ? c.primaryFg : calText}>{d}</Txt>
                  <Row gap={2} style={{ height: 6 }}>{kindsOn.map((k) => <View key={k} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? "#fff" : KIND[k].dot }} />)}</Row>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Row gap={16} style={{ flexWrap: "wrap", marginTop: 12 }}>
          {(Object.keys(KIND) as CalKind[]).filter((k) => k !== "personal" || role === "student").map((k) => (
            <Row key={k} gap={6}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: KIND[k].dot }} /><Txt size={13} weight="500" color={calText}>{KIND[k].label}</Txt></Row>
          ))}
        </Row>
      </View>

      <View style={{ gap: 14 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Txt size={17} weight="600" style={{ textTransform: "capitalize" }}>{focus === iso(TODAY) ? "Hoy" : fmtDate(focus)}</Txt>
          {sel && sel !== iso(TODAY) && <LinkText label="Ir a hoy" onPress={() => setSel(null)} />}
        </Row>
        {dayList.length === 0 ? (
          <Card pad={20} radius={16}><Txt size={14} muted align="center">No hay nada asignado para ese día.</Txt></Card>
        ) : (
          <View style={{ gap: 10 }}>{dayList.map((e) => card(e))}</View>
        )}

        {[{ label: "Próximas", list: upcomingList }, { label: "Anteriores", list: pastList }].filter((g) => g.list.length > 0).map((g) => (
          <View key={g.label} style={{ gap: 8 }}>
            <Txt size={13} weight="600" muted>{g.label} · {MONTHS[month.getMonth()]}</Txt>
            {g.list.map((e) => {
              const on = folded === e.id;
              return (
                <Card key={e.id} pad={0} radius={16} style={{ overflow: "hidden" }}>
                  <Pressable onPress={() => setFolded(on ? null : e.id)} accessibilityState={{ expanded: on }} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: KIND[e.kind].dot }} />
                    <View style={{ flex: 1 }}>
                      <Txt size={14} weight="600" numberOfLines={1}>{e.title}</Txt>
                      <Txt size={12} muted numberOfLines={1}>{fmtDate(e.date)}{e.kind !== "personal" ? ` · ${e.course}` : ""}</Txt>
                    </View>
                    {on ? <ChevronDown size={20} color={c.mutedFg} /> : <ChevronRight size={20} color={c.mutedFg} />}
                  </Pressable>
                  {on && <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>{card(e, true)}</View>}
                </Card>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}