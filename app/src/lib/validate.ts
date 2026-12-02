import type { ZodType } from "zod";
import { HttpError } from "./http-error.js";
//Turns a failed Zod validation into our standard 400 error, so every route validates the same way:
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new HttpError(400, message, "VALIDATION_ERROR");
  }
  return result.data;
}
