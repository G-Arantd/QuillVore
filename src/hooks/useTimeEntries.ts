import { notifications } from "@mantine/notifications";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	type CreateTimeEntryInput,
	createTimeEntry,
	deleteTimeEntry,
	type UpdateTimeEntryInput,
	updateTimeEntry,
} from "@/api/timeEntries";
import { queryKeys } from "./queryKeys";

export function useCreateTimeEntryMutation(scheduleId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: CreateTimeEntryInput) => createTimeEntry(input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(scheduleId) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao adicionar intervalo",
				message: String(error),
			});
		},
	});
}

export function useUpdateTimeEntryMutation(scheduleId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: UpdateTimeEntryInput) => updateTimeEntry(input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(scheduleId) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao atualizar intervalo",
				message: String(error),
			});
		},
	});
}

export function useDeleteTimeEntryMutation(scheduleId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) => deleteTimeEntry(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(scheduleId) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao remover intervalo",
				message: String(error),
			});
		},
	});
}
