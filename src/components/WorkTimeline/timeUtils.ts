export const DAY_START_MINUTES = 0;
export const DAY_END_MINUTES = 23 * 60 + 59; // 23:59 -> 1439 min

export type WorkInterval = {
	id: string;
	start: string;
	end: string;
	label?: string;
	color?: string;
};

export function parseTimeToMinutes(time: string): number | null {
	const match = /^(\d{2}):(\d{2})$/.exec(time.trim());
	if (!match) {
		return null;
	}
	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
		return null;
	}
	return hours * 60 + minutes;
}

export function formatMinutesToTime(totalMinutes: number): string {
	const clamped = Math.min(
		Math.max(Math.round(totalMinutes), DAY_START_MINUTES),
		DAY_END_MINUTES
	);
	const hours = Math.floor(clamped / 60);
	const minutes = clamped % 60;
	return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
}

export function formatDuration(totalMinutes: number): string {
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;

	if (hours === 0) {
		return `${minutes}min`;
	}
	if (minutes === 0) {
		return `${hours}h`;
	}
	return `${hours}h ${minutes}min`;
}
