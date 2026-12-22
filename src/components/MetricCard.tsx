import { Box, Card, Group, RingProgress, Text } from "@mantine/core";

export function MetricCard() {
	return (
		<Card padding="xs" w="100%" withBorder orientation="horizontal">
			<Card.Section flex="1" inheritPadding px="md">
				<Text fz="h4">Progresso da Meta</Text>
				<Group align="center">
					<Box mt="xs">
						<Text fz="sm" c="dimmed">
							Meta
						</Text>
						<Text fz="md">1887</Text>
					</Box>
					<Box mt="xs">
						<Text fz="sm" c="dimmed">
							Realizado
						</Text>
						<Text fz="md">1887</Text>
					</Box>
					<Box mt="xs">
						<Text fz="sm" c="dimmed">
							Saldo
						</Text>
						<Text fz="md">1887</Text>
					</Box>
				</Group>
			</Card.Section>
			<Card.Section inheritPadding px="xs">
				<RingProgress
					roundCaps
					thickness={3}
					size={125}
					sections={[{ value: (10 / 100) * 100, color: "violet" }]}
					label={
						<div>
							<Text ta="center" fz="md">
								{((10 / 100) * 100).toFixed(0)}%
							</Text>
						</div>
					}
				/>
			</Card.Section>
		</Card>
	);
}

{
	/* <Flex direction="column" w="400px" h="100%" p="md" style={{ flexShrink: 0, overflowY: "auto" }}>
	<Flex direction="row" align="center">
		<Flex flex="1">
			<Badge size="md">Métricas:</Badge>
		</Flex>
		<Flex align="center">
			<Text size="sm">Unidade das métricas:</Text>
			<SegmentedControl
				size="xs"
				value={teste}
				onChange={setTeste}
				data={[
					{ label: "Minutos", value: "minutes" },
					{ label: "Horas", value: "hours" },
				]}
			/>
		</Flex>
	</Flex>
	<Flex direction="column" align="center" w="100%" h="100%" gap="md">
		<MetricCard />
	</Flex>
</Flex>; */
}
