import { z } from "zod";

export const uuid = z.uuid("Invalid id");

export const name = z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name is too long");

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email"));

export const password = z.string().min(8, "Password must be at least 8 characters").max(128, "Password is too long");
