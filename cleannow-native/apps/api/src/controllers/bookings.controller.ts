import type { Request, Response } from "express";
import { bookingsQuerySchema, createBookingSchema, sendMessageSchema, updateStatusSchema } from "@cleannow/shared";
import { getAuth } from "../middleware/auth";
import { idParam, parseWith } from "../middleware/validate";
import * as bookingsService from "../services/bookings.service";
import * as messagesService from "../services/messages.service";

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json(await bookingsService.createBooking(getAuth(req).id, parseWith(createBookingSchema, req.body)));
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.listBookings(getAuth(req), parseWith(bookingsQuerySchema, req.query)));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.getBooking(getAuth(req), idParam(req)));
}

export async function accept(req: Request, res: Response): Promise<void> {
  res.json(await bookingsService.acceptBooking(getAuth(req).id, idParam(req)));
}

export async function decline(req: Request, res: Response): Promise<void> {
  await bookingsService.declineRequest(getAuth(req).id, idParam(req));
  res.status(204).end();
}

export async function release(req: Request, res: Response): Promise<void> {
  await bookingsService.releaseBooking(getAuth(req), idParam(req));
  res.status(204).end();
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const { status } = parseWith(updateStatusSchema, req.body);
  res.json(await bookingsService.updateStatus(getAuth(req), idParam(req), status));
}

export async function listMessages(req: Request, res: Response): Promise<void> {
  res.json(await messagesService.listMessages(getAuth(req).id, idParam(req)));
}

export async function sendMessage(req: Request, res: Response): Promise<void> {
  res.status(201).json(await messagesService.sendMessage(getAuth(req).id, idParam(req), parseWith(sendMessageSchema, req.body)));
}

export async function readMessages(req: Request, res: Response): Promise<void> {
  await messagesService.markRead(getAuth(req).id, idParam(req));
  res.status(204).end();
}
