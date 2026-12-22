import { Box, Button, UnstyledButton } from "@mantine/core";
import { Sun, SunMoon } from "lucide-react";
import { type PointerEvent, useRef, useState } from "react";
import styles from "./DisplayClock.module.css";

const CLOCK_POSITIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const NUMBER_RADIUS = 57;
const TICK_RADIUS = 71;

export type DisplayClockProps = {
	value?: string;
	onChange?: (time: string) => void;
	onConfirm?: () => void;
	className?: string;
};

export function DisplayClock({ value, onChange, onConfirm, className }: DisplayClockProps) {
	const [mode, setMode] = useState<"hour" | "minute">("hour");

	const isControlled = value !== undefined;
	const parsedHour = value ? Number.parseInt(value.split(":")[0], 10) : 12;
	const parsedMinute = value ? Number.parseInt(value.split(":")[1], 10) : 0;

	const [internalHour, setInternalHour] = useState(Number.isNaN(parsedHour) ? 12 : parsedHour);
	const [internalMinute, setInternalMinute] = useState(
		Number.isNaN(parsedMinute) ? 0 : parsedMinute
	);

	const hour = isControlled ? (Number.isNaN(parsedHour) ? 12 : parsedHour) : internalHour;
	const minute = isControlled ? (Number.isNaN(parsedMinute) ? 0 : parsedMinute) : internalMinute;

	const isDaytime = hour < 12;
	const clockRef = useRef<HTMLDivElement>(null);
	const isDraggingRef = useRef(false);

	const updateTime = (newHour: number, newMinute: number) => {
		const clampedHour = Math.max(0, Math.min(23, newHour));
		const clampedMinute = Math.max(0, Math.min(59, newMinute));
		const formatted = `${clampedHour.toString().padStart(2, "0")}:${clampedMinute
			.toString()
			.padStart(2, "0")}`;

		if (!isControlled) {
			setInternalHour(clampedHour);
			setInternalMinute(clampedMinute);
		}

		onChange?.(formatted);
	};

	const targetAngle = mode === "hour" ? (hour % 12) * 30 : minute * 6;
	const continuousAngleRef = useRef(targetAngle);
	const prevModeRef = useRef(mode);

	if (prevModeRef.current !== mode) {
		prevModeRef.current = mode;
		continuousAngleRef.current = targetAngle;
	} else {
		const diff = ((targetAngle - (continuousAngleRef.current % 360) + 540) % 360) - 180;
		continuousAngleRef.current += diff;
	}

	const angle = continuousAngleRef.current;

	const calculateAngle = (clientX: number, clientY: number): number => {
		if (!clockRef.current) {
			return 0;
		}
		const rect = clockRef.current.getBoundingClientRect();
		const centerX = rect.left + rect.width / 2;
		const centerY = rect.top + rect.height / 2;
		const dx = clientX - centerX;
		const dy = clientY - centerY;
		let deg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
		if (deg < 0) {
			deg += 360;
		}
		return deg;
	};

	const handlePointer = (e: PointerEvent<HTMLDivElement>) => {
		const raw = calculateAngle(e.clientX, e.clientY);

		if (mode === "hour") {
			const snapped = Math.round(raw / 30) % 12;
			const finalHour =
				snapped === 0 ? (isDaytime ? 0 : 12) : isDaytime ? snapped : snapped + 12;
			updateTime(finalHour, minute);
		} else {
			const snapped = Math.round(raw / 6) % 60;
			updateTime(hour, snapped);
		}
	};

	const handleTogglePeriod = () => {
		const newHour = isDaytime ? (hour % 12) + 12 : hour % 12;
		updateTime(newHour, minute);
	};

	return (
		<Box className={className ? `${styles.root} ${className}` : styles.root}>
			<Box className={styles.header}>
				<Box className={styles.timeButtons}>
					<Button
						size="compact-xs"
						variant={mode !== "minute" ? "outline" : "default"}
						type="button"
						data-active={mode === "hour" || undefined}
						onClick={() => setMode("hour")}
						aria-label="Selecionar hora"
					>
						{hour.toString().padStart(2, "0")}
					</Button>
					<span className={styles.colon} aria-hidden="true">
						:
					</span>
					<Button
						size="compact-xs"
						variant={mode === "minute" ? "outline" : "default"}
						type="button"
						data-active={mode === "minute" || undefined}
						onClick={() => setMode("minute")}
						aria-label="Selecionar minuto"
					>
						{minute.toString().padStart(2, "0")}
					</Button>
				</Box>

				<Button
					size="compact-xs"
					variant="default"
					type="button"
					onClick={handleTogglePeriod}
					title={isDaytime ? "Alternar para PM" : "Alternar para AM"}
					aria-label={
						isDaytime
							? "Manhã (AM), alternar para PM"
							: "Tarde/Noite (PM), alternar para AM"
					}
					leftSection={isDaytime ? <Sun size={12} /> : <SunMoon size={12} />}
				>
					{isDaytime ? "AM" : "PM"}
				</Button>
			</Box>

			<div
				ref={clockRef}
				className={styles.clockFace}
				onPointerDown={(e) => {
					isDraggingRef.current = true;
					e.currentTarget.setPointerCapture(e.pointerId);
					handlePointer(e);
				}}
				onPointerMove={(e) => {
					if (e.buttons === 1) {
						handlePointer(e);
					}
				}}
				onPointerUp={(e) => {
					if (e.currentTarget.hasPointerCapture(e.pointerId)) {
						e.currentTarget.releasePointerCapture(e.pointerId);
					}
					if (isDraggingRef.current && mode === "hour") {
						setMode("minute");
					}
					isDraggingRef.current = false;
				}}
				onPointerCancel={() => {
					isDraggingRef.current = false;
				}}
			>
				{CLOCK_POSITIONS.map((pos) => {
					const rad = ((pos * 30 - 90) * Math.PI) / 180;
					const x = Math.round(TICK_RADIUS * Math.cos(rad));
					const y = Math.round(TICK_RADIUS * Math.sin(rad));

					return (
						<span
							key={`tick-${pos}`}
							className={styles.dialTick}
							style={{ transform: `translate(${x}px, ${y}px)` }}
							aria-hidden="true"
						/>
					);
				})}

				{mode === "hour"
					? CLOCK_POSITIONS.map((pos) => {
							const num = pos === 0 ? 12 : pos;
							const isSelected = (hour % 12 === 0 && pos === 0) || hour % 12 === pos;
							const rad = ((pos * 30 - 90) * Math.PI) / 180;
							const x = Math.round(NUMBER_RADIUS * Math.cos(rad));
							const y = Math.round(NUMBER_RADIUS * Math.sin(rad));

							return (
								<span
									key={`hour-${pos}`}
									style={{ transform: `translate(${x}px, ${y}px)` }}
									className={styles.clockNumber}
									data-selected={isSelected || undefined}
								>
									{num}
								</span>
							);
						})
					: CLOCK_POSITIONS.map((pos) => {
							const val = pos * 5;
							const isSelected = minute === val;
							const rad = ((pos * 30 - 90) * Math.PI) / 180;
							const x = Math.round(NUMBER_RADIUS * Math.cos(rad));
							const y = Math.round(NUMBER_RADIUS * Math.sin(rad));

							return (
								<span
									key={`min-${pos}`}
									style={{ transform: `translate(${x}px, ${y}px)` }}
									className={`${styles.clockNumber} ${styles.clockNumberMinute}`}
									data-selected={isSelected || undefined}
								>
									{val.toString().padStart(2, "0")}
								</span>
							);
						})}

				<span className={styles.centerPin} aria-hidden="true" />

				<div
					key={mode}
					className={styles.hand}
					style={{
						height: `${NUMBER_RADIUS - 2}px`,
						transform: `rotate(${angle}deg)`,
					}}
					aria-hidden="true"
				>
					<span className={styles.handTip} />
				</div>
			</div>

			{onConfirm ? (
				<Box className={styles.footer}>
					<Button type="button" variant="default" size="compact-xs" onClick={onConfirm}>
						OK
					</Button>
				</Box>
			) : null}
		</Box>
	);
}
