import type { Request, Response } from "express";
import { availabilitySchema, availableBookingsQuerySchema, nearbyQuerySchema } from "@cleannow/shared";
import { getAuth } from "../middleware/auth";
import { idParam, parseWith } from "../middleware/validate";
import * as cleanersService from "../services/cleaners.service";

export function nearby(req: Request, res: Response): void {
  res.json(cleanersService.findNearby(parseWith(nearbyQuerySchema, req.query)));
}

export async function publicProfile(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.getPublicProfile(getAuth(req).id, idParam(req)));
}

export async function favorites(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.listFavorites(getAuth(req).id));
}

export async function addFavorite(req: Request, res: Response): Promise<void> {
  await cleanersService.addFavorite(getAuth(req).id, idParam(req));
  res.status(204).end();
}

export async function removeFavorite(req: Request, res: Response): Promise<void> {
  await cleanersService.removeFavorite(getAuth(req).id, idParam(req));
  res.status(204).end();
}

export async function availability(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.setAvailability(getAuth(req).id, parseWith(availabilitySchema, req.body)));
}

export async function availableBookings(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.listAvailableBookings(getAuth(req).id, parseWith(availableBookingsQuerySchema, req.query)));
}

export async function stats(req: Request, res: Response): Promise<void> {
  res.json(await cleanersService.getStats(getAuth(req).id));
}
