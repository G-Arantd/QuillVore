import { ActionIcon, type MantineSize, Popover } from "@mantine/core";
import { TimePicker } from "@mantine/dates";
import { Clock } from "lucide-react";
import { type ReactNode, useState } from "react";
import { DisplayClock } from "@/components/DisplayClock/DisplayClock";

export type TimeClockInputProps = {
	value: string;
	onChange: (value: string) => void;
	label?: ReactNode;
	description?: ReactNode;
	error?: ReactNode;
	required?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	size?: MantineSize;
	clockTitle?: string;
	className?: string;
};

export function TimeClockInput({
	value,
	onChange,
	label,
	description,
	error,
	required,
	disabled,
	readOnly,
	size = "sm",
	className,
}: TimeClockInputProps) {
	const [opened, setOpened] = useState(false);

	const isInteractive = !disabled && !readOnly;

	return (
		<Popover
			opened={opened && isInteractive}
			onChange={setOpened}
			position="bottom-end"
			withArrow
			shadow="md"
			radius="md"
			withinPortal
		>
			<Popover.Target>
				<TimePicker
					w="100%"
					value={value}
					onChange={onChange}
					format="24h"
					withDropdown={false}
					label={label}
					description={description}
					error={error}
					required={required}
					disabled={disabled}
					readOnly={readOnly}
					size={size}
					className={className}
					rightSectionPointerEvents="all"
					rightSection={
						<ActionIcon
							type="button"
							variant={opened ? "light" : "subtle"}
							color={opened ? undefined : "gray"}
							size="sm"
							disabled={!isInteractive}
							aria-label="Abrir relógio"
							onMouseDown={(e) => {
								e.preventDefault();
								e.stopPropagation();
							}}
							onClick={(e) => {
								e.stopPropagation();
								if (isInteractive) {
									setOpened((prev) => !prev);
								}
							}}
						>
							<Clock size={16} />
						</ActionIcon>
					}
				/>
			</Popover.Target>

			<Popover.Dropdown p="xs">
				<DisplayClock
					value={value || "09:00"}
					onChange={onChange}
					onConfirm={() => setOpened(false)}
				/>
			</Popover.Dropdown>
		</Popover>
	);
}
