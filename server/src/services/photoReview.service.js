import { env } from '../config/env.js';
import { CATEGORIES } from '../config/placeOptions.js';

/**
 * Zero-shot scene screening for place photos.
 *
 * The rule is context, not "is there a place". A fish on a boat, birds in a
 * wetland or a plate of food at a market are all welcome. Private interiors,
 * screenshots, close-up selfies and indoor pets are not.
 *
 * The model (CLIP) runs locally via Transformers.js, so there is no per-photo
 * API bill and photos are not sent to another service for analysis. It is a
 * strong first pass, not a perfect moderator; reports and human review still
 * belong in the roadmap.
 */

const BLOCK_GROUPS = [
  {
    code: 'private_interior',
    message:
      'This looks like a room at home or a hotel, not a place people visit. Use a photo of the place, the food, or what you did there.',
    labels: [
      'a bedroom, hotel room or hostel dorm',
      'a bathroom or toilet',
      'a kitchen or home dining room',
      'a living room or apartment interior',
    ],
  },
  {
    code: 'screenshot_or_document',
    message: 'Screenshots, documents and receipts cannot be used as place photos.',
    labels: [
      'a screenshot of an app, chat or social media',
      'a document, receipt, ticket or menu',
    ],
  },
  {
    code: 'close_up_selfie',
    message: 'Use a photo of the place or what you did there, not a close-up selfie.',
    labels: [
      'a close-up portrait or selfie of a person',
      'a mirror selfie in a bedroom or bathroom',
    ],
  },
  {
    code: 'pet_at_home',
    message:
      'This looks like a pet indoors. Animals in nature or at the place are welcome; pets at home are not.',
    labels: ['a pet inside a home'],
  },
  {
    code: 'home_aquarium',
    message:
      'This looks like a fish tank at home. Fish at a market, on a boat or in the water are welcome.',
    labels: ['a fish tank or aquarium inside a home'],
  },
];

/**
 * Each welcome label belongs to one scene family. The family lets the API ask
 * "does this look like the category the person picked?" without treating every
 * photo as a generic place photo.
 */
const SCENE_FAMILIES = {
  'a beach, coast, lake or river': { family: 'water', scene: 'a beach or waterfront' },
  'a park, garden, forest, hills or nature trail': {
    family: 'nature',
    scene: 'nature or a park',
  },
  'a cafe, restaurant, bar or bakery': {
    family: 'foodplace',
    scene: 'a cafe, restaurant or bar',
  },
  'a street, market, shop or building exterior': {
    family: 'urban',
    scene: 'a street, market or shop',
  },
  'a temple, mosque, church, fort, palace or monument': {
    family: 'heritage',
    scene: 'a heritage site',
  },
  'a plate of food or a drink at a restaurant or market': {
    family: 'food',
    scene: 'food or drink',
  },
  'a fish, catch, boat, fishing net or harbour': {
    family: 'water',
    scene: 'a boat or the water',
  },
  'a bird or wild animal in nature': { family: 'nature', scene: 'wildlife or nature' },
  'a museum exhibit, artwork or performance': {
    family: 'heritage',
    scene: 'art or an exhibition',
  },
  'people enjoying a place, festival, concert or sport': {
    family: 'people',
    scene: 'people at a place',
  },
  'a scenic view, sunset or city skyline': { family: 'view', scene: 'a scenic view' },
  'a boat ride or water activity': { family: 'water', scene: 'a boat or the water' },
  'a bookshop, library or shelf of books': {
    family: 'bookstore',
    scene: 'a bookshop or library',
  },
  'a bar, club or nightlife scene': { family: 'foodplace', scene: 'a bar or nightlife' },
};

const ALLOW_LABELS = Object.keys(SCENE_FAMILIES);

/**
 * Which scene families make sense for each category. `people` is deliberately
 * neutral: a crowd alone does not prove the photo is the selected category.
 */
const CATEGORY_FAMILIES = {
  beach: ['water', 'nature', 'food', 'view'],
  cafe: ['foodplace', 'food', 'urban'],
  restaurant: ['foodplace', 'food', 'urban'],
  nightlife: ['foodplace', 'food', 'urban'],
  park: ['nature', 'water', 'view', 'food'],
  nature: ['nature', 'water', 'view'],
  viewpoint: ['water', 'nature', 'view', 'urban'],
  market: ['urban', 'foodplace', 'food'],
  heritage: ['heritage', 'urban'],
  temple: ['heritage', 'urban'],
  museum: ['heritage', 'urban'],
  gallery: ['heritage', 'urban'],
  bookstore: ['bookstore', 'urban'],
  other: null,
};

