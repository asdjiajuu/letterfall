// LETTERFALL — the word deck: 105 common English words, 3–8 letters,
// grouped by length. Level 1 plays 3-letter words; each word you finish
// makes the next target one letter longer, up to 8.
export const WORDS_BY_LENGTH = {
  3: [
    'CAT', 'DOG', 'SUN', 'FUN', 'SKY', 'SEA', 'RED', 'TOP', 'BUS', 'EGG',
    'ICE', 'JAM', 'KEY', 'MAP', 'NET', 'OWL', 'PIG', 'RUN', 'TOY', 'ZIP',
  ],
  4: [
    'STAR', 'MOON', 'FISH', 'BIRD', 'CAKE', 'SONG', 'RAIN', 'SNOW', 'WIND',
    'FIRE', 'GOLD', 'JUMP', 'KING', 'LION', 'MILK', 'NOSE', 'PLAY', 'QUIZ',
    'RING', 'SHIP', 'TREE', 'WOLF',
  ],
  5: [
    'APPLE', 'BEACH', 'CLOUD', 'DANCE', 'EAGLE', 'FLAME', 'GRAPE', 'HEART',
    'HONEY', 'JELLY', 'KOALA', 'LEMON', 'MAGIC', 'NIGHT', 'OCEAN', 'PIANO',
    'QUEEN', 'RIVER', 'STORM', 'TIGER',
  ],
  6: [
    'BANANA', 'CASTLE', 'DRAGON', 'FOREST', 'GUITAR', 'HARBOR', 'ISLAND',
    'JUNGLE', 'KITTEN', 'MONKEY', 'NEEDLE', 'ORANGE', 'PENCIL',
    'ROCKET', 'SUNSET', 'TURTLE', 'VOYAGE', 'WALNUT', 'YELLOW', 'RABBIT',
  ],
  7: [
    'BALLOON', 'CAPTAIN', 'DIAMOND', 'FIREFLY', 'GIRAFFE', 'HOLIDAY',
    'JOURNEY', 'LANTERN', 'MYSTERY', 'PENGUIN', 'RAINBOW', 'DOLPHIN', 'TORNADO',
    'UNICORN', 'VOLCANO', 'WHISPER',
  ],
  8: [
    'ELEPHANT', 'FIREWORK', 'MOUNTAIN', 'SUNSHINE', 'STARFISH', 'SANDWICH',
    'RAINFALL', 'WARDROBE', 'SAPPHIRE',
  ],
};

export const MIN_WORD_LEN = 3;
export const MAX_WORD_LEN = 8;

/** Every word in the deck, flat. */
export function allWords() {
  return Object.values(WORDS_BY_LENGTH).flat();
}

/** Word length for a level: 3 at level 1, +1 per word finished, capped at 8. */
export function wordLengthForLevel(level) {
  return Math.min(MIN_WORD_LEN + level - 1, MAX_WORD_LEN);
}

/** True when a word is a valid deck word: uppercase A–Z, 3–8 letters, in the deck. */
export function isValidWord(word) {
  if (typeof word !== 'string' || !/^[A-Z]{3,8}$/.test(word)) return false;
  return (WORDS_BY_LENGTH[word.length] || []).includes(word);
}
