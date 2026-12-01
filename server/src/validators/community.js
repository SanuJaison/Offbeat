import { z } from 'zod';
import { objectId } from './spots.js';
import { pageSchema } from './posts.js';
import { preferenceDefaults } from '../models/Notification.js';

const collectionFields = { title: z.string().trim().min(2).max(80), description: z.string().trim().max(500), visibility: z.enum(['private', 'public']) };
export const createCollectionSchema = z.object({ ...collectionFields, description: collectionFields.description.default(''), visibility: collectionFields.visibility.default('private') }).strict();
export const updateCollectionSchema = z.object(collectionFields).partial().strict().refine((input) => Object.keys(input).length > 0, 'Choose something to update.');
export const collectionListSchema = pageSchema.extend({ q: z.string().trim().max(100).optional(), postId: objectId.optional(), spotId: objectId.optional(), discover: z.enum(['true', 'false']).optional() });
export const collectionPostSchema = z.object({ postId: objectId }).strict();
export const collectionSpotSchema = z.object({ spotId: objectId }).strict();
export const conversationSchema = z.object({ participantId: objectId }).strict();
export const messageSchema = z.object({ content: z.string().trim().max(3000).optional(), sharedPostId: objectId.optional(), sharedSpotId: objectId.optional(), clientMessageId: z.string().min(16).max(80).regex(/^[a-zA-Z0-9_-]+$/) }).strict()
  .refine((input) => Boolean(input.content || input.sharedPostId || input.sharedSpotId), 'Write a message or choose something to share.')
  .refine((input) => !(input.sharedPostId && input.sharedSpotId), 'Share one story or place at a time.');
export const readConversationSchema = z.object({ lastReadMessageId: objectId }).strict();
export const preferencesSchema = z.object(Object.fromEntries(Object.keys(preferenceDefaults).map((key) => [key, z.boolean().optional()]))).strict().refine((input) => Object.keys(input).length > 0, 'Choose a preference to update.');
