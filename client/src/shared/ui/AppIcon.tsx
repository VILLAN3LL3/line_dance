import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clapperboard,
  Clipboard,
  Dumbbell,
  Eye,
  ExternalLink,
  FilterX,
  Flag,
  Footprints,
  GraduationCap,
  GripVertical,
  Heart,
  History,
  Info,
  ListMusic,
  Menu,
  Music,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Square,
  Star,
  Tag,
  Timer,
  Trash2,
  TriangleAlert,
  User,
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
  copy: Clipboard,
  dashboard: BarChart3,
  delete: Trash2,
  demo: Clapperboard,
  down: ChevronDown,
  edit: Pencil,
  ending: Flag,
  external: ExternalLink,
  filterClear: FilterX,
  forgotten: CircleHelp,
  groups: Users,
  grip: GripVertical,
  history: History,
  info: Info,
  intro: Play,
  learned: CheckCircle,
  log: BookOpen,
  menu: Menu,
  music: Music,
  noStatus: Square,
  personal: User,
  play: Play,
  plus: Plus,
  practice: Dumbbell,
  repeat: Repeat,
  restart: RotateCcw,
  right: ChevronRight,
  search: Search,
  sequence: ListMusic,
  sort: ArrowUpDown,
  sortAsc: ArrowUp,
  sortDesc: ArrowDown,
  star: Star,
  step: Footprints,
  styling: Pencil,
  sure: Check,
  tag: Tag,
  timer: Timer,
  trainers: GraduationCap,
  tutorial: GraduationCap,
  unsure: Repeat,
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
