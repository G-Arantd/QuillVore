import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/notifications/styles.css";
import "./index.css";
import "dayjs/locale/pt-br";

import { MantineProvider } from "@mantine/core";
import { DatesProvider } from "@mantine/dates";
import { Notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { theme } from "./theme";

dayjs.extend(customParseFormat);

const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			retry: false,
			refetchOnWindowFocus: false,
		},
	},
});

const rootEl = document.getElementById("root");
if (rootEl) {
	const root = createRoot(rootEl);
	root.render(
		<StrictMode>
			<QueryClientProvider client={queryClient}>
				<MantineProvider theme={theme} defaultColorScheme="auto" deduplicateInlineStyles>
					<DatesProvider settings={{ locale: "pt-br", firstDayOfWeek: 0 }}>
						<Notifications position="top-right" />
						<App />
					</DatesProvider>
				</MantineProvider>
			</QueryClientProvider>
		</StrictMode>
	);
}
