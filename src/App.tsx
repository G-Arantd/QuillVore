import { useEffect } from "react";
import { AppRoutes } from "@/routes/AppRoutes";

export default function App() {
	useEffect(() => {
		const disableContextMenu = (event: MouseEvent) => {
			event.preventDefault();
		};

		document.addEventListener("contextmenu", disableContextMenu);
		return () => {
			document.removeEventListener("contextmenu", disableContextMenu);
		};
	}, []);

	return <AppRoutes />;
}
