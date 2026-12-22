import { ActionIcon, Button, Flex, Modal, Text } from "@mantine/core";
import { useEffect, useMemo, useState } from "react";
import { TimeClockInput } from "@/components/TimeClockInput/TimeClockInput";
import {
	formatDuration,
	parseTimeToMinutes,
	type WorkInterval,
} from "@/components/WorkTimeline/timeUtils";
import { Trash } from "lucide-react";

export type ModalEditTimeEntryProps = {
	opened: boolean;
	onClose: () => void;
	interval: WorkInterval | null;
	existingIntervals: WorkInterval[];
	onSave: (updatedInterval: WorkInterval) => void;
	onDelete: (interval: WorkInterval) => void;
};

export function ModalEditTimeEntry({
	opened,
	onClose,
	interval,
	existingIntervals,
	onSave,
	onDelete,
}: ModalEditTimeEntryProps) {
	const [startTime, setStartTime] = useState("");
	const [endTime, setEndTime] = useState("");

	// Sincroniza os campos sempre que o modal abrir com um intervalo selecionado.
	// AJUSTE PESSOAL: inicialize aqui outros campos futuros (ex.: label, cor, observação).
	useEffect(() => {
		if (!opened || !interval) {
			return;
		}
		setStartTime(interval.start);
		setEndTime(interval.end);
	}, [opened, interval]);

	// Lista dos demais intervalos (ignorando o próprio intervalo em edição) para checar sobreposição.
	const otherIntervals = useMemo(() => {
		return existingIntervals
			.filter((item) => item.id !== interval?.id)
			.map((item) => {
				const startMin = parseTimeToMinutes(item.start);
				const endMin = parseTimeToMinutes(item.end);
				if (startMin === null || endMin === null || endMin <= startMin) {
					return null;
				}
				return { interval: item, startMin, endMin };
			})
			.filter((item): item is NonNullable<typeof item> => item !== null);
	}, [existingIntervals, interval?.id]);

	// REGRAS DE VALIDAÇÃO PRÓPRIAS DA EDIÇÃO:
	// AJUSTE PESSOAL: adicione ou altere regras aqui (ex.: duração mínima, bloqueio de horários).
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

		const overlapping = otherIntervals.find(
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
	}, [startTime, endTime, otherIntervals]);

	const handleSave = () => {
		if (!interval || !validation.isValid) {
			return;
		}
		// AJUSTE PESSOAL: repasse aqui novos campos editados ao salvar.
		onSave({
			...interval,
			start: startTime,
			end: endTime,
		});
		onClose();
	};

	const handleDelete = () => {
		if (!interval) {
			return;
		}
		// AJUSTE PESSOAL: caso queira adicionar uma confirmação extra antes de remover, trate aqui.
		onDelete(interval);
		onClose();
	};

	return (
		<Modal opened={opened} onClose={onClose} title="Editar registro de tempo" centered>
			{/* AJUSTE PESSOAL: ajuste o layout e adicione novos inputs abaixo */}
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

			{/* AJUSTE PESSOAL: personalize a ordem, variante ou cor dos botões de ação */}
			<Flex mt="md" gap="xs">
				<Button flex={1} disabled={!validation.isValid} onClick={handleSave}>
					Salvar
				</Button>
				<ActionIcon size="input-sm" variant="outline" color="red" onClick={handleDelete}>
					<Trash size="18px" />
				</ActionIcon>
			</Flex>
		</Modal>
	);
}
