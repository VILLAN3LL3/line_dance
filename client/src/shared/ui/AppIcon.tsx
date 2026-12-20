import {
  Archive,
  ArrowDownAZ,
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowUpDown,
  ArrowUpNarrowWide,
  BadgeQuestionMark,
  BarChart3,
  Bridge,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleUser,
  Clapperboard,
  Copy,
  Dumbbell,
  ExternalLink,
  Eye,
  FilterX,
  Flag,
  Footprints,
  GraduationCap,
  GripVertical,
  Heart,
  Info,
  Menu,
  Music,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  ScrollText,
  Search,
  Sparkles,
  Square,
  SquareCheck,
  Star,
  Timer,
  Trash2,
  TriangleAlert,
  UserGroup,
  Users,
  X,
} from "lucide-react";

const icons = {
  archive: Archive,
  back: ArrowLeft,
  check: Check,
  choreographers: Users,
  choreographies: Music,
  close: X,
  copy: Copy,
  dashboard: BarChart3,
  delete: Trash2,
  demo: Clapperboard,
  down: ChevronDown,
  edit: Pencil,
  ending: Flag,
  external: ExternalLink,
  filterClear: FilterX,
  forgotten: BadgeQuestionMark,
  groups: UserGroup,
  grip: GripVertical,
  history: ScrollText,
  info: Info,
  intro: Play,
  learned: SquareCheck,
  log: ScrollText,
  menu: Menu,
  music: Music,
  noStatus: Square,
  personal: CircleUser,
  play: Play,
  plus: Plus,
  practice: Dumbbell,
  repeat: Repeat,
  restart: RotateCcw,
  right: ChevronRight,
  search: Search,
  sequence: ArrowDownAZ,
  sort: ArrowUpDown,
  sortAsc: ArrowUpNarrowWide,
  sortDesc: ArrowDownWideNarrow,
  star: Star,
  step: Footprints,
  styling: Sparkles,
  sure: Check,
  tag: Bridge,
  timer: Timer,
  trainers: GraduationCap,
  tutorial: GraduationCap,
  unsure: Repeat,
  up: ChevronUp,
  view: Eye,
  warning: TriangleAlert,
  wishlist: Heart,
} as const;

export type AppIconName = keyof typeof icons;

export function AppIcon({
  name,
  className,
  filled = false,
  size = "1em",
}: {
  readonly name: AppIconName;
  readonly className?: string;
  readonly filled?: boolean;
  readonly size?: number | string;
}) {
  const Icon = icons[name];
  return (
    <Icon
      className={["app-icon", className].filter(Boolean).join(" ")}
      size={size}
      strokeWidth={2}
      fill={filled ? "currentColor" : "none"}
      aria-hidden="true"
      focusable="false"
    />
  );
}
