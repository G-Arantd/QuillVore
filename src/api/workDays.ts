import { invoke } from "@tauri-apps/api/core";
import type { WorkDay } from "@/types/domain";

export type CreateWorkDayInput = {
	scheduleId: string;
	date: string;
	customGoalMinutes?: number | null;
};

export type UpdateWorkDayGoalInput = {
	id: string;
	customGoalMinutes: number | null;
};

export const createWorkDay = (input: CreateWorkDayInput) =>
	invoke<WorkDay>("create_work_day", {
		scheduleId: input.scheduleId,
		date: input.date,
		customGoalMinutes: input.customGoalMinutes ?? null,
	});

export const updateWorkDayGoal = (input: UpdateWorkDayGoalInput) =>
	invoke<WorkDay>("update_work_day_goal", {
		id: input.id,
		customGoalMinutes: input.customGoalMinutes,
	});

export const deleteWorkDay = (id: string) => invoke<void>("delete_work_day", { id });
