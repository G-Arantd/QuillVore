import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "@/layout/AppShell/AppShell";
import { Home } from "@/pages/Home/Home";
import { ScheduleDetails } from "@/pages/ScheduleDetails/ScheduleDetails";
import { PATHS } from "@/routes/paths";

export function AppRoutes() {
	return (
		<BrowserRouter>
			<Routes>
				<Route element={<AppShell />}>
					<Route path={PATHS.ROOT} element={<Home />} />
					<Route path={PATHS.SCHEDULE_DETAILS} element={<ScheduleDetails />} />
				</Route>
			</Routes>
		</BrowserRouter>
	);
}
