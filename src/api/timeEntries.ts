import { invoke } from "@tauri-apps/api/core";
import type { TimeEntry } from "@/types/domain";

export type CreateTimeEntryInput = {
	workDayId: string;
	start: string;
	end: string;
};

export type UpdateTimeEntryInput = {
	id: string;
	start: string;
	end: string;
};

export const createTimeEntry = (input: CreateTimeEntryInput) =>
	invoke<TimeEntry>("create_time_entry", {
		workDayId: input.workDayId,
		start: input.start,
		end: input.end,
	});

export const updateTimeEntry = (input: UpdateTimeEntryInput) =>
	invoke<TimeEntry>("update_time_entry", {
		id: input.id,
		start: input.start,
		end: input.end,
	});

export const deleteTimeEntry = (id: string) => invoke<void>("delete_time_entry", { id });
