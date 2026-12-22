import {
	Button,
	ColorInput,
	Flex,
	Group,
	Modal,
	NumberInput,
	SegmentedControl,
	Select,
	Text,
	TextInput,
} from "@mantine/core";
import type { LucideIcon } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { useEffect, useState } from "react";
import { useCreateScheduleMutation, useUpdateScheduleMutation } from "@/hooks/useSchedules";
import type { Schedule } from "@/types/domain";

type Metric = "hour" | "minute";

const MAX_GOAL_IN_HOUR = 24;
const MAX_GOAL_IN_MINUTES = 24 * 60;

type ModalScheduleProps = {
	opened: boolean;
	onClose: () => void;
	schedule?: Schedule | null;
	onCreated?: (schedule: Schedule) => void;
};

const iconNames = Object.keys(LucideIcons).filter((key) => {
	const item = (LucideIcons as Record<string, unknown>)[key];
	return (
		key[0] === key[0].toUpperCase() &&
		key !== "LucideProvider" &&
		!key.endsWith("Icon") &&
		(typeof item === "function" ||
			(typeof item === "object" && item !== null && "$$typeof" in item))
	);
});

export function ModalSchedule({ opened, onClose, schedule, onCreated }: ModalScheduleProps) {
	const [title, setTitle] = useState<string>("");
	const [goalDay, setGoalDay] = useState<number | string>("");
	const [metric, setMetric] = useState<Metric>("minute");
	const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
	const [color, setColor] = useState<string>("");

	const createScheduleMutation = useCreateScheduleMutation();
	const updateScheduleMutation = useUpdateScheduleMutation();

	const isEditing = Boolean(schedule);
	const isSaving = createScheduleMutation.isPending || updateScheduleMutation.isPending;

	useEffect(() => {
		if (!opened) {
			return;
		}
		setMetric("minute");
		if (schedule) {
			setTitle(schedule.title);
			setGoalDay(schedule.defaultGoalMinutes);
			setSelectedIcon(schedule.icon);
			setColor(schedule.color ?? "");
			return;
		}
		setTitle("");
		setGoalDay("");
		setSelectedIcon(null);
		setColor("");
	}, [opened, schedule]);

	const CurrentIcon = selectedIcon
		? (LucideIcons as unknown as Record<string, LucideIcon>)[selectedIcon]
		: null;

	const handleClose = () => {
		onClose();
	};

	const handleMetricChange = (nextValue: string) => {
		const nextMetric = nextValue as Metric;
		if (nextMetric === metric) {
			return;
		}

		setMetric(nextMetric);
		setGoalDay((prev) => {
			if (prev === "") {
				return prev;
			}
			const numericValue = typeof prev === "number" ? prev : Number(prev);
			if (Number.isNaN(numericValue)) {
				return prev;
			}

			if (nextMetric === "hour") {
				return Number.parseFloat((numericValue / 60).toFixed(2));
			}
			return Math.round(numericValue * 60);
		});
	};

	const numericGoal =
		typeof goalDay === "number" ? goalDay : goalDay === "" ? Number.NaN : Number(goalDay);
	const goalInMinutes =
		goalDay === ""
			? 0
			: Number.isFinite(numericGoal)
				? Math.round(metric === "hour" ? numericGoal * 60 : numericGoal)
				: Number.NaN;
	const isFormValid =
		title.trim().length > 0 &&
		Number.isFinite(goalInMinutes) &&
		goalInMinutes >= 0 &&
		goalInMinutes <= MAX_GOAL_IN_MINUTES;

	const handleSave = async () => {
		if (!isFormValid) {
			return;
		}
		const payload = {
			title: title.trim(),
			defaultGoalMinutes: goalInMinutes,
			icon: selectedIcon,
			color: color.trim() || null,
		};
		try {
			if (schedule) {
				await updateScheduleMutation.mutateAsync({
					id: schedule.id,
					...payload,
				});
			} else {
				const created = await createScheduleMutation.mutateAsync(payload);
				onCreated?.(created);
			}
			handleClose();
		} catch {
			// Erro exibido pela notificação da mutation
		}
	};

	return (
		<Modal
			size="sm"
			opened={opened}
			onClose={handleClose}
			title={isEditing ? "Editar cronograma" : "Novo cronograma"}
			centered
		>
			<Flex direction="column" gap="xs">
				<TextInput
					label="Título:"
					placeholder="Ex: Tempo de estudo, Projeto de inverno..."
					value={title}
					onChange={(e) => setTitle(e.currentTarget.value)}
					required
				/>
				<NumberInput
					label="Meta Diária:"
					placeholder={metric === "hour" ? "Ex: 2 h" : "Ex: 120 min"}
					min={0}
					max={metric === "hour" ? MAX_GOAL_IN_HOUR : MAX_GOAL_IN_MINUTES}
					allowDecimal={metric === "hour"}
					decimalScale={2}
					suffix={metric === "hour" ? " h" : " min"}
					value={goalDay}
					onChange={setGoalDay}
				/>
				<Flex direction="row" align="center" justify="space-between" gap="xs">
					<Text size="xs" c="dimmed">
						Formato da meta:
					</Text>
					<SegmentedControl
						size="xs"
						value={metric}
						onChange={handleMetricChange}
						data={[
							{ label: "Minutos", value: "minute" },
							{ label: "Horas", value: "hour" },
						]}
					/>
				</Flex>
			</Flex>
			<Flex direction="row" gap="sm" mt="sm">
				<Select
					label="Escolha um ícone"
					placeholder="Digite para buscar..."
					searchable
					clearable
					limit={50}
					comboboxProps={{ width: 320, position: "bottom-start" }}
					value={selectedIcon}
					onChange={setSelectedIcon}
					data={iconNames}
					nothingFoundMessage="Nenhum ícone encontrado"
					leftSection={CurrentIcon ? <CurrentIcon size={18} /> : undefined}
					renderOption={({ option }) => {
						const IconComponent = (
							LucideIcons as unknown as Record<string, LucideIcon>
						)[option.value];
						return (
							<Group gap="xs" wrap="nowrap" w="100%">
								{IconComponent && (
									<IconComponent size={18} style={{ flexShrink: 0 }} />
								)}
								<Text size="sm" truncate="end" flex={1} style={{ minWidth: 0 }}>
									{option.label}
								</Text>
							</Group>
						);
					}}
				/>
				<ColorInput
					label="Cor"
					placeholder="Escolha uma cor"
					value={color}
					onChange={(v) => setColor(v)}
				/>
			</Flex>
			<Flex mt="md">
				<Button
					size="sm"
					w="100%"
					variant="filled"
					disabled={!isFormValid}
					loading={isSaving}
					onClick={handleSave}
				>
					Salvar
				</Button>
			</Flex>
		</Modal>
	);
}
