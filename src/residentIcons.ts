import { Accessibility, Baby, Bandage, Footprints, Luggage, PersonStanding } from 'lucide-react'
import type { ResidentId } from './residents.ts'

export const residentIcons = {
  walker: PersonStanding, chair: Accessibility, stroller: Baby, elder: Footprints, luggage: Luggage, crutch: Bandage,
} satisfies Record<ResidentId, unknown>
