import { z } from 'zod';
export const expoPushToken = z.string().regex(/^(?:Expo|Exponent)PushToken\[[A-Za-z0-9_-]{10,200}\]$/, 'Use a valid Expo push token.');
export const registerPushSchema = z.object({ expoPushToken, platform: z.enum(['android', 'ios']), projectId: z.string().uuid(), registrationId: z.string().min(16).max(80).regex(/^[A-Za-z0-9_-]+$/).optional() }).strict();
export const revokePushSchema = z.object({ expoPushToken: expoPushToken.optional() }).strict();
