import { z } from "zod";

export const registrationSchema = z.object({
  firstname: z.string().min(1, "First name is required"),
  lastname: z.string().min(1, "Last name is required"),
  middlename: z.string(),
  days: z.string().optional(),
  months: z.string().optional(),
  years: z.string().optional(),
  age: z.string().optional(),
  ageType: z.enum(['years', 'months', 'days', 'hours']).optional(),
  gender: z.string().min(1, "Gender is required"),
  occupation: z.string(),
  mobile: z.union([
    z.string().min(10, "Mobile number must be 10 digits"),
    z.string().length(0, "Mobile must be empty or 10 digits")
  ]).optional(),
  whatAppcontact: z.string(),
  email: z.union([
    z.string().email("Invalid email address"),
    z.string().length(0, "Email must be empty or a valid email address")
  ]).optional(),
  contactBelongsTo: z.enum(['self', 'relative', 'friend', 'other'], {
    required_error: "Please select who this contact belongs to",
  })
}).refine(
  (data) => {
    const dobFilled = !!data.days && !!data.months && !!data.years;
    const ageFilled = !!data.age && !!data.ageType;
    return dobFilled || ageFilled;
  },
  {
    message: "Either Date of Birth (day, month, year) or Age and Age Type must be filled.",
    path: ["days"]
  }
).refine(
  (data) => {
    // If DOB is filled, validate their ranges
    if (data.days && data.months && data.years) {
      const day = parseInt(data.days);
      const month = parseInt(data.months);
      const year = parseInt(data.years);
      if (!(day >= 1 && day <= 31)) return false;
      if (!(month >= 1 && month <= 12)) return false;
      if (!(year >= 1900 && year <= new Date().getFullYear())) return false;
    }
    return true;
  },
  {
    message: "Invalid date of birth.",
    path: ["days"]
  }
);

export type RegistrationData = z.infer<typeof registrationSchema>;