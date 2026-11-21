export const APP_NAME = "Candor";
export const APP_TAGLINE = "Realistic mock interviews for the job you actually want. Free, for everyone.";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const LIMITS = {
  interviewsPerDay: Number(process.env.LIMIT_INTERVIEWS_PER_DAY ?? 5),
  turnsPerMinute: Number(process.env.LIMIT_TURNS_PER_MINUTE ?? 6),
  uploadsPerDay: Number(process.env.LIMIT_UPLOADS_PER_DAY ?? 10),
};
