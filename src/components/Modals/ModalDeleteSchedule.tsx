import { Button, Flex, Group, Modal, Text } from "@mantine/core";

export type ModalDeleteScheduleProps = {
	opened: boolean;
	onClose: () => void;
	scheduleTitle: string;
	loading?: boolean;
	onConfirm: () => void;
};

export function ModalDeleteSchedule({
	opened,
	onClose,
	scheduleTitle,
	loading = false,
	onConfirm,
}: ModalDeleteScheduleProps) {
	return (
		<Modal opened={opened} onClose={onClose} title="Excluir cronograma" centered size="sm">
			<Flex direction="column" w="100%" gap="md">
				<Text size="sm">
					Deseja mesmo excluir o cronograma{" "}
					<Text component="span" fw={700}>
						{scheduleTitle}
					</Text>
					? Todos os dias e registros vinculados também serão removidos.
				</Text>
				<Group justify="flex-end" gap="xs">
					<Button
						type="button"
						variant="default"
						size="xs"
						disabled={loading}
						onClick={onClose}
					>
						Cancelar
					</Button>
					<Button
						type="button"
						color="red"
						size="xs"
						loading={loading}
						onClick={onConfirm}
					>
						Excluir
					</Button>
				</Group>
			</Flex>
		</Modal>
	);
}