const ALL_LABELS = [...new Set([...BLOCK_GROUPS.flatMap((group) => group.labels), ...ALLOW_LABELS])];

let modulePromise = null;
let classifierPromise = null;
let classifyQueue = Promise.resolve();

function loadModule() {
  if (!modulePromise) modulePromise = import('@huggingface/transformers');
  return modulePromise;
}

async function getClassifier() {
  if (!classifierPromise) {
    classifierPromise = (async () => {
      console.log(`[photo-review] loading ${env.photoReview.model} (first use may download it)…`);
      const { pipeline } = await loadModule();
      const classifier = await pipeline('zero-shot-image-classification', env.photoReview.model);
      console.log('[photo-review] model ready');
      return classifier;
    })().catch((error) => {
      classifierPromise = null;
      throw error;
    });
  }
  return classifierPromise;
}

/** One classification at a time keeps memory predictable on a small server. */
function classify(classifier, image) {
  const run = classifyQueue.then(() => classifier(image, ALL_LABELS));
  classifyQueue = run.catch(() => {});
  return run;
}

export async function reviewPhoto(
  buffer,
  mimeType = 'image/jpeg',
  { category, categoryContext = 'create' } = {},
) {
  if (!env.photoReview.enabled) {
    return { ok: true, skipped: true, reason: 'disabled' };
  }

  try {
    const { RawImage } = await loadModule();
    const classifier = await getClassifier();

    const image = await RawImage.fromBlob(new Blob([buffer], { type: mimeType }));
    const scores = await classify(classifier, image);
    const byLabel = Object.fromEntries(scores.map((item) => [item.label, item.score]));

    const bestBlock = BLOCK_GROUPS.map((group) => ({
      ...group,
      score: group.labels.reduce((total, label) => total + (byLabel[label] ?? 0), 0),
    })).sort((a, b) => b.score - a.score)[0];

    const bestAllow = ALLOW_LABELS.map((label) => ({ label, score: byLabel[label] ?? 0 })).sort(
      (a, b) => b.score - a.score,
    )[0];

    if (
      bestBlock.score >= env.photoReview.blockThreshold &&
      bestBlock.score >= bestAllow.score
    ) {
      console.warn(
        `[photo-review] rejected ${bestBlock.code} (${bestBlock.score.toFixed(2)}) against ${bestAllow.label} (${bestAllow.score.toFixed(2)})`,
      );
      return {
        ok: false,
        code: bestBlock.code,
        message: bestBlock.message,
        bestBlock,
        bestAllow,
      };
    }

    if (bestAllow.score < env.photoReview.allowThreshold) {
      console.warn(
        `[photo-review] rejected unclear photo (allow ${bestAllow.label} ${bestAllow.score.toFixed(2)})`,
      );
      return {
        ok: false,
        code: 'unclear_photo',
        message:
          'We could not find a place, activity, food or wildlife in this photo. Try a wider shot of the spot.',
        bestBlock,
        bestAllow,
      };
    }

    const allowedFamilies = CATEGORY_FAMILIES[category];
    if (allowedFamilies) {
      const familyScores = {};
      for (const [label, meta] of Object.entries(SCENE_FAMILIES)) {
        if (meta.family === 'people') continue;
        familyScores[meta.family] = (familyScores[meta.family] ?? 0) + (byLabel[label] ?? 0);
      }

      const allowedScore = allowedFamilies.reduce(
        (total, family) => total + (familyScores[family] ?? 0),
        0,
      );

      if (
        allowedScore < env.photoReview.categoryThreshold &&
        bestAllow.score >= env.photoReview.categoryConflictThreshold
      ) {
        const scene = SCENE_FAMILIES[bestAllow.label]?.scene ?? 'something else';
        const categoryLabel = CATEGORIES.find((item) => item.key === category)?.label ?? category;
        const message =
          categoryContext === 'existing'
            ? `This photo looks like ${scene}, but this place is listed as ${categoryLabel}. Add a photo of the place itself instead.`
            : `This photo looks like ${scene}, but you chose the ${categoryLabel} category. Change the category, or use a photo of the place itself.`;

        console.warn(
          `[photo-review] category mismatch: ${scene} vs ${category} (allowed ${allowedScore.toFixed(2)})`,
        );

        return {
          ok: false,
          code: 'category_mismatch',
          message,
          meta: { detectedScene: scene, category: categoryLabel },
          bestBlock,
          bestAllow,
          allowedScore,
        };
      }
    }

    return { ok: true, bestBlock, bestAllow };
  } catch (error) {
    // A missing model or a decode failure must not take posting offline.
    console.error('[photo-review] screening unavailable:', error.message);
    return { ok: true, skipped: true, reason: 'screening_unavailable', error: error.message };
  }
}
