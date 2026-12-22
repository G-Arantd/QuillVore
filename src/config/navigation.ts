import type { LucideIcon } from "lucide-react";
import { Home } from "lucide-react";
import { PATHS } from "@/routes/paths";

export interface NavItem {
	label: string;
	path: string;
	icon?: LucideIcon;
}

export const navItems: NavItem[] = [
	{
		label: "Início",
		path: PATHS.ROOT,
		icon: Home,
	},
];
