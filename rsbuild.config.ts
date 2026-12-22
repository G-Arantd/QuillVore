import process from "node:process";
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
	plugins: [pluginReact()],
	resolve: {
		alias: {
			"@": "./src",
		},
	},
	server: {
		port: 1420,
		strictPort: true,
		host: host || undefined,
	},
	html: {
		title: "QuillVore",
	},
});
