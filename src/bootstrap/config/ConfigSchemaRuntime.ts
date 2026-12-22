import { z } from "zod";

export const SchemaRuntimeConfig = z.object({
    integrations: z.object({
        golfcoursesApi: z.object({
            api: z.url({ protocol: /^https?$/ }),
        }),
        googleMaps: z.object({
            apiKey: z.string().trim().min(1),
        }).optional(),
    }),
});

export type SchemaRuntimeConfig = z.infer<typeof SchemaRuntimeConfig>;

export function parseRuntimeConfig(input: unknown): SchemaRuntimeConfig {
    const result = SchemaRuntimeConfig.safeParse(input);
    if (!result.success) {
        const details = result.error.issues
            .map(issue => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
            .join("; ");
        throw new Error(`Invalid golf course finder runtime config: ${details}`);
    }
    return result.data;
}
