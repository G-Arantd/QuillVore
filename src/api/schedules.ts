import { invoke } from "@tauri-apps/api/core";
import type { Schedule, ScheduleDetails } from "@/types/domain";

export type CreateScheduleInput = {
	title: string;
	defaultGoalMinutes: number;
	icon?: string | null;
	color?: string | null;
};

export type UpdateScheduleInput = CreateScheduleInput & {
	id: string;
};

export const listSchedules = () => invoke<Schedule[]>("list_schedules");

export const getScheduleDetails = (scheduleId: string) =>
	invoke<ScheduleDetails>("get_schedule_details", { scheduleId });

export const createSchedule = (input: CreateScheduleInput) =>
	invoke<Schedule>("create_schedule", {
		title: input.title,
		defaultGoalMinutes: input.defaultGoalMinutes,
		icon: input.icon ?? null,
		color: input.color ?? null,
	});

export const updateSchedule = (input: UpdateScheduleInput) =>
	invoke<Schedule>("update_schedule", {
		id: input.id,
		title: input.title,
		defaultGoalMinutes: input.defaultGoalMinutes,
		icon: input.icon ?? null,
		color: input.color ?? null,
	});

export const deleteSchedule = (id: string) => invoke<void>("delete_schedule", { id });
