import { createApp } from "./app";
import { env } from "./src/config/env";

const app = createApp();

app.listen(env.port, () => {
  console.log(`API listening on ${env.port}`);
});
