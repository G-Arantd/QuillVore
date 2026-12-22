import { Box, HoverCard, Stack, Text, UnstyledButton } from "@mantine/core";
import {
	type CSSProperties,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { ModalEditTimeEntry } from "@/components/Modals/ModalEditTimeEntry";
import {
	DAY_END_MINUTES,
	DAY_START_MINUTES,
	formatDuration,
	formatMinutesToTime,
	parseTimeToMinutes,
	type WorkInterval,
} from "./timeUtils";
import styles from "./WorkTimeline.module.css";

export { formatDuration, formatMinutesToTime, parseTimeToMinutes, type WorkInterval };

const DRAG_THRESHOLD_PX = 4;

const AXIS_TICKS = [
	{ label: "00:00", minutes: 0, align: "start" as const },
	{ label: "04:00", minutes: 4 * 60, align: "middle" as const },
	{ label: "08:00", minutes: 8 * 60, align: "middle" as const },
	{ label: "12:00", minutes: 12 * 60, align: "middle" as const },
	{ label: "16:00", minutes: 16 * 60, align: "middle" as const },
	{ label: "20:00", minutes: 20 * 60, align: "middle" as const },
	{ label: "23:59", minutes: DAY_END_MINUTES, align: "end" as const },
];

export type WorkTimelineMode = "view" | "edit";

export type IntervalHoverInfo = {
	interval: WorkInterval;
	durationMinutes: number;
	durationText: string;
};

export type WorkTimelineProps = {
	intervals: WorkInterval[];
	mode?: WorkTimelineMode;
	onChange?: (intervals: WorkInterval[]) => void;
	onCreateInterval?: (start: string, end: string) => void;
	onUpdateInterval?: (interval: WorkInterval) => void;
	onDeleteInterval?: (interval: WorkInterval) => void;
	renderIntervalHoverCard?: (info: IntervalHoverInfo) => ReactNode;
	className?: string;
};

type ParsedSegment = {
	interval: WorkInterval;
	startMin: number;
	endMin: number;
	durationMinutes: number;
	durationText: string;
	leftPercent: number;
	rightPercent: number;
	widthPercent: number;
};

type DragEdge = "start" | "end";

type DragState = {
	id: string;
	edge: DragEdge;
	minBound: number;
	maxBound: number;
	initialMin: number;
	currentMin: number;
	startClientX: number;
	hasDragged: boolean;
};

function toPercent(minutes: number): number {
	const clamped = Math.min(Math.max(minutes, DAY_START_MINUTES), DAY_END_MINUTES);
	return (clamped / DAY_END_MINUTES) * 100;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

function createIntervalId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `interval-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getEdgeBounds(
	segments: ParsedSegment[],
	targetId: string,
	edge: DragEdge
): { minBound: number; maxBound: number } | null {
	const target = segments.find((seg) => seg.interval.id === targetId);
	if (!target) {
		return null;
	}

	if (edge === "start") {
		let minBound = DAY_START_MINUTES;
		for (const seg of segments) {
			if (seg.interval.id !== targetId && seg.endMin <= target.startMin) {
				minBound = Math.max(minBound, seg.endMin);
			}
		}
		return { minBound, maxBound: target.endMin - 1 };
	}

	let maxBound = DAY_END_MINUTES;
	for (const seg of segments) {
		if (seg.interval.id !== targetId && seg.startMin >= target.endMin) {
			maxBound = Math.min(maxBound, seg.startMin);
		}
	}
	return { minBound: target.startMin + 1, maxBound };
}

function getFreeGapBounds(
	segments: ParsedSegment[],
	anchorMin: number
): { minBound: number; maxBound: number } {
	let minBound = DAY_START_MINUTES;
	let maxBound = DAY_END_MINUTES;

	for (const seg of segments) {
		if (seg.endMin <= anchorMin) {
			minBound = Math.max(minBound, seg.endMin);
		}
		if (seg.startMin >= anchorMin) {
			maxBound = Math.min(maxBound, seg.startMin);
		}
	}

	return { minBound, maxBound };
}

export function WorkTimeline({
	intervals,
	mode = "view",
	onChange,
	onCreateInterval,
	onUpdateInterval,
	onDeleteInterval,
	renderIntervalHoverCard,
	className,
}: WorkTimelineProps) {
	const trackRef = useRef<HTMLDivElement>(null);
	const [pendingStartMin, setPendingStartMin] = useState<number | null>(null);
	const [hoverMinute, setHoverMinute] = useState<number | null>(null);
	const [dragState, setDragState] = useState<DragState | null>(null);
	const [hoveredThumb, setHoveredThumb] = useState<{ id: string; edge: DragEdge } | null>(null);
	const [editingInterval, setEditingInterval] = useState<WorkInterval | null>(null);

	const hasMutationHandlers = Boolean(
		onChange || onCreateInterval || onUpdateInterval || onDeleteInterval
	);
	const isEditMode = mode === "edit" && hasMutationHandlers;

	useEffect(() => {
		if (!isEditMode) {
			setPendingStartMin(null);
			setHoverMinute(null);
			setDragState(null);
			setEditingInterval(null);
		}
	}, [isEditMode]);

	const segments = useMemo<ParsedSegment[]>(() => {
		const result: ParsedSegment[] = [];

		for (const rawInterval of intervals) {
			const isDragged = dragState?.id === rawInterval.id && dragState.hasDragged;
			const interval: WorkInterval = isDragged
				? dragState.edge === "start"
					? { ...rawInterval, start: formatMinutesToTime(dragState.currentMin) }
					: { ...rawInterval, end: formatMinutesToTime(dragState.currentMin) }
				: rawInterval;

			const startMin = parseTimeToMinutes(interval.start);
			const endMin = parseTimeToMinutes(interval.end);
			if (startMin === null || endMin === null || endMin <= startMin) {
				continue;
			}

			const leftPercent = toPercent(startMin);
			const rightPercent = toPercent(endMin);
			const widthPercent = rightPercent - leftPercent;
			const durationMinutes = endMin - startMin;
			const durationText = formatDuration(durationMinutes);

			result.push({
				interval,
				startMin,
				endMin,
				durationMinutes,
				durationText,
				leftPercent,
				rightPercent,
				widthPercent,
			});
		}

		return result.sort((a, b) => a.startMin - b.startMin);
	}, [intervals, dragState]);

	useEffect(() => {
		if (pendingStartMin === null) {
			return;
		}
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setPendingStartMin(null);
				setHoverMinute(null);
			}
		};
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [pendingStartMin]);

	const clientXToMinute = (clientX: number): number | null => {
		if (!trackRef.current) {
			return null;
		}
		const rect = trackRef.current.getBoundingClientRect();
		if (rect.width <= 0) {
			return null;
		}
		const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
		return Math.round(ratio * DAY_END_MINUTES);
	};

	const isMinuteOccupied = (minute: number): boolean =>
		segments.some((seg) => minute >= seg.startMin && minute <= seg.endMin);

	const appendInterval = (start: string, end: string) => {
		if (onCreateInterval) {
			onCreateInterval(start, end);
		}
		if (!onChange) {
			return;
		}
		const newInterval: WorkInterval = {
			id: createIntervalId(),
			start,
			end,
		};
		const nextIntervals = [...intervals, newInterval].sort((a, b) => {
			const aMin = parseTimeToMinutes(a.start) ?? 0;
			const bMin = parseTimeToMinutes(b.start) ?? 0;
			return aMin - bMin;
		});
		onChange(nextIntervals);
	};

	const handleTrackClick = (event: MouseEvent<HTMLDivElement>) => {
		if (!isEditMode || dragState) {
			return;
		}

		const clickedMinute = clientXToMinute(event.clientX);
		if (clickedMinute === null) {
			return;
		}

		if (pendingStartMin === null) {
			if (isMinuteOccupied(clickedMinute)) {
				return;
			}
			setPendingStartMin(clickedMinute);
			setHoverMinute(clickedMinute);
			return;
		}

		const gap = getFreeGapBounds(segments, pendingStartMin);
		const clampedEnd = clamp(clickedMinute, gap.minBound, gap.maxBound);

		if (clampedEnd === pendingStartMin) {
			setPendingStartMin(null);
			setHoverMinute(null);
			return;
		}

		const startMin = Math.min(pendingStartMin, clampedEnd);
		const endMin = Math.max(pendingStartMin, clampedEnd);

		appendInterval(formatMinutesToTime(startMin), formatMinutesToTime(endMin));
		setPendingStartMin(null);
		setHoverMinute(null);
	};

	const handleTrackPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		if (!isEditMode || pendingStartMin === null || dragState) {
			return;
		}
		const minute = clientXToMinute(event.clientX);
		if (minute !== null) {
			const gap = getFreeGapBounds(segments, pendingStartMin);
			setHoverMinute(clamp(minute, gap.minBound, gap.maxBound));
		}
	};

	const handleThumbPointerDown = (
		event: PointerEvent<HTMLButtonElement>,
		id: string,
		edge: DragEdge,
		currentMin: number
	) => {
		event.stopPropagation();
		if (!isEditMode || event.button !== 0) {
			return;
		}

		const bounds = getEdgeBounds(segments, id, edge);
		if (!bounds) {
			return;
		}

		setPendingStartMin(null);
		setHoverMinute(null);
		event.currentTarget.setPointerCapture(event.pointerId);
		setDragState({
			id,
			edge,
			minBound: bounds.minBound,
			maxBound: bounds.maxBound,
			initialMin: currentMin,
			currentMin,
			startClientX: event.clientX,
			hasDragged: false,
		});
	};

	const handleThumbPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
		if (!dragState) {
			return;
		}
		event.stopPropagation();

		const movedEnough =
			dragState.hasDragged ||
			Math.abs(event.clientX - dragState.startClientX) >= DRAG_THRESHOLD_PX;
		if (!movedEnough) {
			return;
		}

		const minute = clientXToMinute(event.clientX);
		if (minute === null) {
			return;
		}

		const clampedMin = clamp(minute, dragState.minBound, dragState.maxBound);
		setDragState((prev) =>
			prev ? { ...prev, currentMin: clampedMin, hasDragged: true } : null
		);
	};

	const handleThumbPointerUp = (event: PointerEvent<HTMLButtonElement>) => {
		event.stopPropagation();
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}

		if (dragState) {
			const targetInterval = intervals.find((item) => item.id === dragState.id);
			if (targetInterval) {
				if (!dragState.hasDragged) {
					setEditingInterval(targetInterval);
				} else if (dragState.currentMin !== dragState.initialMin) {
					const formattedTime = formatMinutesToTime(dragState.currentMin);
					const updatedInterval =
						dragState.edge === "start"
							? { ...targetInterval, start: formattedTime }
							: { ...targetInterval, end: formattedTime };
					handleSaveEditedInterval(updatedInterval);
				}
			}
		}

		setDragState(null);
	};

	const handleSaveEditedInterval = (updatedInterval: WorkInterval) => {
		if (onUpdateInterval) {
			onUpdateInterval(updatedInterval);
		}
		if (!onChange) {
			return;
		}
		const nextIntervals = intervals
			.map((item) => (item.id === updatedInterval.id ? updatedInterval : item))
			.sort((a, b) => {
				const aMin = parseTimeToMinutes(a.start) ?? 0;
				const bMin = parseTimeToMinutes(b.start) ?? 0;
				return aMin - bMin;
			});
		onChange(nextIntervals);
	};

	const handleDeleteInterval = (interval: WorkInterval) => {
		if (onDeleteInterval) {
			onDeleteInterval(interval);
		}
		if (!onChange) {
			return;
		}
		onChange(intervals.filter((item) => item.id !== interval.id));
	};

	const pendingPreview = useMemo(() => {
		if (pendingStartMin === null) {
			return null;
		}
		const targetMin = hoverMinute ?? pendingStartMin;
		const startMin = Math.min(pendingStartMin, targetMin);
		const endMin = Math.max(pendingStartMin, targetMin);
		const durationMin = endMin - startMin;

		return {
			startPercent: toPercent(startMin),
			widthPercent: toPercent(endMin) - toPercent(startMin),
			pendingPercent: toPercent(pendingStartMin),
			targetPercent: toPercent(targetMin),
			hasRange: durationMin > 0,
			badgeText:
				durationMin > 0
					? `${formatMinutesToTime(startMin)} – ${formatMinutesToTime(endMin)} (${formatDuration(durationMin)})`
					: `${formatMinutesToTime(pendingStartMin)} • clique no término`,
		};
	}, [pendingStartMin, hoverMinute]);

	return (
		<Box className={className ? `${styles.root} ${className}` : styles.root}>
			<Box
				className={
					isEditMode
						? `${styles.trackHitArea} ${styles.trackHitAreaEditable}`
						: styles.trackHitArea
				}
				onClick={handleTrackClick}
				onPointerMove={handleTrackPointerMove}
				onPointerLeave={() => {
					if (pendingStartMin !== null) {
						setHoverMinute(pendingStartMin);
					}
				}}
			>
				<Box
					ref={trackRef}
					className={styles.track}
					role="region"
					aria-label="Linha do tempo de trabalho"
				>
					{AXIS_TICKS.filter((tick) => tick.align === "middle").map((tick) => (
						<span
							key={tick.label}
							className={styles.gridLine}
							style={{ left: `${toPercent(tick.minutes)}%` }}
							aria-hidden="true"
						/>
					))}

					{pendingPreview ? (
						<>
							{pendingPreview.hasRange ? (
								<span
									className={styles.previewBar}
									style={{
										left: `${pendingPreview.startPercent}%`,
										width: `${pendingPreview.widthPercent}%`,
									}}
									aria-hidden="true"
								/>
							) : null}

							<button
								type="button"
								className={styles.pendingThumb}
								style={{ left: `${pendingPreview.pendingPercent}%` }}
								aria-label="Cancelar novo intervalo"
								onClick={(e) => {
									e.stopPropagation();
									setPendingStartMin(null);
									setHoverMinute(null);
								}}
							>
								<span className={styles.dragBadge}>{pendingPreview.badgeText}</span>
							</button>

							{pendingPreview.hasRange ? (
								<span
									className={styles.previewEndThumb}
									style={{ left: `${pendingPreview.targetPercent}%` }}
									aria-hidden="true"
								/>
							) : null}
						</>
					) : null}

					{segments.map(
						({
							interval,
							startMin,
							endMin,
							durationMinutes,
							durationText,
							leftPercent,
							rightPercent,
							widthPercent,
						}) => {
							const accentVars: CSSProperties & {
								"--segment-accent"?: string;
								"--segment-accent-hover"?: string;
							} = {};

							if (interval.color) {
								accentVars["--segment-accent"] = interval.color;
								accentVars["--segment-accent-hover"] =
									`color-mix(in srgb, ${interval.color} 85%, black)`;
							}

							const hoverInfo: IntervalHoverInfo = {
								interval,
								durationMinutes,
								durationText,
							};

							const renderThumb = (
								edge: DragEdge,
								positionPercent: number,
								minVal: number
							) => {
								const isDraggingThis =
									dragState?.id === interval.id && dragState.edge === edge;
								const isHoveredThis =
									hoveredThumb?.id === interval.id && hoveredThumb.edge === edge;
								const showTimeBadge =
									pendingStartMin === null &&
									(isDraggingThis || (!dragState && isHoveredThis));
								const edgeTime = edge === "start" ? interval.start : interval.end;
								const edgeTitle =
									edge === "start" ? "Horário de início" : "Horário de término";

								const timeBadge = showTimeBadge ? (
									<span
										className={`${styles.dragBadge} ${styles.thumbTimeBadge}`}
										style={{ left: `${positionPercent}%` }}
										aria-hidden="true"
									>
										{edgeTime}
									</span>
								) : null;

								if (!isEditMode) {
									return (
										<Box key={`${interval.id}-${edge}`} component="span">
											<span
												className={styles.thumb}
												style={{
													...accentVars,
													left: `${positionPercent}%`,
												}}
												aria-hidden="true"
												onPointerEnter={() =>
													setHoveredThumb({ id: interval.id, edge })
												}
												onPointerLeave={() =>
													setHoveredThumb((current) =>
														current?.id === interval.id &&
														current.edge === edge
															? null
															: current
													)
												}
											/>
											{timeBadge}
										</Box>
									);
								}

								return (
									<Box key={`${interval.id}-${edge}`} component="span">
										<UnstyledButton
											type="button"
											className={[
												styles.thumb,
												styles.thumbEditable,
												isDraggingThis && dragState.hasDragged
													? styles.thumbDragging
													: "",
											]
												.filter(Boolean)
												.join(" ")}
											style={{
												...accentVars,
												left: `${positionPercent}%`,
											}}
											aria-label={`${edgeTitle}: ${edgeTime} — clique para editar ou arraste`}
											onPointerEnter={() =>
												setHoveredThumb({ id: interval.id, edge })
											}
											onPointerLeave={() =>
												setHoveredThumb((current) =>
													current?.id === interval.id &&
													current.edge === edge
														? null
														: current
												)
											}
											onClick={(e) => {
												e.stopPropagation();
												if (e.detail === 0) {
													setEditingInterval(interval);
												}
											}}
											onPointerDown={(e) =>
												handleThumbPointerDown(e, interval.id, edge, minVal)
											}
											onPointerMove={
												isDraggingThis ? handleThumbPointerMove : undefined
											}
											onPointerUp={
												isDraggingThis ? handleThumbPointerUp : undefined
											}
											onPointerCancel={
												isDraggingThis ? handleThumbPointerUp : undefined
											}
										/>
										{timeBadge}
									</Box>
								);
							};

							return (
								<Box key={interval.id} component="span">
									<HoverCard
										shadow="md"
										position="top"
										withArrow
										openDelay={120}
										closeDelay={120}
										withinPortal
										disabled={
											Boolean(dragState) ||
											Boolean(hoveredThumb) ||
											pendingStartMin !== null
										}
									>
										<HoverCard.Target>
											<UnstyledButton
												type="button"
												className={
													isEditMode
														? `${styles.segmentBar} ${styles.segmentInteractive}`
														: styles.segmentBar
												}
												style={{
													...accentVars,
													left: `${leftPercent}%`,
													width: `${widthPercent}%`,
												}}
												aria-label={
													isEditMode
														? `${interval.start} – ${interval.end} (${durationText}) — clique para editar`
														: `${interval.start} – ${interval.end} (${durationText})`
												}
												onClick={(e) => {
													if (pendingStartMin !== null) {
														return;
													}
													e.stopPropagation();
													if (isEditMode) {
														setEditingInterval(interval);
													}
												}}
											/>
										</HoverCard.Target>
										<HoverCard.Dropdown
											className={styles.hoverCardDropdown}
											onClick={(e) => e.stopPropagation()}
										>
											{renderIntervalHoverCard ? (
												renderIntervalHoverCard(hoverInfo)
											) : (
												<Stack gap={2}>
													<Text size="xs" fw={700}>
														{interval.start} – {interval.end}
													</Text>
													<Text size="xs" c="dimmed">
														Duração: {durationText} ({durationMinutes}{" "}
														min)
													</Text>
												</Stack>
											)}
										</HoverCard.Dropdown>
									</HoverCard>

									{renderThumb("start", leftPercent, startMin)}
									{renderThumb("end", rightPercent, endMin)}
								</Box>
							);
						}
					)}
				</Box>
			</Box>

			<Box className={styles.axis} aria-hidden="true">
				{AXIS_TICKS.map((tick) => {
					if (tick.align === "start") {
						return (
							<span
								key={tick.label}
								className={`${styles.tickLabel} ${styles.tickStart}`}
							>
								{tick.label}
							</span>
						);
					}
					if (tick.align === "end") {
						return (
							<span
								key={tick.label}
								className={`${styles.tickLabel} ${styles.tickEnd}`}
							>
								{tick.label}
							</span>
						);
					}
					return (
						<span
							key={tick.label}
							className={`${styles.tickLabel} ${styles.tickMiddle}`}
							style={{ left: `${toPercent(tick.minutes)}%` }}
						>
							{tick.label}
						</span>
					);
				})}
			</Box>

			{/* Modal único de edição/remoção aberto ao clicar em qualquer ponto ou barra do intervalo */}
			<ModalEditTimeEntry
				opened={Boolean(editingInterval)}
				onClose={() => setEditingInterval(null)}
				interval={editingInterval}
				existingIntervals={intervals}
				onSave={handleSaveEditedInterval}
				onDelete={handleDeleteInterval}
			/>
		</Box>
	);
}
