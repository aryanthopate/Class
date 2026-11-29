"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/states";
import { Modal } from "@/components/shared/dialog";
import { useToast } from "@/components/shared/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { clientEnv } from "@/lib/env";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface TimetableRow {
  id: string;
  day: number;
  startTime: string;
  endTime: string;
  classroom: string;
  subject: string;
  teacher: string;
  room: string;
}

export default function AdminTimetablePage() {
  const { toast } = useToast();
  const [entries, setEntries] = useState<TimetableRow[]>([]);
  const [classrooms, setClassrooms] = useState<Array<{ id: string; name: string }>>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [teachers, setTeachers] = useState<Array<{ id: string; full_name: string }>>([]);
  const [rooms, setRooms] = useState<Array<{ id: string; name: string }>>([]);

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [day, setDay] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [classroomId, setClassroomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [roomId, setRoomId] = useState("");

  const load = async () => {
    if (!clientEnv.NEXT_PUBLIC_SUPABASE_URL) return;
    const supabase = createClient();
    const [{ data: tt }, { data: cls }, { data: subs }, { data: tchs }, { data: rms }] =
      await Promise.all([
        supabase
          .from("timetable_entries")
          .select("id, day_of_week, start_time, end_time, classrooms(name), subjects(code, name), profiles(full_name), rooms(name)")
          .order("day_of_week")
          .order("start_time"),
        supabase.from("classrooms").select("id, name").order("name"),
        supabase.from("subjects").select("id, name, code").order("code"),
        supabase.from("profiles").select("id, full_name").eq("role", "teacher").order("full_name"),
        supabase.from("rooms").select("id, name").order("name"),
      ]);

    setClassrooms(cls ?? []);
    setSubjects(subs ?? []);
    setTeachers(tchs ?? []);
    setRooms(rms ?? []);
    if (!classroomId && cls?.[0]) setClassroomId(cls[0].id);
    if (!subjectId && subs?.[0]) setSubjectId(subs[0].id);
    if (!teacherId && tchs?.[0]) setTeacherId(tchs[0].id);
    if (!roomId && rms?.[0]) setRoomId(rms[0].id);

    setEntries(
      (tt ?? []).map((e) => {
        const c = Array.isArray(e.classrooms) ? e.classrooms[0] : e.classrooms;
        const s = Array.isArray(e.subjects) ? e.subjects[0] : e.subjects;
        const p = Array.isArray(e.profiles) ? e.profiles[0] : e.profiles;
        const r = Array.isArray(e.rooms) ? e.rooms[0] : e.rooms;
        return {
          id: e.id,
          day: e.day_of_week,
          startTime: e.start_time.slice(0, 5),
          endTime: e.end_time.slice(0, 5),
          classroom: c?.name ?? "—",
          subject: s ? `${s.code} · ${s.name}` : "—",
          teacher: p?.full_name ?? "—",
          room: r?.name ?? "—",
        };
      })
    );
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async () => {
    if (saving || !classroomId || !subjectId || !teacherId) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;
      const { data: prof } = await supabase.from("profiles").select("institution_id").eq("id", userData.user.id).single();
      if (!prof) return;

      const { error } = await supabase.from("timetable_entries").insert({
        institution_id: prof.institution_id,
        classroom_id: classroomId,
        subject_id: subjectId,
        teacher_id: teacherId,
        room_id: roomId || null,
        day_of_week: Number(day),
        start_time: startTime,
        end_time: endTime,
      });
      if (error) {
        toast({ title: "Failed", description: error.message, tone: "error" });
        return;
      }
      setOpen(false);
      toast({ title: "Timetable slot added", tone: "success" });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Weekly Timetable"
        description="Manage weekly lecture schedules across classrooms, teachers, and physical rooms."
        breadcrumbs={[{ label: "Admin", href: "/admin/dashboard" }, { label: "Timetable" }]}
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            Add Slot
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
        <AlertTriangle className="size-4 text-[#16A36A]" />
        <span>{entries.length} active timetable slot(s) configured.</span>
      </div>

      {entries.length === 0 ? (
        <EmptyState title="No timetable entries yet" />
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 text-xs">
              <div>
                <p className="font-semibold text-foreground">{e.subject}</p>
                <p className="text-muted-foreground">
                  {DAYS[e.day]} · {e.startTime} – {e.endTime} · {e.classroom} · {e.room}
                </p>
              </div>
              <StatusBadge tone="primary" label={e.teacher} />
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add Timetable Slot"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={saving || !classroomId || !subjectId || !teacherId} onClick={() => void handleCreate()}>
              {saving ? "Adding..." : "Add Slot"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block font-medium">Day</label>
              <select value={day} onChange={(e) => setDay(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2">
                {DAYS.map((d, idx) => <option key={d} value={idx}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Start</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2" />
            </div>
            <div>
              <label className="mb-1 block font-medium">End</label>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2" />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Classroom</label>
            <select value={classroomId} onChange={(e) => setClassroomId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Subject</label>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Teacher</label>
            <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Room</label>
            <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-3">
              <option value="">Optional</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
