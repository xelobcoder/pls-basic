import * as z from "zod"

export type PlanType = "input" | "textReference" | "options" | "plain" | "limits" | "fetalBiometry" | "greaterLess" | "greaterLessEqualTo" | "time" | "ultrasoundFields" | "datetime" | "date"

export const parameterSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    value: z.string().optional(),
    hasUnits: z.boolean().default(false),
    units: z.string().optional(),
    plan: z.enum(["input", "textReference", "options", "plain", "limits", "fetalBiometry", "greaterLess", "greaterLessEqualTo", "time", "ultrasoundFields", "datetime", "date"]).default("input"),
    plain: z.string().optional(),
    ordering: z.number().int().min(0),
    textReference: z.string().optional(),
    upperLimit: z.string().optional(),
    lowerLimit: z.string().optional(),
    upperLimitMale: z.string().optional(),
    lowerLimitMale: z.string().optional(),
    upperLimitFemale: z.string().optional(),
    lowerLimitFemale: z.string().optional(),
    upperLimitChildren: z.string().optional(),
    lowerLimitChildren: z.string().optional(),
    upperLimitNeonates: z.string().optional(),
    lowerLimitNeonates: z.string().optional(),
    underCategory: z.boolean().default(false),
    categoryId: z.number().optional(),
    options: z.string().optional(),
    testId: z.string().optional(),
    id: z.number().optional(),
})

export type ParameterFormValues = z.infer<typeof parameterSchema>