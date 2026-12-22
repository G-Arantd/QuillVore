import { generateColors } from "@mantine/colors-generator";
import { createTheme } from "@mantine/core";

export const theme = createTheme({
	primaryColor: "brand",
	colors: {
		brand: generateColors("#6D5CB9"),
	},
});
