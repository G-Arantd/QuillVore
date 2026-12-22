export const queryKeys = {
	schedules: ["schedules"] as const,
	scheduleDetails: (scheduleId: string) => ["schedule", scheduleId] as const,
};
