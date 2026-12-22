import {
	ActionIcon,
	Badge,
	Box,
	Button,
	Card,
	Divider,
	Flex,
	Loader,
	Menu,
	ScrollArea,
	Stack,
	Text,
	Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import dayjs from "dayjs";
import {
	CalendarDays,
	Clock,
	EllipsisVertical,
	FileDown,
	Pencil,
	Plus,
	Trash,
	TrendingDown,
	TrendingUp,
	Trophy,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CardWordDay } from "@/components/CardWorkDay/CardWorkDay";
import { ModalDeleteSchedule } from "@/components/Modals/ModalDeleteSchedule";
import { ModalSchedule } from "@/components/Modals/ModalSchedule";
import { ModalScheduleReport } from "@/components/Modals/ModalScheduleReport";
import { ModalWorkDay } from "@/components/Modals/ModalWorkDay";
import { WeekDayPicker } from "@/components/WeekDayPicker/WeekDayPicker";
import {
	formatDuration,
	parseTimeToMinutes,
	type WorkInterval,
} from "@/components/WorkTimeline/WorkTimeline";
import { useDeleteScheduleMutation, useScheduleDetails, useSchedules } from "@/hooks/useSchedules";
import {
	useCreateTimeEntryMutation,
	useDeleteTimeEntryMutation,
	useUpdateTimeEntryMutation,
} from "@/hooks/useTimeEntries";
import { useDeleteWorkDayMutation, useUpdateWorkDayGoalMutation } from "@/hooks/useWorkDays";
import { PATHS } from "@/routes/paths";

export function ScheduleDetails() {
	const { scheduleId } = useParams<{ scheduleId: string }>();
	const navigate = useNavigate();

	const { data: schedules = [], isLoading: isLoadingSchedules } = useSchedules();
	const activeScheduleId = scheduleId ?? schedules[0]?.id;

	const {
		data: schedule,
		isLoading: isLoadingDetails,
		isError,
		error,
	} = useScheduleDetails(activeScheduleId);

	const [selectedDate, setSelectedDate] = useState<string | null>(null);
	const [dayModalOpened, { open: openDayModal, close: closeDayModal }] = useDisclosure(false);
	const [scheduleModalOpened, { open: openScheduleModal, close: closeScheduleModal }] =
		useDisclosure(false);
	const [
		editScheduleModalOpened,
		{ open: openEditScheduleModal, close: closeEditScheduleModal },
	] = useDisclosure(false);
	const [
		deleteScheduleModalOpened,
		{ open: openDeleteScheduleModal, close: closeDeleteScheduleModal },
	] = useDisclosure(false);
	const [reportModalOpened, { open: openReportModal, close: closeReportModal }] =
		useDisclosure(false);

	const resolvedScheduleId = activeScheduleId ?? "";
	const deleteScheduleMutation = useDeleteScheduleMutation();
	const updateGoalMutation = useUpdateWorkDayGoalMutation(resolvedScheduleId);
	const deleteDayMutation = useDeleteWorkDayMutation(resolvedScheduleId);
	const createTimeEntryMutation = useCreateTimeEntryMutation(resolvedScheduleId);
	const updateTimeEntryMutation = useUpdateTimeEntryMutation(resolvedScheduleId);
	const deleteTimeEntryMutation = useDeleteTimeEntryMutation(resolvedScheduleId);

	const visibleDays = useMemo(() => {
		if (!schedule) {
			return [];
		}
		const sorted = [...schedule.days].sort((a, b) => b.date.localeCompare(a.date));
		if (!selectedDate) {
			return sorted;
		}
		return sorted.filter((day) => day.date === selectedDate);
	}, [schedule, selectedDate]);

	const metrics = useMemo(() => {
		if (!schedule) {
			return {
				totalDays: 0,
				realizedMinutes: 0,
				totalGoalMinutes: 0,
				balanceMinutes: 0,
				balancePercent: 0,
			};
		}

		let realizedMinutes = 0;
		let totalGoalMinutes = 0;

		for (const day of schedule.days) {
			totalGoalMinutes += day.customGoalMinutes ?? schedule.defaultGoalMinutes;
			for (const interval of day.intervals) {
				const startMin = parseTimeToMinutes(interval.start);
				const endMin = parseTimeToMinutes(interval.end);
				if (startMin !== null && endMin !== null && endMin > startMin) {
					realizedMinutes += endMin - startMin;
				}
			}
		}

		const balanceMinutes = realizedMinutes - totalGoalMinutes;
		const balancePercent =
			totalGoalMinutes > 0 ? Math.round((balanceMinutes / totalGoalMinutes) * 100) : 0;

		return {
			totalDays: schedule.days.length,
			realizedMinutes,
			totalGoalMinutes,
			balanceMinutes,
			balancePercent,
		};
	}, [schedule]);

	const handleCreateInterval = (workDayId: string, start: string, end: string) => {
		createTimeEntryMutation.mutate({ workDayId, start, end });
	};

	const handleUpdateInterval = (interval: WorkInterval) => {
		updateTimeEntryMutation.mutate({
			id: interval.id,
			start: interval.start,
			end: interval.end,
		});
	};

	const handleDeleteInterval = (interval: WorkInterval) => {
		deleteTimeEntryMutation.mutate(interval.id);
	};

	const handleGoalChange = (dayId: string, customGoalMinutes: number | null) => {
		updateGoalMutation.mutate({ id: dayId, customGoalMinutes });
	};

	const handleDeleteDay = (dayId: string) => {
		deleteDayMutation.mutate(dayId);
	};

	const handleConfirmDeleteSchedule = async () => {
		if (!schedule) {
			return;
		}
		try {
			await deleteScheduleMutation.mutateAsync(schedule.id);
			closeDeleteScheduleModal();
			navigate(PATHS.ROOT);
		} catch {
			// Erro exibido pela notificação da mutation
		}
	};

	if (isLoadingSchedules || (Boolean(activeScheduleId) && isLoadingDetails)) {
		return (
			<Flex flex={1} h="100%" align="center" justify="center">
				<Loader size="sm" />
			</Flex>
		);
	}

	if (!activeScheduleId) {
		return (
			<Flex flex={1} h="100%" align="center" justify="center" p="md">
				<ModalSchedule
					opened={scheduleModalOpened}
					onClose={closeScheduleModal}
					onCreated={(created) => navigate(`/schedules/${created.id}`)}
				/>
				<Card withBorder p="xl" maw={360} w="100%">
					<Stack align="center" gap="sm">
						<Title order={4}>Nenhum cronograma ainda</Title>
						<Text size="sm" c="dimmed" ta="center">
							Crie seu primeiro cronograma para começar a registrar seus dias e
							horários de trabalho.
						</Text>
						<Button
							size="sm"
							leftSection={<Plus size={14} />}
							onClick={openScheduleModal}
						>
							Novo Cronograma
						</Button>
					</Stack>
				</Card>
			</Flex>
		);
	}

	if (isError || !schedule) {
		return (
			<Flex flex={1} h="100%" align="center" justify="center" p="md">
				<Card withBorder p="lg" maw={380} w="100%">
					<Stack align="center" gap="xs">
						<Text size="sm" fw={600} c="red">
							Não foi possível carregar o cronograma
						</Text>
						<Text size="xs" c="dimmed" ta="center">
							{error ? String(error) : "Cronograma não encontrado."}
						</Text>
					</Stack>
				</Card>
			</Flex>
		);
	}

	return (
		<Flex direction="column" flex={1} miw={0} h="100%" style={{ overflow: "hidden" }}>
			<ModalWorkDay
				opened={dayModalOpened}
				onClose={closeDayModal}
				scheduleId={schedule.id}
				initialDate={selectedDate}
				onCreated={(createdDate) => setSelectedDate(createdDate)}
			/>
			<ModalSchedule
				opened={editScheduleModalOpened}
				onClose={closeEditScheduleModal}
				schedule={schedule}
			/>
			<ModalDeleteSchedule
				opened={deleteScheduleModalOpened}
				onClose={closeDeleteScheduleModal}
				scheduleTitle={schedule.title}
				loading={deleteScheduleMutation.isPending}
				onConfirm={handleConfirmDeleteSchedule}
			/>
			<ModalScheduleReport
				opened={reportModalOpened}
				onClose={closeReportModal}
				schedule={schedule}
			/>
			<Flex direction="column" w="100%" px="md" pt="md" pb="sm">
				<Flex direction="row" justify="space-between" style={{ flexShrink: 0 }}>
					<Flex direction="row" align="center" justify="center" gap="xs">
						<Title order={3}>{schedule.title}</Title>
						{schedule.defaultGoalMinutes !== 0 ? (
							<Badge size="lg" leftSection={<Trophy size="20px" />}>
								Meta diária- {formatDuration(schedule.defaultGoalMinutes)}
							</Badge>
						) : null}
					</Flex>
					<Flex align="center" gap="xs">
						<Button size="sm" leftSection={<Plus size={14} />} onClick={openDayModal}>
							Novo Dia
						</Button>
						<Menu position="bottom-end" shadow="md" width={160} withinPortal>
							<Menu.Target>
								<ActionIcon
									size="input-sm"
									variant="default"
									aria-label="Ações do cronograma"
								>
									<EllipsisVertical size={16} />
								</ActionIcon>
							</Menu.Target>
							<Menu.Dropdown>
								<Menu.Item
									leftSection={<FileDown size={14} />}
									onClick={openReportModal}
								>
									Criar relatório
								</Menu.Item>
								<Menu.Divider />
								<Menu.Item
									leftSection={<Pencil size={14} />}
									onClick={openEditScheduleModal}
								>
									Editar
								</Menu.Item>
								<Menu.Item
									color="red"
									leftSection={<Trash size={14} />}
									onClick={openDeleteScheduleModal}
								>
									Deletar
								</Menu.Item>
							</Menu.Dropdown>
						</Menu>
					</Flex>
				</Flex>
				<Card withBorder px="sm" py="xs" mt="sm" style={{ flexShrink: 0 }}>
					<Flex align="center" gap="sm" wrap="wrap">
						<Flex direction="column" flex={1} miw={110}>
							<Flex align="center" gap={4}>
								<CalendarDays size={12} opacity={0.65} />
								<Text size="xs" c="dimmed">
									Dias registrados
								</Text>
							</Flex>
							<Text size="sm" fw={700} style={{ fontVariantNumeric: "tabular-nums" }}>
								{metrics.totalDays} {metrics.totalDays === 1 ? "dia" : "dias"}
							</Text>
						</Flex>

						<Divider orientation="vertical" />

						<Flex direction="column" flex={1} miw={120}>
							<Flex align="center" gap={4}>
								<Clock size={12} opacity={0.65} />
								<Text size="xs" c="dimmed">
									Tempo realizado
								</Text>
							</Flex>
							<Text size="sm" fw={700} style={{ fontVariantNumeric: "tabular-nums" }}>
								{formatDuration(metrics.realizedMinutes)}
							</Text>
						</Flex>

						{metrics.totalGoalMinutes > 0 ? (
							<>
								<Divider orientation="vertical" />

								<Flex direction="column" flex={1} miw={120}>
									<Flex align="center" gap={4}>
										<Trophy size={12} opacity={0.65} />
										<Text size="xs" c="dimmed">
											Meta acumulada
										</Text>
									</Flex>
									<Text
										size="sm"
										fw={700}
										style={{ fontVariantNumeric: "tabular-nums" }}
									>
										{formatDuration(metrics.totalGoalMinutes)}
									</Text>
								</Flex>

								<Divider orientation="vertical" />

								<Flex direction="column" flex={1} miw={140}>
									<Flex align="center" gap={4}>
										{metrics.balanceMinutes >= 0 ? (
											<TrendingUp size={12} opacity={0.65} />
										) : (
											<TrendingDown size={12} opacity={0.65} />
										)}
										<Text size="xs" c="dimmed">
											Saldo da meta
										</Text>
									</Flex>
									<Flex align="baseline" gap={6}>
										<Text
											size="sm"
											fw={700}
											c={metrics.balanceMinutes >= 0 ? "brand" : "red"}
											style={{ fontVariantNumeric: "tabular-nums" }}
										>
											{metrics.balanceMinutes > 0
												? `+${formatDuration(metrics.balanceMinutes)}`
												: metrics.balanceMinutes < 0
													? `-${formatDuration(Math.abs(metrics.balanceMinutes))}`
													: "0min"}
										</Text>
										<Text
											size="xs"
											c={metrics.balanceMinutes >= 0 ? "brand" : "red"}
											style={{ fontVariantNumeric: "tabular-nums" }}
										>
											(
											{metrics.balancePercent > 0
												? `+${metrics.balancePercent}%`
												: `${metrics.balancePercent}%`}
											)
										</Text>
									</Flex>
								</Flex>
							</>
						) : null}
					</Flex>
				</Card>
				<Box style={{ flexShrink: 0 }} mt="xs">
					<WeekDayPicker
						value={selectedDate}
						onChange={setSelectedDate}
						minDate="2026-01-01"
						maxDate="2026-12-31"
						disabledDates={["2026-12-25"]}
					/>
				</Box>
			</Flex>
			<ScrollArea flex={1} mih={0} px="xs" pb="xs" pt={0} type="hover" offsetScrollbars="y">
				<Stack gap="sm">
					{visibleDays.length > 0 ? (
						visibleDays.map((workDay) => (
							<CardWordDay
								key={workDay.id}
								workDay={workDay}
								defaultGoalMinutes={schedule.defaultGoalMinutes}
								onCreateInterval={handleCreateInterval}
								onUpdateInterval={handleUpdateInterval}
								onDeleteInterval={handleDeleteInterval}
								onGoalChange={handleGoalChange}
								onDeleteDay={handleDeleteDay}
							/>
						))
					) : (
						<Card withBorder p="lg">
							<Stack align="center" gap="xs">
								<Text size="sm" c="dimmed">
									{selectedDate
										? `Nenhum dia registrado para ${dayjs(selectedDate).format("DD/MM/YYYY")}.`
										: "Nenhum dia registrado neste cronograma."}
								</Text>
								<Button
									size="xs"
									variant="light"
									leftSection={<Plus size={14} />}
									onClick={openDayModal}
								>
									Novo Dia
								</Button>
							</Stack>
						</Card>
					)}
				</Stack>
			</ScrollArea>
		</Flex>
	);
}
