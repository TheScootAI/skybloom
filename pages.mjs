import { cp, rm, writeFile } from "node:fs/promises";
await rm("docs/assets", { recursive: true, force: true });
await cp("dist/client", "docs", { recursive: true });
await writeFile("docs/.nojekyll", "");
