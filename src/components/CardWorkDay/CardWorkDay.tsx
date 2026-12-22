import "dayjs/locale/pt-br";

import {
	ActionIcon,
	Badge,
	Box,
	Button,
	Card,
	Divider,
	Flex,
	Menu,
	Progress,
	RingProgress,
	Text,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { ClockCheck, EllipsisVertical, Pencil, PencilOff, Plus, Trash, Trophy } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ModalDeleteWorkDay } from "@/components/Modals/ModalDeleteWorkDay";
import { ModalTimeEntry } from "@/components/Modals/ModalTimeEntry";
import { ModalWorkDayGoal } from "@/components/Modals/ModalWorkDayGoal";
import {
	formatDuration,
	parseTimeToMinutes,
	type WorkInterval,
	WorkTimeline,
	type WorkTimelineMode,
} from "@/components/WorkTimeline/WorkTimeline";

dayjs.extend(customParseFormat);

export type WorkDayData = {
	id: string;
	date: string;
	customGoalMinutes?: number | null;
	intervals: WorkInterval[];
};

export type CardWordDayProps = {
	workDay: WorkDayData;
	defaultGoalMinutes: number;
	onCreateInterval: (workDayId: string, start: string, end: string) => void;
	onUpdateInterval: (interval: WorkInterval) => void;
	onDeleteInterval: (interval: WorkInterval) => void;
	onGoalChange: (dayId: string, customGoalMinutes: number | null) => void;
	onDeleteDay?: (dayId: string) => void;
};

function capitalize(text: string): string {
	if (!text) {
		return text;
	}
	return text.charAt(0).toUpperCase() + text.slice(1);
}

