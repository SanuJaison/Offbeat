import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env, mediaConfigured } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { cloudinary, validateImage } from '../src/services/media.js';
import { normalizeSpotName } from '../src/services/spots.js';
import { User } from '../src/models/User.js';
import { Spot, SpotNameLock } from '../src/models/Spot.js';
import { Post } from '../src/models/Post.js';
import { MediaAsset } from '../src/models/MediaAsset.js';
import { Follow, Interaction } from '../src/models/Social.js';
import { Comment } from '../src/models/Comment.js';
import { ReputationEvent } from '../src/models/ReputationEvent.js';
import { batch, makeStarterPlan, recordId } from './starter/plan.mjs';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const directory = path.join(workspace, 'artifacts/starter');
const apply = process.argv.includes('--apply');
if (process.argv.slice(2).some((argument) => !['--apply', '--plan-only'].includes(argument))) throw new Error('Use --plan-only, no argument for a read-only database check, or --apply.');
if (env.databaseName !== 'offbeat_fresh') throw new Error('This starter batch is restricted to the Offbeat rebuilt database.');
const readJson = async (name) => JSON.parse(await fs.readFile(path.join(directory, name), 'utf8'));
await fs.mkdir(directory, { recursive: true });
let plan;
try { plan = await readJson('community-plan.json'); }
catch (error) {
  if (error.code !== 'ENOENT') throw error;
  plan = makeStarterPlan(await readJson('places.json'), await readJson('portraits/manifest.json'));
  plan.spots.forEach((spot) => { spot.normalizedName = normalizeSpotName(spot.name); });
  await fs.writeFile(path.join(directory, 'community-plan.json'), JSON.stringify(plan, null, 2));
}
if (plan.batch !== batch || plan.users.length !== 150 || plan.spots.length < 60) throw new Error('Unexpected starter plan.');
const counts = Object.fromEntries(['users', 'spots', 'posts', 'follows', 'interactions', 'comments', 'events'].map((key) => [key, plan[key].length]));
for (const records of [plan.users, plan.spots, plan.posts, plan.follows, plan.interactions, plan.comments, plan.events]) {
  if (new Set(records.map((record) => record._id)).size !== records.length) throw new Error('Duplicate identifier in starter plan.');
}
if (new Set(plan.users.map((user) => user.username)).size !== 150 || plan.users.some((user) => /demo|test|placeholder/i.test(`${user.username} ${user.displayName} ${user.bio}`))) throw new Error('Starter profile naming validation failed.');
console.log(JSON.stringify({ mode: apply ? 'apply' : 'read-only', batch, counts, IndiaSpots: plan.spots.filter((spot) => spot.country === 'India').length, ranks: plan.users.reduce((result, user) => ({ ...result, [user.rank]: (result[user.rank] || 0) + 1 }), {}) }));
if (process.argv.includes('--plan-only')) process.exit(0);

