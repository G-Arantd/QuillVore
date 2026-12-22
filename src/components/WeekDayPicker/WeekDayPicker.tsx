import "dayjs/locale/pt-br";

import { ActionIcon, Box, Text, UnstyledButton } from "@mantine/core";
import dayjs, { type Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import styles from "./WeekDayPicker.module.css";

dayjs.extend(customParseFormat);

const DATE_FORMAT = "YYYY-MM-DD";
const LOCALE = "pt-br";

export type WeekDayPickerProps = {
	value: string | null;
	onChange: (value: string | null) => void;
	minDate?: string;
	maxDate?: string;
	disabledDates?: string[];
	excludeDate?: (date: string) => boolean;
	numberOfDays?: number;
	defaultDate?: string;
	className?: string;
};

function parseDate(value?: string | null): Dayjs | null {
	if (!value) {
		return null;
	}
	const parsed = dayjs(value, DATE_FORMAT, true);
	return parsed.isValid() ? parsed.startOf("day") : null;
}

function getSundayStart(date: Dayjs): Dayjs {
	return date.startOf("day").subtract(date.day(), "day");
}

function capitalize(text: string): string {
	if (!text) {
		return text;
	}
	return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatWeekday(date: Dayjs): string {
	const shortDay = date.locale(LOCALE).format("ddd").replace(/\.$/, "");
	return capitalize(shortDay);
}

function formatMonthTitle(days: Dayjs[]): string {
	const referenceDay = days[Math.floor(days.length / 2)] ?? days[0];
	const formatted = referenceDay.locale(LOCALE).format("MMMM YYYY");
	return capitalize(formatted);
}

export function WeekDayPicker({
	value,
	onChange,
	minDate,
	maxDate,
	disabledDates,
	excludeDate,
	numberOfDays = 7,
	defaultDate,
	className,
}: WeekDayPickerProps) {
	const safeNumberOfDays = Math.max(1, Math.floor(numberOfDays));

	const [weekStart, setWeekStart] = useState<Dayjs>(() => {
		const initialDate = parseDate(value) ?? parseDate(defaultDate) ?? dayjs().startOf("day");
		return getSundayStart(initialDate);
	});

	useEffect(() => {
		const parsedValue = parseDate(value);
		if (!parsedValue) {
			return;
		}
		setWeekStart((currentStart) => {
			const currentEnd = currentStart.add(safeNumberOfDays - 1, "day");
			if (
				parsedValue.isBefore(currentStart, "day") ||
				parsedValue.isAfter(currentEnd, "day")
			) {
				return getSundayStart(parsedValue);
			}
			return currentStart;
		});
	}, [value, safeNumberOfDays]);

	const parsedMinDate = useMemo(() => parseDate(minDate), [minDate]);
	const parsedMaxDate = useMemo(() => parseDate(maxDate), [maxDate]);
	const disabledDatesSet = useMemo(() => new Set(disabledDates ?? []), [disabledDates]);

	const days = useMemo(
		() => Array.from({ length: safeNumberOfDays }, (_, index) => weekStart.add(index, "day")),
		[weekStart, safeNumberOfDays]
	);

	const monthTitle = useMemo(() => formatMonthTitle(days), [days]);

	const canGoPrevious = useMemo(() => {
		if (!parsedMinDate) {
			return true;
		}
		const previousWeekEnd = weekStart.subtract(1, "day");
		return !previousWeekEnd.isBefore(parsedMinDate, "day");
	}, [weekStart, parsedMinDate]);

	const canGoNext = useMemo(() => {
		if (!parsedMaxDate) {
			return true;
		}
		const nextWeekStart = weekStart.add(safeNumberOfDays, "day");
		return !nextWeekStart.isAfter(parsedMaxDate, "day");
	}, [weekStart, safeNumberOfDays, parsedMaxDate]);

	const isDateDisabled = (day: Dayjs, isoDate: string): boolean => {
		if (parsedMinDate && day.isBefore(parsedMinDate, "day")) {
			return true;
		}
		if (parsedMaxDate && day.isAfter(parsedMaxDate, "day")) {
			return true;
		}
		if (disabledDatesSet.has(isoDate)) {
			return true;
		}
		if (excludeDate?.(isoDate)) {
			return true;
		}
		return false;
	};

	const handlePreviousWeek = () => {
		if (!canGoPrevious) {
			return;
		}
		setWeekStart((current) => current.subtract(safeNumberOfDays, "day"));
	};

	const handleNextWeek = () => {
		if (!canGoNext) {
			return;
		}
		setWeekStart((current) => current.add(safeNumberOfDays, "day"));
	};

	return (
		<Box className={className ? `${styles.root} ${className}` : styles.root}>
			<Box className={styles.header}>
				<Text className={styles.monthTitle}>{monthTitle}</Text>
			</Box>

			<Box className={styles.stripContainer}>
				<ActionIcon
					variant="subtle"
					color="gray"
					size="md"
					radius="md"
					className={styles.navButton}
					onClick={handlePreviousWeek}
					disabled={!canGoPrevious}
					aria-label="Semana anterior"
				>
					<ChevronLeft size={18} />
				</ActionIcon>

				<Box className={styles.daysTrack} role="group" aria-label={`Dias de ${monthTitle}`}>
					{days.map((day) => {
						const isoDate = day.format(DATE_FORMAT);
						const isSelected = value === isoDate;
						const disabled = isDateDisabled(day, isoDate);
						const fullLabel = day.locale(LOCALE).format("dddd, D [de] MMMM [de] YYYY");

						return (
							<UnstyledButton
								key={isoDate}
								type="button"
								className={styles.dayButton}
								disabled={disabled}
								data-selected={isSelected || undefined}
								aria-pressed={isSelected}
								aria-label={fullLabel}
								onClick={() => {
									if (!disabled) {
										onChange(isSelected ? null : isoDate);
									}
								}}
							>
								<Text component="span" className={styles.weekday}>
									{formatWeekday(day)}
								</Text>
								<Text component="span" className={styles.dayNumber}>
									{day.format("DD")}
								</Text>
							</UnstyledButton>
						);
					})}
				</Box>

				<ActionIcon
					variant="subtle"
					color="gray"
					size="md"
					radius="md"
					className={styles.navButton}
					onClick={handleNextWeek}
					disabled={!canGoNext}
					aria-label="Próxima semana"
				>
					<ChevronRight size={18} />
				</ActionIcon>
			</Box>
		</Box>
	);
}
