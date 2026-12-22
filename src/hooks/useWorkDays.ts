import { notifications } from "@mantine/notifications";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	type CreateWorkDayInput,
	createWorkDay,
	deleteWorkDay,
	type UpdateWorkDayGoalInput,
	updateWorkDayGoal,
} from "@/api/workDays";
import { queryKeys } from "./queryKeys";

export function useCreateWorkDayMutation(scheduleId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: Omit<CreateWorkDayInput, "scheduleId">) =>
			createWorkDay({ ...input, scheduleId }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(scheduleId) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao criar dia",
				message: String(error),
			});
		},
	});
}

export function useUpdateWorkDayGoalMutation(scheduleId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (input: UpdateWorkDayGoalInput) => updateWorkDayGoal(input),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(scheduleId) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao atualizar meta",
				message: String(error),
			});
		},
	});
}

export function useDeleteWorkDayMutation(scheduleId: string) {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (id: string) => deleteWorkDay(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: queryKeys.scheduleDetails(scheduleId) });
		},
		onError: (error) => {
			notifications.show({
				color: "red",
				title: "Erro ao excluir dia",
				message: String(error),
			});
		},
	});
}