let stage = 'read-only database preflight';
try {
  await connectDatabase();
  const ledger = mongoose.connection.collection('starterbatches');
  const completed = await ledger.findOne({ _id: batch });
  if (completed) {
    console.log(JSON.stringify({ alreadyApplied: true, batch, counts: completed.counts }));
    await disconnectDatabase(); process.exit(0);
  }
  const [usernameConflict, spotConflict, partialUsers, realUserIds] = await Promise.all([
    User.countDocuments({ username: { $in: plan.users.map((user) => user.username) } }),
    Spot.countDocuments({ normalizedName: { $in: plan.spots.map((spot) => spot.normalizedName) }, status: 'active' }),
    User.countDocuments({ seedBatch: batch }), User.find({}).select('_id').lean(),
  ]);
  if (usernameConflict || spotConflict || partialUsers) throw new Error('Conflicting existing records require review; nothing was changed.');
  console.log(JSON.stringify({ existingUsersPreserved: realUserIds.length, noNameConflicts: true }));
  if (!apply) { await disconnectDatabase(); process.exit(0); }
  if (!mediaConfigured) throw new Error('Cloudinary must be configured before applying starter content.');

  stage = 'preparing licensed place photographs';
  await fs.mkdir(path.join(directory, 'place-photos'), { recursive: true });
  const photoPaths = [];
  for (let index = 0; index < plan.spots.length; index++) {
    const spot = plan.spots[index]; const local = path.join(directory, 'place-photos', `${index}.image`);
    let buffer;
    try { buffer = await fs.readFile(local); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const uri = new URL(spot.imageUrl);
      if (uri.protocol !== 'https:' || !['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(uri.hostname)) throw new Error('Unexpected source photograph host.');
      const response = await fetch(uri, { headers: { 'User-Agent': 'OffbeatStarterContent/1.0 (https://github.com/SanuJaison/Offbeat)' }, signal: AbortSignal.timeout(45000) });
      if (!response.ok) throw new Error(`Place photograph ${index} is unavailable.`);
      const reader = response.body.getReader(); const chunks = []; let size = 0;
      while (true) { const item = await reader.read(); if (item.done) break; size += item.value.length; if (size > 5 * 1024 * 1024) { await reader.cancel(); throw new Error('Source photograph exceeds the upload limit.'); } chunks.push(item.value); }
      buffer = Buffer.concat(chunks); validateImage(buffer); await fs.writeFile(local, buffer);
    }
    validateImage(buffer); photoPaths.push(local);
  }
  stage = 'uploading starter media';
  let uploaded = {};
  try { uploaded = await readJson('cloudinary-checkpoint.json'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const checkpoint = () => fs.writeFile(path.join(directory, 'cloudinary-checkpoint.json'), JSON.stringify(uploaded, null, 2));
  const uploadTasks = [
    ...plan.users.map((user) => ({ key: `avatar:${user._id}`, file: user.portrait.path, publicId: `offbeat/fresh/avatars/starter-${user._id}`, avatar: true, expectedHash: user.portrait.sha256 })),
    ...plan.posts.map((post) => ({ key: `photo:${post._id}`, file: photoPaths[post.spotIndex], publicId: `offbeat/fresh/photos/starter-${post._id}`, avatar: false })),
  ];
  function validateUploaded(task, media, sourceHash) {
    let uri;
    try { uri = new URL(media.url); } catch { throw new Error('Invalid cached media URL.'); }
    const expectedPath = `/${env.cloudinary.cloud_name}/image/upload/`;
    if (media.publicId !== task.publicId || uri.protocol !== 'https:' || uri.hostname !== 'res.cloudinary.com' || uri.username || uri.password || uri.search || uri.hash ||
        !uri.pathname.startsWith(expectedPath) || !['webp', 'jpg', 'jpeg', 'png'].some((extension) => uri.pathname.endsWith(`/${task.publicId}.${extension}`)) ||
        !Number.isFinite(media.width) || media.width <= 0 || !Number.isFinite(media.height) || media.height <= 0 || media.sourceHash !== sourceHash) {
      throw new Error('Cached media does not match its exact owner, cloud and source.');
    }
  }
  for (let index = 0; index < uploadTasks.length; index += 3) {
    await Promise.all(uploadTasks.slice(index, index + 3).map(async (task) => {
      const resolved = path.resolve(task.file);
      if (!resolved.startsWith(`${path.resolve(directory)}${path.sep}`)) throw new Error('Starter media must stay in the workspace starter directory.');
      const buffer = await fs.readFile(resolved); const format = validateImage(buffer);
      const sourceHash = createHash('sha256').update(buffer).digest('hex');
      if (task.expectedHash && sourceHash !== task.expectedHash) throw new Error('Portrait differs from its source manifest.');
      if (uploaded[task.key]) { validateUploaded(task, uploaded[task.key], sourceHash); return; }
      const result = await cloudinary.uploader.upload(`data:${format === 'jpg' ? 'image/jpeg' : `image/${format}`};base64,${buffer.toString('base64')}`, {
        resource_type: 'image', public_id: task.publicId, overwrite: false, allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
        transformation: [{ width: task.avatar ? 320 : 1200, height: task.avatar ? 320 : 1200, crop: 'limit' }, { quality: 'auto', fetch_format: 'webp' }], timeout: 60000,
      });
      if (result.public_id !== task.publicId || !result.secure_url?.startsWith('https://res.cloudinary.com/')) throw new Error('Unexpected uploaded media reference.');
      const media = { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height, sourceHash };
      validateUploaded(task, media, sourceHash); uploaded[task.key] = media;
    }));
    await checkpoint();
    if (index % 30 === 0 || index + 3 >= uploadTasks.length) console.log(`Starter media ${Math.min(index + 3, uploadTasks.length)}/${uploadTasks.length}`);
  }

  stage = 'validating linked records';
  // No password is retained, and seedBatch independently prevents authentication.
  const passwordHash = await bcrypt.hash(randomBytes(64).toString('hex'), 12);
  const users = plan.users.map((user) => ({ ...user, passwordHash, avatar: uploaded[`avatar:${user._id}`] }));
  const assets = plan.posts.map((post) => ({ _id: recordId('asset', post._id), owner: post.author, ...uploaded[`photo:${post._id}`], state: 'ready', attachedSpot: post.type === 'spot' ? post.spot : null, attachedPost: post._id, credit: plan.spots[post.spotIndex].credit, createdAt: post.createdAt }));
  const posts = plan.posts.map((post, index) => ({ ...post, media: [{ asset: assets[index]._id, url: assets[index].url, width: assets[index].width, height: assets[index].height, credit: assets[index].credit }] }));
  const spots = plan.spots.map((spot) => { const post = posts.find((entry) => entry.spot === spot._id && entry.type === 'spot'); return { ...spot, photos: post.media }; });
  const tables = [[User, users], [Spot, spots], [Post, posts], [MediaAsset, assets], [Follow, plan.follows], [Interaction, plan.interactions], [Comment, plan.comments], [ReputationEvent, plan.events]];
  for (const [Model, records] of tables) for (const record of records) await new Model(record).validate();
  await Promise.all([...tables.map(([Model]) => Model.init()), SpotNameLock.init()]);
  await SpotNameLock.bulkWrite(spots.map((spot) => ({ updateOne: { filter: { _id: spot.normalizedName }, update: { $setOnInsert: { revision: 0 } }, upsert: true } })), { ordered: true });
  stage = 'applying one atomic starter batch';
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      if (await ledger.findOne({ _id: batch }, { session })) throw new Error('This starter batch has already been applied.');
      for (const name of [...new Set(spots.map((spot) => spot.normalizedName))].sort()) await SpotNameLock.updateOne({ _id: name }, { $inc: { revision: 1 } }, { session });
      if (await Spot.exists({ normalizedName: { $in: spots.map((spot) => spot.normalizedName) }, status: 'active' }).session(session)) throw new Error('A matching place was added while preparing media; nothing was inserted.');
      for (const [Model, records] of tables) await Model.insertMany(records, { session, ordered: true });
      await ledger.insertOne({ _id: batch, createdAt: new Date(), counts: { ...counts, media: assets.length }, source: 'Fictional starter profiles; synthetic portraits and credited real-place photographs' }, { session });
    });
  } finally { await session.endSession(); }
  stage = 'verifying inserted records';
  const verification = {};
  for (const [Model, records] of tables) {
    const found = await Model.countDocuments({ _id: { $in: records.map((record) => record._id) } });
    if (found !== records.length) throw new Error(`Starter ${Model.modelName} verification failed.`);
    verification[Model.modelName] = found;
  }
  const preserved = await User.countDocuments({ _id: { $in: realUserIds.map((user) => user._id) } });
  if (preserved !== realUserIds.length) throw new Error('Existing user preservation check failed.');
  const result = { batch, inserted: verification, existingUsersPreserved: preserved, confirmedVisitsCreated: 0, externalMessagesSent: 0, completedAt: new Date().toISOString() };
  await fs.writeFile(path.join(directory, 'seed-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} catch (error) {
  console.error(`Starter content stopped during ${stage}. ${error.name || 'Error'}; code ${error.code || error.http_code || 'not_available'}. Existing records were not reset. Checkpoints are retained for a scoped retry.`);
  process.exitCode = 1;
} finally { await disconnectDatabase(); }
