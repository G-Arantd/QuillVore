import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	type CreateScheduleInput,
	createSchedule,
	deleteSchedule,
	getScheduleDetails,
	listSchedules,
	type UpdateScheduleInput,
	updateSchedule,
} from "@/api/schedules";
import { queryKeys } from "./queryKeys";

export function useSchedules() {
	return useQuery({
		queryKey: queryKeys.schedules,
		queryFn: listSchedules,
	});
}

export function useScheduleDetails(scheduleId: string | undefined) {
	return useQuery({
		queryKey: queryKeys.scheduleDetails(scheduleId ?? ""),
		queryFn: () => getScheduleDetails(scheduleId ?? ""),
		enabled: Boolean(scheduleId),
	});
}

export function useCreateScheduleMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: CreateScheduleInput) => createSchedule(input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.schedules });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao criar cronograma",
				message: String(error),
			});
		},
	});
}

export function useUpdateScheduleMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: UpdateScheduleInput) => updateSchedule(input),
		onSuccess: (updated) => {
			queryClient.invalidateQueries({ queryKey: queryKeys.schedules });
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(updated.id) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao atualizar cronograma",
				message: String(error),
			});
		},
	});
}

export function useDeleteScheduleMutation() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) => deleteSchedule(id),
		onSuccess: (_data, id) => {
			queryClient.invalidateQueries({ queryKey: queryKeys.schedules });
			queryClient.removeQueries({ queryKey: queryKeys.scheduleDetails(id) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao excluir cronograma",
				message: String(error),
			});
		},
	});
}
