import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Screens and actions reach data through `requireSession()`, which only opens one person's closet.
  {
    files: ["src/app/**", "src/components/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [{ group: ["@/lib/db", "@/lib/db/*"], message: "Use the closet from requireSession() instead." }],
          paths: [
            { name: "@/lib/closet", importNames: ["closetOf"], message: "Use requireSession() instead." },
            { name: "@/lib/monitor", importNames: ["overview"], message: "Use requireAdmin() instead." },
          ],
        },
      ],
    },
  },
  // pm2 only reads CommonJS.
  { files: ["**/*.cjs"], rules: { "@typescript-eslint/no-require-imports": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
