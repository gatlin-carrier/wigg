import { z } from 'zod';
import type { Enums } from '@/integrations/supabase/types';

// Form validation schema for creating WIGG points
export const wiggPointFormSchema = z.object({
  mediaTitle: z.string().min(1, "Media title is required"),
  mediaType: z.enum(["Game", "Movie", "TV Show", "Book", "Podcast"]),
  posValue: z
    .string()
    .min(1, "Position is required")
    .refine((value) => !Number.isNaN(Number(value)), {
      message: "Position must be a number"
    }),
  posKind: z.enum(["sec", "min", "hour", "page"]),
  reasonShort: z.string().optional(),
  tags: z.string().optional(),
  spoilerLevel: z.enum(["0", "1", "2"]).default("0")
});

export type WiggPointFormInput = z.input<typeof wiggPointFormSchema>;
export type WiggPointFormValues = z.output<typeof wiggPointFormSchema>;

type FormMediaType = WiggPointFormValues["mediaType"];
type FormPositionUnit = WiggPointFormValues["posKind"];

const STORED_MEDIA_TYPE: Record<FormMediaType, Enums<"media_type">> = {
  Game: "game",
  Movie: "movie",
  "TV Show": "tv",
  Book: "book",
  Podcast: "podcast"
};

// The database keeps a position as seconds, pages or a percentage.
const STORED_POSITION: Record<FormPositionUnit, { kind: Enums<"pos_type">; unitSize: number }> = {
  sec: { kind: "sec", unitSize: 1 },
  min: { kind: "sec", unitSize: 60 },
  hour: { kind: "sec", unitSize: 60 * 60 },
  page: { kind: "page", unitSize: 1 }
};

export const toStoredMediaType = (type: FormMediaType) => STORED_MEDIA_TYPE[type];

export const toStoredPosition = (value: number, unit: FormPositionUnit) => {
  const { kind, unitSize } = STORED_POSITION[unit];
  return { kind, value: value * unitSize };
};
