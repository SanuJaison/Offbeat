let serial = 0;
export function newFeedSeed() {
  serial = (serial + 1) % 1000000;
  return `${Date.now().toString(36)}-${serial.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
