export type TimeEntry = {
	id: string;
	workDayId: string;
	start: string;
	end: string;
	createdAt: number;
	updatedAt: number;
};

export type WorkDay = {
	id: string;
	scheduleId: string;
	date: string;
	customGoalMinutes: number | null;
	intervals: TimeEntry[];
	createdAt: number;
	updatedAt: number;
};

export type Schedule = {
	id: string;
	title: string;
	defaultGoalMinutes: number;
	icon: string | null;
	color: string | null;
	createdAt: number;
	updatedAt: number;
};

export type ScheduleDetails = Schedule & {
	days: WorkDay[];
};
