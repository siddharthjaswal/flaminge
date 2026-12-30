"use client";

import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type Announcements } from "@dnd-kit/core";
import { rectSwappingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import type { ReactNode } from "react";
import { FlatLay } from "@/components/flat-lay";
import type { Garment } from "@/lib/closet";
import type { Day } from "@/lib/style/diary";
import type { Planned } from "@/lib/style/week";

type Props = { plan: Planned[]; garments: Garment[]; nameOf: (day: Day) => string; onSwap: (one: Day, other: Day) => void; buttons: (planned: Planned) => ReactNode };

/** The planned days in a row. Dragging one outfit on to another day makes the two change places. */
export default function WeekDays({ plan, garments, nameOf, onSwap, buttons }: Props) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // Held for a moment first, so that a finger can still scroll the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(String(active.id))}'s outfit.`,
    onDragOver: ({ over }) => (over ? `Over ${nameOf(String(over.id))}.` : undefined),
    onDragEnd: ({ active, over }) =>
      over && over.id !== active.id ? `${nameOf(String(active.id))} and ${nameOf(String(over.id))} have swapped outfits.` : "Put back.",
    onDragCancel: () => "Put back.",
  };
  return (
    <DndContext
      // The same on the server and here, or React would complain.
      id="week"
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: "Press space to pick this outfit up, the arrow keys to choose a day, and space to put it there. Escape puts it back." },
      }}
      onDragEnd={({ active, over }) => over && over.id !== active.id && onSwap(String(active.id), String(over.id))}
    >
      <SortableContext items={plan.map((p) => p.day)} strategy={rectSwappingStrategy}>
        <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-7">
          {plan.map((p) => (
            <li key={p.day}>
              <p className="mb-1.5 font-semibold">{nameOf(p.day)}</p>
              <Outfit day={p.day} label={nameOf(p.day)} garments={p.ids.flatMap((id) => garments.find((g) => g.id === id) ?? [])} />
              <p className="flex flex-wrap gap-x-4">{buttons(p)}</p>
            </li>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Outfit({ day, label, garments }: { day: Day; label: string; garments: Garment[] }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: day,
    transition: { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" },
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`${label}: ${garments.map((g) => g.name).join(", ")}`}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, transition }}
      className={`relative touch-manipulation select-none [-webkit-touch-callout:none] ${isDragging ? "z-2 cursor-grabbing shadow-2xl" : "cursor-grab"}`}
    >
      <FlatLay garments={garments} className="aspect-[4/5] w-full" />
    </div>
  );
}
