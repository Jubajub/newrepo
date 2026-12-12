import type { Request, Response } from "express";
import { availabilitySchema, availableBookingsQuerySchema, nearbyQuerySchema } from "@cleannow/shared";
import { getAuth } from "../middleware/auth";
import { parseWith } from "../middleware/validate";
import { syncCleanerAvailability } from "../realtime/socket";
import * as cleanersService from "../services/cleaners.service";

export async function nearby(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.findNearby(parseWith(nearbyQuerySchema, req.query)));
}

export async function availability(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const profile = await cleanersService.setAvailability(auth.id, parseWith(availabilitySchema, req.body));
  syncCleanerAvailability(auth.id, profile.isAvailable);
  res.json(profile);
}

export async function availableBookings(req: Request, res: Response): Promise<void> {
  const coords = parseWith(availableBookingsQuerySchema, req.query);
  res.json(await cleanersService.listAvailableBookings(getAuth(req).id, coords));
}

export async function stats(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.getStats(getAuth(req).id));
}
