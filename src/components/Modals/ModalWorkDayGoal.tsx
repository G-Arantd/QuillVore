import { Button, Flex, Modal, NumberInput, SegmentedControl, Text } from "@mantine/core";
import { useEffect, useState } from "react";

type Metric = "hour" | "minute";

const MAX_GOAL_IN_HOUR = 24;
const MAX_GOAL_IN_MINUTES = 24 * 60;

export type ModalWorkDayGoalProps = {
	opened: boolean;
	onClose: () => void;
	currentGoalMinutes: number;
	defaultGoalMinutes: number;
	hasCustomGoal: boolean;
	onSave: (customGoalMinutes: number | null) => void;
};

export function ModalWorkDayGoal({
	opened,
	onClose,
	currentGoalMinutes,
	defaultGoalMinutes,
	onSave,
}: ModalWorkDayGoalProps) {
	const [goal, setGoal] = useState<number | string>(currentGoalMinutes);
	const [metric, setMetric] = useState<Metric>("minute");

	useEffect(() => {
		if (!opened) {
			return;
		}
		setMetric("minute");
		setGoal(currentGoalMinutes);
	}, [opened, currentGoalMinutes]);

	const handleMetricChange = (nextValue: string) => {
		const nextMetric = nextValue as Metric;
		if (nextMetric === metric) {
			return;
		}

		setMetric(nextMetric);
		setGoal((prev) => {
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

	const numericGoal = typeof goal === "number" ? goal : goal === "" ? Number.NaN : Number(goal);
	const totalMinutes = Number.isFinite(numericGoal)
		? Math.round(metric === "hour" ? numericGoal * 60 : numericGoal)
		: 0;
	const isValid = totalMinutes >= 0 && totalMinutes <= MAX_GOAL_IN_MINUTES;

	const handleSave = () => {
		if (!isValid) {
			return;
		}
		onSave(totalMinutes === defaultGoalMinutes ? null : totalMinutes);
		onClose();
	};

	return (
		<Modal opened={opened} onClose={onClose} title="Meta do dia" centered size="sm">
			<Flex direction="column" gap="xs">
				<NumberInput
					flex={1}
					label="Meta Customizada"
					placeholder="0"
					min={0}
					max={metric === "hour" ? MAX_GOAL_IN_HOUR : MAX_GOAL_IN_MINUTES}
					allowDecimal={metric === "hour"}
					decimalScale={2}
					suffix={metric === "hour" ? " h" : " min"}
					value={goal}
					onChange={setGoal}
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
			<Flex mt="md">
				<Button type="button" flex={1} disabled={!isValid} onClick={handleSave}>
					Salvar
				</Button>
			</Flex>
		</Modal>
	);
}
