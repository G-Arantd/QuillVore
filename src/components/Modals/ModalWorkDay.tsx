import { Button, Flex, Modal, NumberInput, SegmentedControl, Text } from "@mantine/core";
import { MaskedDateInput } from "@mantine/dates";
import dayjs from "dayjs";
import { Calendar } from "lucide-react";
import { useEffect, useState } from "react";
import { useCreateWorkDayMutation } from "@/hooks/useWorkDays";

type Metric = "hour" | "minute";

const MAX_GOAL_IN_HOUR = 24;
const MAX_GOAL_IN_MINUTES = 24 * 60;

type ModalWorkDayProps = {
	opened: boolean;
	onClose: () => void;
	scheduleId: string;
	initialDate?: string | null;
	onCreated?: (date: string) => void;
};

export function ModalWorkDay({
	opened,
	onClose,
	scheduleId,
	initialDate = null,
	onCreated,
}: ModalWorkDayProps) {
	const [day, setDay] = useState<string | null>(initialDate ?? dayjs().format("YYYY-MM-DD"));
	const [goalDay, setGoalDay] = useState<number | string>("");
	const [metric, setMetric] = useState<Metric>("minute");

	const createWorkDayMutation = useCreateWorkDayMutation(scheduleId);

	useEffect(() => {
		if (!opened) {
			return;
		}
		setDay(initialDate ?? dayjs().format("YYYY-MM-DD"));
		setGoalDay("");
		setMetric("minute");
	}, [opened, initialDate]);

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
			? null
			: Number.isFinite(numericGoal)
				? Math.round(metric === "hour" ? numericGoal * 60 : numericGoal)
				: null;
	const isGoalValid =
		goalInMinutes === null || (goalInMinutes >= 0 && goalInMinutes <= MAX_GOAL_IN_MINUTES);
	const isFormValid = Boolean(day) && isGoalValid;

	const handleSave = async () => {
		if (!day || !isGoalValid) {
			return;
		}
		try {
			const created = await createWorkDayMutation.mutateAsync({
				date: day,
				customGoalMinutes: goalInMinutes,
			});
			onCreated?.(created.date);
			handleClose();
		} catch {
			// Erro exibido pela notificação da mutation
		}
	};

	return (
		<Modal opened={opened} onClose={handleClose} title="Novo Dia" centered>
			<Flex direction="column" gap="xs">
				<Flex direction="row" gap="xs">
					<MaskedDateInput
						flex={1}
						value={day}
						onChange={setDay}
						label="Data"
						fieldsOrder={["day", "month", "year"]}
						dateSeparator="/"
						dayPlaceholder="dd"
						monthPlaceholder="mm"
						yearPlaceholder="aaaa"
						dayInputLabel="Dia"
						monthInputLabel="Mês"
						yearInputLabel="Ano"
						clearable
						leftSection={<Calendar size={14} />}
					/>
					<NumberInput
						flex={1}
						value={goalDay}
						onChange={setGoalDay}
						label="Meta Customizada"
						placeholder={metric === "hour" ? "Ex: 2 h" : "Ex: 120 min"}
						min={0}
						max={metric === "hour" ? MAX_GOAL_IN_HOUR : MAX_GOAL_IN_MINUTES}
						allowDecimal={metric === "hour"}
						decimalScale={2}
						suffix={metric === "hour" ? " h" : " min"}
					/>
				</Flex>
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
			<Flex mt="md">
				<Button
					w="100%"
					disabled={!isFormValid}
					loading={createWorkDayMutation.isPending}
					onClick={handleSave}
				>
					Salvar
				</Button>
			</Flex>
		</Modal>
	);
}
