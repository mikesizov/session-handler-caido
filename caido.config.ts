import { defineConfig } from "@caido-community/dev";

export default defineConfig({
  id: "session-handler-caido",
  name: "Session Handler",
  description: "Periodically fetches an access token and injects it as Authorization: Bearer <token>",
  version: "0.1.0",
  author: { name: "Your Name" },
  plugins: [
    {
      kind: "backend",
      id: "session-backend",
      name: "Session Handler Backend",
      root: "packages/backend",
    },
  ],
});
