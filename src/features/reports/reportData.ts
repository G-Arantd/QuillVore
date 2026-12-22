import dayjs from "dayjs";
import { formatDuration, parseTimeToMinutes } from "@/components/WorkTimeline/timeUtils";
import type { ScheduleDetails } from "@/types/domain";

export type ReportInterval = {
	id: string;
	start: string;
	end: string;
	durationMinutes: number;
	durationLabel: string;
};

export type ReportDay = {
	id: string;
	date: string;
	dateLabel: string;
	intervals: ReportInterval[];
	totalMinutes: number;
	totalLabel: string;
	effectiveGoalMinutes: number;
};

export type ScheduleReportData = {
	scheduleTitle: string;
	accentColor: string;
	periodLabel: string;
	generatedAtLabel: string;
	days: ReportDay[];
	totalDays: number;
	totalMinutes: number;
	totalLabel: string;
	totalGoalMinutes: number;
	balanceMinutes: number;
	balanceLabel: string;
	hasGoal: boolean;
};

const DEFAULT_ACCENT_COLOR = "#5f3dc4";

function resolveAccentColor(color: string | null): string {
	if (!color) {
		return DEFAULT_ACCENT_COLOR;
	}
	const trimmed = color.trim();
	return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : DEFAULT_ACCENT_COLOR;
}

export function formatDurationWithMinutes(totalMinutes: number): string {
	const absMinutes = Math.abs(Math.round(totalMinutes));
	if (absMinutes < 60) {
		return `${absMinutes} min`;
	}
	return `${formatDuration(absMinutes)} (${absMinutes.toLocaleString("pt-BR")} min)`;
}

function formatDateBr(isoDate: string): string {
	const parsed = dayjs(isoDate, "YYYY-MM-DD", true);
	return parsed.isValid() ? parsed.format("DD/MM/YYYY") : isoDate;
}

export function buildScheduleReportData(
	schedule: ScheduleDetails,
	startDate: string | null,
	endDate: string | null
): ScheduleReportData {
	const filteredDays = schedule.days
		.filter((day) => {
			if (startDate && day.date < startDate) {
				return false;
			}
			if (endDate && day.date > endDate) {
				return false;
			}
			return true;
		})
		.sort((a, b) => a.date.localeCompare(b.date));

	let totalMinutes = 0;
	let totalGoalMinutes = 0;

	const days: ReportDay[] = filteredDays.map((day) => {
		const effectiveGoalMinutes = day.customGoalMinutes ?? schedule.defaultGoalMinutes;
		totalGoalMinutes += effectiveGoalMinutes;

		const sortedIntervals = [...day.intervals].sort((a, b) => a.start.localeCompare(b.start));
		let dayMinutes = 0;

		const intervals: ReportInterval[] = sortedIntervals.map((interval) => {
			const startMin = parseTimeToMinutes(interval.start);
			const endMin = parseTimeToMinutes(interval.end);
			const durationMinutes =
				startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : 0;

			dayMinutes += durationMinutes;

			return {
				id: interval.id,
				start: interval.start,
				end: interval.end,
				durationMinutes,
				durationLabel: formatDuration(durationMinutes),
			};
		});

		totalMinutes += dayMinutes;

		return {
			id: day.id,
			date: day.date,
			dateLabel: formatDateBr(day.date),
			intervals,
			totalMinutes: dayMinutes,
			totalLabel: formatDurationWithMinutes(dayMinutes),
			effectiveGoalMinutes,
		};
	});

	const hasGoal = totalGoalMinutes > 0;
	const balanceMinutes = totalMinutes - totalGoalMinutes;

	let balanceLabel = "";
	if (hasGoal) {
		if (balanceMinutes > 0) {
			balanceLabel = `+${formatDurationWithMinutes(balanceMinutes)} acima da meta`;
		} else if (balanceMinutes < 0) {
			balanceLabel = `-${formatDurationWithMinutes(balanceMinutes)} abaixo da meta`;
		} else {
			balanceLabel = "0 min (na meta)";
		}
	}

	let periodLabel = "Todos os dias";
	if (startDate && endDate) {
		periodLabel = `${formatDateBr(startDate)} – ${formatDateBr(endDate)}`;
	} else if (startDate) {
		periodLabel = `A partir de ${formatDateBr(startDate)}`;
	} else if (endDate) {
		periodLabel = `Até ${formatDateBr(endDate)}`;
	} else if (days.length > 0) {
		periodLabel = `${days[0].dateLabel} – ${days[days.length - 1].dateLabel}`;
	}

	return {
		scheduleTitle: schedule.title,
		accentColor: resolveAccentColor(schedule.color),
		periodLabel,
		generatedAtLabel: dayjs().format("DD/MM/YYYY HH:mm"),
		days,
		totalDays: days.length,
		totalMinutes,
		totalLabel: formatDurationWithMinutes(totalMinutes),
		totalGoalMinutes,
		balanceMinutes,
		balanceLabel,
		hasGoal,
	};
}

export function buildReportFileName(
	scheduleTitle: string,
	startDate: string | null,
	endDate: string | null
): string {
	const slug = scheduleTitle
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");

	const base = slug || "cronograma";
	if (startDate && endDate) {
		return `relatorio-${base}-${startDate}-a-${endDate}.pdf`;
	}
	if (startDate) {
		return `relatorio-${base}-desde-${startDate}.pdf`;
	}
	if (endDate) {
		return `relatorio-${base}-ate-${endDate}.pdf`;
	}
	return `relatorio-${base}.pdf`;
}
