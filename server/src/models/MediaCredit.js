import mongoose from 'mongoose';

export const mediaCreditSchema = new mongoose.Schema({
  author: { type: String, maxlength: 160, trim: true },
  title: { type: String, maxlength: 300, trim: true },
  sourceUrl: { type: String, maxlength: 1000, match: /^https:\/\// },
  license: { type: String, maxlength: 120, trim: true },
  licenseUrl: { type: String, maxlength: 1000, match: /^https:\/\// },
}, { _id: false });

export function mediaCredit(media) {
  if (!media?.credit) return {};
  const { author, title, sourceUrl, license, licenseUrl } = media.credit;
  return { credit: { author, title, sourceUrl, license, licenseUrl } };
}
