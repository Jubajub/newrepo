import { ASSIGNED_STATUSES, isAssignedStatus, slotsConflict, type BookingStatus, type TimeSlot } from "@cleannow/shared";
import { prisma } from "../lib/prisma";

interface Mission extends TimeSlot {
  /** En route, au travail, ou engagé sur une intervention immédiate. */
  busyNow: boolean;
}

interface MissionRow {
  id: string;
  cleanerId: string | null;
  status: BookingStatus;
  scheduledAt: Date | string | null;
  startsAt: Date | string;
  durationHours: number;
}

/**
 * Agenda des prestataires, gardé en mémoire : autoriser une position GPS ou filtrer un radar ne demande aucune
 * requête SQL. Alimenté au démarrage puis à chaque changement de statut ; l'acceptation, elle, revérifie en base.
 */
const agendas = new Map<string, Map<string, Mission>>();
const owners = new Map<string, string>();

export const missions = {
  async start(): Promise<void> {
    agendas.clear();
    owners.clear();
    const rows = await prisma.booking.findMany({
      where: { status: { in: [...ASSIGNED_STATUSES] } },
      select: { id: true, cleanerId: true, status: true, scheduledAt: true, startsAt: true, durationHours: true },
    });
    rows.forEach(missions.track);
  },

  /** Enregistre une mission attribuée, ou l'oublie si elle ne l'est plus. */
  track(row: MissionRow): void {
    missions.forget(row.id);
    if (row.cleanerId === null || !isAssignedStatus(row.status)) return;
    const start = new Date(row.startsAt).getTime();
    const mission: Mission = {
      start,
      end: start + row.durationHours * 3_600_000,
      busyNow: row.status !== "ACCEPTED" || row.scheduledAt === null,
    };
    owners.set(row.id, row.cleanerId);
    const agenda = agendas.get(row.cleanerId);
    if (agenda) agenda.set(row.id, mission);
    else agendas.set(row.cleanerId, new Map([[row.id, mission]]));
  },

  forget(bookingId: string): void {
    const owner = owners.get(bookingId);
    if (owner === undefined) return;
    owners.delete(bookingId);
    const agenda = agendas.get(owner);
    agenda?.delete(bookingId);
    if (agenda?.size === 0) agendas.delete(owner);
  },

  isAssignedTo: (bookingId: string, cleanerId: string): boolean => owners.get(bookingId) === cleanerId,

  isBusyNow(cleanerId: string): boolean {
    for (const m of agendas.get(cleanerId)?.values() ?? []) if (m.busyNow) return true;
    return false;
  },

  isFree(cleanerId: string, slot: TimeSlot): boolean {
    for (const m of agendas.get(cleanerId)?.values() ?? []) if (slotsConflict(m, slot)) return false;
    return true;
  },
};