export function CardWordDay({
	workDay,
	defaultGoalMinutes,
	onCreateInterval,
	onUpdateInterval,
	onDeleteInterval,
	onGoalChange,
	onDeleteDay,
}: CardWordDayProps) {
	const cardRef = useRef<HTMLDivElement>(null);
	const [timelineMode, setTimelineMode] = useState<WorkTimelineMode>("view");
	const [createModalOpened, { open: openCreateModal, close: closeCreateModal }] =
		useDisclosure(false);
	const [goalModalOpened, { open: openGoalModal, close: closeGoalModal }] = useDisclosure(false);
	const [deleteModalOpened, { open: openDeleteModal, close: closeDeleteModal }] =
		useDisclosure(false);

	const isEditing = timelineMode === "edit";
	const effectiveGoalMinutes = workDay.customGoalMinutes ?? defaultGoalMinutes;
	const hasCustomGoal = workDay.customGoalMinutes != null;

	useEffect(() => {
		if (!isEditing) {
			return;
		}

		const handlePointerDownOutside = (event: PointerEvent) => {
			if (createModalOpened || goalModalOpened || deleteModalOpened) {
				return;
			}
			const target = event.target;
			if (!(target instanceof Element)) {
				return;
			}
			if (cardRef.current?.contains(target)) {
				return;
			}
			// Ignora cliques em portais do Mantine (modais, menu, popover, hovercard)
			if (target.closest("[data-portal]")) {
				return;
			}
			setTimelineMode("view");
		};

		document.addEventListener("pointerdown", handlePointerDownOutside);
		return () => {
			document.removeEventListener("pointerdown", handlePointerDownOutside);
		};
	}, [isEditing, createModalOpened, goalModalOpened, deleteModalOpened]);

	const dateInfo = useMemo(() => {
		const parsed = dayjs(workDay.date, "YYYY-MM-DD", true).locale("pt-br");
		if (!parsed.isValid()) {
			return {
				day: "--",
				month: "---",
				fullTitle: workDay.date,
			};
		}
		return {
			day: parsed.date(),
			month: parsed.format("MMM").replace(/\.$/, ""),
			fullTitle: capitalize(parsed.format("dddd, DD/MM/YYYY")),
		};
	}, [workDay.date]);

	const totalMinutes = useMemo(() => {
		return workDay.intervals.reduce((acc, item) => {
			const startMin = parseTimeToMinutes(item.start);
			const endMin = parseTimeToMinutes(item.end);
			if (startMin === null || endMin === null || endMin <= startMin) {
				return acc;
			}
			return acc + (endMin - startMin);
		}, 0);
	}, [workDay.intervals]);

	const efficiencyPercent =
		effectiveGoalMinutes > 0 ? Math.round((totalMinutes / effectiveGoalMinutes) * 100) : 0;
	const progressValue = Math.min(efficiencyPercent, 100);

	const handleToggleEditMode = () => {
		setTimelineMode((current) => {
			const next = current === "view" ? "edit" : "view";
			if (next === "edit") {
				closeCreateModal();
			}
			return next;
		});
	};

	const handleAddInterval = (start: string, end: string) => {
		onCreateInterval(workDay.id, start, end);
	};

	return (
		<Card ref={cardRef} withBorder bg={isEditing ? "#5045852a" : ""}>
			<Card.Section inheritPadding p="xs" withBorder>
				<Flex direction="row" align="center">
					<Flex
						direction="column"
						w="50px"
						h="50px"
						align="center"
						justify="center"
						bg="brand"
						bdrs="md"
						p="sm"
						mr="xs"
					>
						<Text size="lg" fw={700} lh={1.25}>
							{dateInfo.day}
						</Text>
						<Text size="xs" c="dimmed">
							{dateInfo.month}
						</Text>
					</Flex>
					<Flex flex="1" direction="column" justify="center">
						<Flex direction="row" align="center" gap="xs">
							<Text size="lg" fw={700}>
								{dateInfo.fullTitle}
							</Text>
							{effectiveGoalMinutes !== 0 ? (
								<Badge
									size="lg"
									variant="filled"
									rightSection={
										<Trophy size="14px" style={{ display: "block" }} />
									}
									styles={{
										label: {
											display: "inline-flex",
											alignItems: "center",
											lineHeight: 1,
										},
										section: {
											display: "inline-flex",
											alignItems: "center",
										},
									}}
								>
									{formatDuration(totalMinutes)} /{" "}
									{formatDuration(effectiveGoalMinutes)}
								</Badge>
							) : (
								<Badge
									size="lg"
									variant="filled"
									rightSection={
										<ClockCheck size="14px" style={{ display: "block" }} />
									}
									styles={{
										label: {
											display: "inline-flex",
											alignItems: "center",
											lineHeight: 1,
										},
										section: {
											display: "inline-flex",
											alignItems: "center",
										},
									}}
								>
									{formatDuration(totalMinutes)}
								</Badge>
							)}
							{isEditing ? (
								<Button
									variant="default"
									size="compact-xs"
									leftSection={<Pencil size="14px" />}
									onClick={openGoalModal}
								>
									Customizar Meta
								</Button>
							) : null}
						</Flex>
						<Text size="xs" c="dimmed">
							{workDay.intervals.length}{" "}
							{workDay.intervals.length === 1 ? "Registro" : "Registros"}
						</Text>
					</Flex>
					{!isEditing ? (
						effectiveGoalMinutes !== 0 ? (
							<Flex direction="column" w="30%" h="100%" mr="md">
								<Flex direction="row" justify="space-between">
									<Text size="xs" c="dimmed">
										Progresso
									</Text>
									<Text size="xs" c="brand" fw="700">
										Eficiência {efficiencyPercent}%
									</Text>
								</Flex>
								<Progress value={progressValue} />
							</Flex>
						) : null
					) : null}
					<Flex direction="row" h="100%" mih={0} align="center" justify="center" gap="xs">
						{isEditing ? (
							<ActionIcon
								size="lg"
								variant="default"
								type="button"
								title="Sair do Modo Edição"
								onClick={handleToggleEditMode}
							>
								<PencilOff size="16px" />
							</ActionIcon>
						) : (
							<Menu position="bottom-end" shadow="md" width={190} withinPortal>
								<Menu.Target>
									<ActionIcon
										size="lg"
										variant="default"
										aria-label="Ações do dia"
									>
										<EllipsisVertical size={16} />
									</ActionIcon>
								</Menu.Target>
								<Menu.Dropdown>
									<Menu.Item
										leftSection={<Pencil size={14} />}
										onClick={handleToggleEditMode}
									>
										Modo editar
									</Menu.Item>
									<Menu.Item
										leftSection={<Trophy size={14} />}
										onClick={openGoalModal}
									>
										Meta customizada
									</Menu.Item>
									<Menu.Divider />
									<Menu.Item
										color="red"
										leftSection={<Trash size={14} />}
										disabled={!onDeleteDay}
										onClick={openDeleteModal}
									>
										Deletar
									</Menu.Item>
								</Menu.Dropdown>
							</Menu>
						)}
					</Flex>
				</Flex>
			</Card.Section>
			<Card.Section inheritPadding p="xs">
				<WorkTimeline
					intervals={workDay.intervals}
					mode={timelineMode}
					onCreateInterval={(start, end) => onCreateInterval(workDay.id, start, end)}
					onUpdateInterval={onUpdateInterval}
					onDeleteInterval={onDeleteInterval}
					renderIntervalHoverCard={({ interval, durationMinutes, durationText }) => {
						const hasGoal = effectiveGoalMinutes > 0;
						const goalContribution = hasGoal
							? (durationMinutes / effectiveGoalMinutes) * 100
							: 0;
						const roundedContribution = Math.round(goalContribution);

						return (
							<Flex align="center" gap="md">
								<Flex direction="column" gap={6} miw={116}>
									<Text size="sm" fw={700}>
										Intervalo
									</Text>
									<Box>
										<Text size="xs" c="dimmed">
											Período
										</Text>
										<Text
											size="sm"
											fw={600}
											style={{ fontVariantNumeric: "tabular-nums" }}
										>
											{interval.start} – {interval.end}
										</Text>
									</Box>
									<Box>
										<Text size="xs" c="dimmed">
											Tempo trabalhado
										</Text>
										<Text size="sm" fw={600}>
											{durationText}
										</Text>
									</Box>
									{isEditing ? (
										<Text size="xs" c="brand">
											Clique para editar
										</Text>
									) : null}
								</Flex>

								{hasGoal ? (
									<>
										<Divider orientation="vertical" />
										<Flex
											direction="column"
											align="center"
											justify="center"
											gap={2}
										>
											<RingProgress
												roundCaps
												thickness={6}
												size={84}
												sections={[
													{
														value: Math.min(goalContribution, 100),
														color: "brand",
													},
												]}
												label={
													<Text ta="center" fz="sm" fw={700}>
														{roundedContribution}%
													</Text>
												}
											/>
											<Text ta="center" fz="xs" c="dimmed">
												Da meta diária
											</Text>
										</Flex>
									</>
								) : null}
							</Flex>
						);
					}}
				/>
				<Flex justify="space-between" mt="xs">
					<Button
						type="button"
						variant="default"
						size="compact-xs"
						leftSection={<Plus size={14} />}
						onClick={openCreateModal}
					>
						Adicionar registro
					</Button>
				</Flex>
			</Card.Section>

			<ModalTimeEntry
				opened={createModalOpened}
				onClose={closeCreateModal}
				existingIntervals={workDay.intervals}
				onConfirm={handleAddInterval}
			/>

			<ModalWorkDayGoal
				opened={goalModalOpened}
				onClose={closeGoalModal}
				currentGoalMinutes={effectiveGoalMinutes}
				defaultGoalMinutes={defaultGoalMinutes}
				hasCustomGoal={hasCustomGoal}
				onSave={(customGoalMinutes) => onGoalChange(workDay.id, customGoalMinutes)}
			/>

			<ModalDeleteWorkDay
				opened={deleteModalOpened}
				onClose={closeDeleteModal}
				dateLabel={dateInfo.fullTitle}
				onConfirm={() => onDeleteDay?.(workDay.id)}
			/>
		</Card>
	);
}
