"use client";

import {
  BookOpen,
  Brain,
  Code2,
  Cpu,
  Database,
  Dna,
  FileText,
  FlaskConical,
  FolderTree,
  GraduationCap,
  HeartPulse,
  Lightbulb,
  Microscope,
  Network,
  Pill,
  Scale,
  Terminal,
  Users,
  type LucideIcon,
} from "lucide-react";

export const CLUSTER_ICONS: { id: string; label: string; Icon: LucideIcon }[] = [
  { id: "Brain", label: "Psychology / Cognition", Icon: Brain },
  { id: "Microscope", label: "Studies / Lab", Icon: Microscope },
  { id: "FlaskConical", label: "Experiments / Chemistry", Icon: FlaskConical },
  { id: "Dna", label: "Biology / Genetics", Icon: Dna },
  { id: "Pill", label: "Substances / Medicine", Icon: Pill },
  { id: "HeartPulse", label: "Health / Clinical", Icon: HeartPulse },
  { id: "Users", label: "Behavior / Society", Icon: Users },
  { id: "Network", label: "Clusters / Graph", Icon: Network },
  { id: "BookOpen", label: "Literature / Theory", Icon: BookOpen },
  { id: "FileText", label: "Papers / Docs", Icon: FileText },
  { id: "Scale", label: "Ethics / Law", Icon: Scale },
  { id: "Code2", label: "Software / Coding", Icon: Code2 },
  { id: "Terminal", label: "CLI / DevOps", Icon: Terminal },
  { id: "Cpu", label: "AI / Systems", Icon: Cpu },
  { id: "Database", label: "Data / Statistics", Icon: Database },
  { id: "GraduationCap", label: "Course / Curriculum", Icon: GraduationCap },
  { id: "Lightbulb", label: "Ideas / Concepts", Icon: Lightbulb },
  { id: "FolderTree", label: "General Folder", Icon: FolderTree },
];

const ICON_MAP = new Map<string, LucideIcon>(
  CLUSTER_ICONS.map((entry) => [entry.id, entry.Icon])
);

export function ClusterSymbol({
  name,
  className = "h-4 w-4",
}: {
  name?: string;
  className?: string;
}) {
  const Icon = (name && ICON_MAP.get(name)) || FolderTree;
  return <Icon className={className} />;
}
