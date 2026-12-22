import { Button, Flex, Group, Modal, Text } from "@mantine/core";

export type ModalDeleteWorkDayProps = {
	opened: boolean;
	onClose: () => void;
	dateLabel: string;
	onConfirm: () => void;
};

export function ModalDeleteWorkDay({
	opened,
	onClose,
	dateLabel,
	onConfirm,
}: ModalDeleteWorkDayProps) {
	const handleConfirm = () => {
		onConfirm();
		onClose();
	};

	return (
		<Modal opened={opened} onClose={onClose} title="Excluir dia" centered size="sm">
			<Flex direction="column" w="100%" gap="md">
				<Text size="sm">
					Deseja mesmo excluir o dia{" "}
					<Text component="span" fw={700}>
						{dateLabel}
					</Text>
					?
				</Text>
				<Group justify="flex-end" gap="xs">
					<Button type="button" variant="default" size="xs" onClick={onClose}>
						Cancelar
					</Button>
					<Button type="button" color="red" size="xs" onClick={handleConfirm}>
						Excluir
					</Button>
				</Group>
			</Flex>
		</Modal>
	);
}
