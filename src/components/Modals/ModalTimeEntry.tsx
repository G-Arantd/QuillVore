import { Button, Flex, Modal, Text } from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { TimeClockInput } from "@/components/TimeClockInput/TimeClockInput";
import {
	DAY_END_MINUTES,
	formatDuration,
	formatMinutesToTime,
	parseTimeToMinutes,
	type WorkInterval,
} from "@/components/WorkTimeline/timeUtils";

export type ModalTimeEntryProps = {
	opened: boolean;
	onClose: () => void;
	existingIntervals: WorkInterval[];
	onConfirm: (start: string, end: string) => void;
};

export function ModalTimeEntry({
	opened,
	onClose,
	existingIntervals,
	onConfirm,
}: ModalTimeEntryProps) {
	const [startTime, setStartTime] = useState("09:00");
	const [endTime, setEndTime] = useState("10:00");

	const parsedIntervals = useMemo(() => {
		return existingIntervals
			.map((interval) => {
				const startMin = parseTimeToMinutes(interval.start);
				const endMin = parseTimeToMinutes(interval.end);
				if (startMin === null || endMin === null || endMin <= startMin) {
					return null;
				}
				return { interval, startMin, endMin };
			})
			.filter((item): item is NonNullable<typeof item> => item !== null)
			.sort((a, b) => a.startMin - b.startMin);
	}, [existingIntervals]);

	useEffect(() => {
		if (!opened) {
			return;
		}
		const lastInterval = parsedIntervals[parsedIntervals.length - 1];
		if (!lastInterval) {
			setStartTime("09:00");
			setEndTime("10:00");
		} else if (lastInterval.endMin < DAY_END_MINUTES) {
			const suggestedStart = lastInterval.endMin;
			const suggestedEnd = Math.min(suggestedStart + 60, DAY_END_MINUTES);
			setStartTime(formatMinutesToTime(suggestedStart));
			setEndTime(formatMinutesToTime(suggestedEnd));
		} else {
			setStartTime("");
			setEndTime("");
		}
	}, [opened, parsedIntervals]);

	const validation = useMemo(() => {
		const startMin = parseTimeToMinutes(startTime);
		const endMin = parseTimeToMinutes(endTime);

		if (startMin === null || endMin === null) {
			return {
				isValid: false,
				durationText: null as string | null,
				errorMessage: "Informe os horários de início e término (HH:mm)",
			};
		}

		if (endMin <= startMin) {
			return {
				isValid: false,
				durationText: null as string | null,
				errorMessage: "O horário de término deve ser maior que o de início",
			};
		}

		const overlapping = parsedIntervals.find(
			(seg) => seg.startMin < endMin && startMin < seg.endMin
		);
		if (overlapping) {
			return {
				isValid: false,
				durationText: null as string | null,
				errorMessage: `Sobrepõe o intervalo ${overlapping.interval.start} – ${overlapping.interval.end}`,
			};
		}

		return {
			isValid: true,
			durationText: formatDuration(endMin - startMin),
			errorMessage: null as string | null,
		};
	}, [startTime, endTime, parsedIntervals]);

	const handleConfirm = () => {
		if (!validation.isValid) {
			return;
		}
		onConfirm(startTime, endTime);
		onClose();
	};

	return (
		<Modal opened={opened} onClose={onClose} title="Novo registro de tempo" centered>
			<Flex direction="row" gap="xs">
				<TimeClockInput
					label="Início"
					clockTitle="Horário de início"
					value={startTime}
					onChange={setStartTime}
				/>
				<TimeClockInput
					label="Término"
					clockTitle="Horário de término"
					value={endTime}
					onChange={setEndTime}
				/>
			</Flex>
			<Flex mt="xs">
				{validation.durationText ? (
					<Text size="xs" c="dimmed">
						Duração: {validation.durationText}
					</Text>
				) : null}

				{validation.errorMessage ? (
					<Text size="xs" c="red">
						{validation.errorMessage}
					</Text>
				) : null}
			</Flex>
			<Flex mt="md">
				<Button w="100%" disabled={!validation.isValid} onClick={handleConfirm}>
					Adicionar
				</Button>
			</Flex>
		</Modal>
	);
}
