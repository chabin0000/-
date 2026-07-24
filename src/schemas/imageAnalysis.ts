import { z } from "zod";
import { isRealIsoDate, scheduleTypeSchema } from "./schedule";

export const extractedScheduleSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: z.string().trim().max(80),
  subject: z.string().trim().max(40),
  description: z.string().trim().max(1000),
  type: scheduleTypeSchema,
  dueDate: z.string().refine((value) => value === "" || isRealIsoDate(value), "유효한 날짜를 입력해 주세요."),
  dateConfidence: z.enum(["verified", "missing_or_uncertain"]),
  warnings: z.array(z.object({
    code: z.enum(["date-uncertain", "image-quality", "extraction"]),
    message: z.string().trim().min(1).max(200),
  })).max(10),
});

export function isReadyForScheduleAction(value: z.infer<typeof extractedScheduleSchema>): boolean {
  return value.dateConfidence === "verified" && isRealIsoDate(value.dueDate) && value.title.trim().length > 0;
}
