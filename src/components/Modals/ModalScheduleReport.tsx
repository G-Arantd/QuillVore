import { Button, Card, Flex, Modal, Text } from "@mantine/core";
import { MaskedDateInput } from "@mantine/dates";
import { notifications } from "@mantine/notifications";
import { save } from "@tauri-apps/plugin-dialog";
import dayjs from "dayjs";
import { Calendar, FileDown } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { exportScheduleReportPdf } from "@/api/reports";
import { buildReportFileName, buildScheduleReportData } from "@/features/reports/reportData";
import type { ScheduleDetails } from "@/types/domain";

type ModalScheduleReportProps = {
	opened: boolean;
	onClose: () => void;
	schedule: ScheduleDetails;
};

type DateFields = { start: (HTMLInputElement | null)[]; end: (HTMLInputElement | null)[] };

// O MaskedDateInput devolve null com campos incompletos. Sem esta checagem, uma data
// digitada pela metade seria tratada como "sem filtro" e exportaria o período inteiro.
function isDateIncomplete(value: string | null, fields: (HTMLInputElement | null)[]) {
	return value === null && fields.some((field) => (field?.value ?? "").trim() !== "");
}

export function ModalScheduleReport({ opened, onClose, schedule }: ModalScheduleReportProps) {
	const [startDate, setStartDate] = useState<string | null>(null);
	const [endDate, setEndDate] = useState<string | null>(null);
	const [hasIncompleteDate, setHasIncompleteDate] = useState(false);
	const [isExporting, setIsExporting] = useState(false);
	const dateFieldsRef = useRef<DateFields>({ start: [], end: [] });

	const registerField =
		(range: keyof DateFields, index: number) => (node: HTMLInputElement | null) => {
			dateFieldsRef.current[range][index] = node;
		};

	const syncIncompleteDate = useCallback(() => {
		const { start, end } = dateFieldsRef.current;
		setHasIncompleteDate(isDateIncomplete(startDate, start) || isDateIncomplete(endDate, end));
	}, [startDate, endDate]);

	useEffect(() => {
		syncIncompleteDate();
	}, [syncIncompleteDate]);

	useEffect(() => {
		if (!opened) {
			return;
		}
		setHasIncompleteDate(false);
		if (schedule.days.length === 0) {
			setStartDate(null);
			setEndDate(null);
			return;
		}
		const dates = schedule.days.map((day) => day.date).sort((a, b) => a.localeCompare(b));
		setStartDate(dates[0] ?? null);
		setEndDate(dates[dates.length - 1] ?? null);
	}, [opened, schedule.days]);

	const isInvalidRange = Boolean(startDate && endDate && endDate < startDate);

	const reportData = useMemo(
		() => buildScheduleReportData(schedule, startDate, endDate),
		[schedule, startDate, endDate]
	);

	const canExport = !hasIncompleteDate && !isInvalidRange && reportData.totalDays > 0;

	const handleExport = async () => {
		if (!canExport || isExporting) {
			return;
		}

		setIsExporting(true);
		try {
			const suggestedName = buildReportFileName(schedule.title, startDate, endDate);
			const selectedPath = await save({
				defaultPath: suggestedName,
				filters: [{ name: "Documento PDF", extensions: ["pdf"] }],
			});

			if (!selectedPath) {
				return;
			}

			const finalPath = selectedPath.toLowerCase().endsWith(".pdf")
				? selectedPath
				: `${selectedPath}.pdf`;

			const result = await exportScheduleReportPdf({
				scheduleId: schedule.id,
				startDate,
				endDate,
				outputPath: finalPath,
				generatedAt: dayjs().format("DD/MM/YYYY HH:mm"),
				openAfterSave: true,
			});

			if (result.openError) {
				notifications.show({
					color: "yellow",
					title: "Relatório salvo",
					message: `PDF salvo em ${finalPath}, mas não foi possível abri-lo automaticamente: ${result.openError}`,
				});
			} else {
				notifications.show({
					color: "teal",
					title: "Relatório gerado",
					message: "PDF salvo e aberto com sucesso.",
				});
			}
			onClose();
		} catch (error) {
			notifications.show({
				color: "red",
				title: "Erro ao gerar relatório",
				message: String(error),
			});
		} finally {
			setIsExporting(false);
		}
	};

	return (
		<Modal opened={opened} onClose={onClose} title="Criar relatório" centered size="sm">
			<Flex direction="column" gap="sm">
				<Flex direction="row" gap="xs">
					<MaskedDateInput
						flex={1}
						value={startDate}
						onChange={setStartDate}
						label="Data inicial"
						fieldsOrder={["day", "month", "year"]}
						dateSeparator="/"
						dayPlaceholder="dd"
						monthPlaceholder="mm"
						yearPlaceholder="aaaa"
						dayInputLabel="Dia inicial"
						monthInputLabel="Mês inicial"
						yearInputLabel="Ano inicial"
						dayRef={registerField("start", 0)}
						monthRef={registerField("start", 1)}
						yearRef={registerField("start", 2)}
						onBlur={syncIncompleteDate}
						clearable
						leftSection={<Calendar size={14} />}
					/>
					<MaskedDateInput
						flex={1}
						value={endDate}
						onChange={setEndDate}
						label="Data final"
						fieldsOrder={["day", "month", "year"]}
						dateSeparator="/"
						dayPlaceholder="dd"
						monthPlaceholder="mm"
						yearPlaceholder="aaaa"
						dayInputLabel="Dia final"
						monthInputLabel="Mês final"
						yearInputLabel="Ano final"
						dayRef={registerField("end", 0)}
						monthRef={registerField("end", 1)}
						yearRef={registerField("end", 2)}
						onBlur={syncIncompleteDate}
						clearable
						leftSection={<Calendar size={14} />}
					/>
				</Flex>

				{hasIncompleteDate ? (
					<Text size="xs" c="red">
						Complete a data ou limpe o campo para exportar.
					</Text>
				) : isInvalidRange ? (
					<Text size="xs" c="red">
						A data final deve ser igual ou posterior à data inicial.
					</Text>
				) : (
					<Card withBorder px="sm" py="xs">
						{reportData.totalDays > 0 ? (
							<Flex direction="column" gap={2}>
								<Flex justify="space-between" align="center">
									<Text size="xs" c="dimmed">
										{reportData.totalDays}{" "}
										{reportData.totalDays === 1 ? "dia" : "dias"} no período
									</Text>
									<Text
										size="xs"
										fw={700}
										style={{ fontVariantNumeric: "tabular-nums" }}
									>
										Total: {reportData.totalLabel}
									</Text>
								</Flex>
								{reportData.hasGoal ? (
									<Text
										size="xs"
										fw={600}
										c={reportData.balanceMinutes >= 0 ? "brand" : "red"}
										style={{ fontVariantNumeric: "tabular-nums" }}
									>
										Saldo: {reportData.balanceLabel}
									</Text>
								) : null}
							</Flex>
						) : (
							<Text size="xs" c="dimmed" ta="center">
								Nenhum dia encontrado no período selecionado.
							</Text>
						)}
					</Card>
				)}

				<Button
					w="100%"
					leftSection={<FileDown size={16} />}
					disabled={!canExport}
					loading={isExporting}
					onClick={handleExport}
				>
					Exportar PDF
				</Button>
			</Flex>
		</Modal>
	);
}
