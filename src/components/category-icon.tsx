import type { Category } from "@/lib/categories";

const PATHS: Record<Category, string> = {
  top: "M8.5 4 3 7l2 4.5 2-1V20h10v-9.5l2 1L21 7l-5.5-3a3.6 3.6 0 0 1-7 0Z",
  bottom: "M7 3.5h10L18.5 21H14L12 9.5 10 21H5.5L7 3.5ZM6.8 6.5h10.4",
  one_piece: "M8.5 3v3.5c0 1.5 1.5 3 1.5 4.5L5.5 21h13L14 11c0-1.5 1.5-3 1.5-4.5V3M8.5 6c2 2 5 2 7 0M10 11h4",
  outerwear: "M8.5 3 4 5.5 3 20h4.5M15.5 3 20 5.5 21 20h-4.5M8.5 3l-1 18h9l-1-18M8.5 3 12 9l3.5-6M12 9v12",
  accessory: "M3 10.5h18M3 10.5c0 4 1.3 6 4 6s4-2.5 4-5.5M21 10.5c0 4-1.3 6-4 6s-4-2.5-4-5.5M11 11c.6-.7 1.4-.7 2 0",
  shoes: "M3 7.5V17h18v-1.5c0-2-1.5-3-3.5-3.5L13 9.5 11 7.5C9 9.5 5.5 9.5 3 7.5ZM3 14h18M12.5 11.5l1.5-1.5",
};

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[category]} />
    </svg>
  );
}
