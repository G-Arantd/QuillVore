import {
	ActionIcon,
	Avatar,
	Divider,
	Flex,
	Group,
	AppShell as MantineAppShell,
	Stack,
	Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { LucideIcon } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { Calendar, Feather, Minus, Plus, Square, X } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { ModalSchedule } from "@/components/Modals/ModalSchedule";
import { navItems } from "@/config/navigation";
import { useSchedules } from "@/hooks/useSchedules";
import styles from "./AppShell.module.css";

function resolveScheduleIcon(iconName: string | null): LucideIcon {
	if (!iconName) {
		return Calendar;
	}
	const found = (LucideIcons as unknown as Record<string, LucideIcon | undefined>)[iconName];
	return found ?? Calendar;
}

export function AppShell() {
	const location = useLocation();
	const appWindow = getCurrentWindow();
	const navigate = useNavigate();

	const { data: schedules = [] } = useSchedules();
	const [opened, { open, close }] = useDisclosure(false);

	const handleMinimizeApp = async () => {
		await appWindow.minimize();
	};

	const handleMaximizeApp = async () => {
		const isMax = await appWindow.isMaximized();
		if (isMax) {
			await appWindow.unmaximize();
			return;
		}
		await appWindow.maximize();
	};

	const handleCloseApp = async () => {
		await appWindow.close();
	};

	const handleToNavigate = (path: string) => {
		navigate(path);
	};

	return (
		<MantineAppShell
			header={{ height: 40 }}
			navbar={{
				width: 60,
				breakpoint: "sm",
			}}
			padding={0}
			transitionDuration={300}
			transitionTimingFunction="ease"
		>
			<ModalSchedule
				opened={opened}
				onClose={close}
				onCreated={(created) => navigate(`/schedules/${created.id}`)}
			/>
			<MantineAppShell.Header className={styles.appShellHeader} data-tauri-drag-region>
				<Group h="100%" px="xs" justify="space-between" data-tauri-drag-region>
					<Group gap="4px" data-tauri-drag-region>
						<Avatar
							variant="filled"
							color="brand"
							radius={"lg"}
							size={"sm"}
							style={{ cursor: "default" }}
							onMouseDown={(e) => {
								if (e.button === 0) {
									appWindow.startDragging();
								}
							}}
						>
							<Feather size="16px" style={{ pointerEvents: "none" }} />
						</Avatar>
						<Title size="h6" data-tauri-drag-region>
							QuillVore
						</Title>
					</Group>
					<Flex gap="2px">
						<ActionIcon
							variant="subtle"
							color="gray"
							size="sm"
							onClick={handleMinimizeApp}
						>
							<Minus size="16px" />
						</ActionIcon>
						<ActionIcon
							variant="subtle"
							color="gray"
							size="sm"
							onClick={handleMaximizeApp}
						>
							<Square size="14px" />
						</ActionIcon>
						<ActionIcon variant="subtle" color="red" size="sm" onClick={handleCloseApp}>
							<X size="16px" />
						</ActionIcon>
					</Flex>
				</Group>
			</MantineAppShell.Header>

			<MantineAppShell.Navbar p="xs">
				<MantineAppShell.Section grow style={{ overflowY: "auto", overflowX: "hidden" }}>
					<Stack w="100%" align="center" gap="xs">
						{navItems.map((item) => {
							const Icon = item.icon;
							const isActive =
								location.pathname === item.path ||
								(item.path !== "/" && location.pathname.startsWith(item.path));

							return (
								<ActionIcon
									key={item.path}
									variant={isActive ? "filled" : "default"}
									size="lg"
									title={item.label}
									onClick={() => handleToNavigate(item.path)}
								>
									{Icon ? <Icon size={18} strokeWidth={1.5} /> : null}
								</ActionIcon>
							);
						})}

						{schedules.length > 0 ? <Divider w="100%" /> : null}

						{schedules.map((schedule) => {
							const Icon = resolveScheduleIcon(schedule.icon);
							const schedulePath = `/schedules/${schedule.id}`;
							const isActive = location.pathname === schedulePath;

							return (
								<ActionIcon
									key={schedule.id}
									variant={isActive ? "filled" : "outline"}
									color={schedule.color ?? undefined}
									size="lg"
									title={schedule.title}
									onClick={() => handleToNavigate(schedulePath)}
								>
									<Icon size={18} strokeWidth={1.5} />
								</ActionIcon>
							);
						})}

						<ActionIcon
							variant="default"
							size="lg"
							title="Novo cronograma"
							onClick={open}
						>
							<Plus size={20} strokeWidth={1.5} />
						</ActionIcon>
					</Stack>
				</MantineAppShell.Section>
			</MantineAppShell.Navbar>

			<MantineAppShell.Main h="100dvh">
				<Outlet />
			</MantineAppShell.Main>
		</MantineAppShell>
	);
}
