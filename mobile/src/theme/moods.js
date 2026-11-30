/**
 * Each mood owns one muted hue. Chips use the tint as a background with ink text,
 * which keeps every combination readable in both themes.
 */
export const moods = [
  { key: 'peaceful', label: 'Peaceful', light: '#DCEFEB', dark: '#1B3330' },
  { key: 'adventurous', label: 'Adventurous', light: '#FCE7D6', dark: '#3A2415' },
  { key: 'romantic', label: 'Romantic', light: '#FBE1E6', dark: '#3A1D25' },
  { key: 'social', label: 'Social', light: '#FBEBC9', dark: '#3A2E15' },
  { key: 'solo', label: 'Solo time', light: '#E3E4F7', dark: '#23243F' },
  { key: 'food', label: 'Food craving', light: '#FBE0DA', dark: '#3B1E19' },
  { key: 'productive', label: 'Productive', light: '#DEE9F6', dark: '#1B2A3B' },
  { key: 'spontaneous', label: 'Spontaneous', light: '#EAF0D2', dark: '#2C331A' },
];

export const moodByKey = Object.fromEntries(moods.map((mood) => [mood.key, mood]));
