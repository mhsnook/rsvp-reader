import { defineConfig } from '@scenetest/scenes'

export default defineConfig({
	baseUrl: process.env.SCENETEST_BASE_URL ?? 'http://localhost:5173',
	timeout: 30000,
	actionTimeout: 5000,
})
