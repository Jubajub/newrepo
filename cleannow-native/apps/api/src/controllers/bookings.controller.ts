import type { Request, Response } from "express";
import { createBookingSchema, updateStatusSchema } from "@cleannow/shared";
import { badRequest } from "../lib/errors";
import { getAuth } from "../middleware/auth";
import { parseWith } from "../middleware/validate";
import { emitBookingAccepted, emitBookingStatusChanged, emitNewBookingRequest } from "../realtime/socket";
import * as bookingsService from "../services/bookings.service";

function bookingId(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) throw badRequest("Identifiant de réservation manquant.");
  return id;
}

export async function create(req: Request, res: Response): Promise<void> {
  const booking = await bookingsService.createBooking(getAuth(req).id, parseWith(createBookingSchema, req.body));
  emitNewBookingRequest(booking);
  res.status(201).json(booking);
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.listBookings(getAuth(req)));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.getBooking(getAuth(req), bookingId(req)));
}

export async function accept(req: Request, res: Response): Promise<void> {
  const booking = await bookingsService.acceptBooking(getAuth(req).id, bookingId(req));
  emitBookingAccepted(booking);
  res.json(booking);
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const { status } = parseWith(updateStatusSchema, req.body);
  const result = await bookingsService.updateStatus(getAuth(req), bookingId(req), status);
  emitBookingStatusChanged(result.booking, result.previousStatus);
  res.json(result.booking);
}
