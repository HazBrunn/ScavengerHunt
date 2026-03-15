const ITEM_POOLS = {
  easy: [
    "OAK_LOG",
    "BIRCH_LOG",
    "SPRUCE_LOG",
    "COBBLESTONE",
    "DIRT",
    "SAND",
    "STICK",
    "TORCH",
    "CRAFTING_TABLE",
    "FURNACE",
    "COAL",
    "CHARCOAL",
    "WHEAT_SEEDS",
    "STRING",
    "FEATHER",
    "APPLE",
    "BREAD",
    "PORKCHOP",
    "COD",
    "BONE"
  ],
  medium: [
    "IRON_INGOT",
    "SHEARS",
    "BUCKET",
    "SHIELD",
    "BOW",
    "ARROW",
    "LEATHER",
    "GOLD_INGOT",
    "REDSTONE",
    "LAPIS_LAZULI",
    "CAULDRON",
    "CLOCK",
    "COMPASS",
    "NAME_TAG",
    "SADDLE",
    "COOKED_BEEF",
    "SPYGLASS",
    "IRON_PICKAXE",
    "RAIL",
    "MINECART"
  ],
  hard: [
    "BLAZE_ROD",
    "NETHER_WART",
    "GHAST_TEAR",
    "MAGMA_CREAM",
    "ENDER_PEARL",
    "OBSIDIAN",
    "DIAMOND",
    "ENCHANTING_TABLE",
    "BREWING_STAND",
    "ENDER_EYE",
    "GOLDEN_APPLE",
    "ANCIENT_DEBRIS",
    "QUARTZ",
    "NETHERITE_SCRAP",
    "SHULKER_SHELL",
    "POPPED_CHORUS_FRUIT",
    "PHANTOM_MEMBRANE",
    "TOTEM_OF_UNDYING",
    "SLIME_BALL",
    "EXPERIENCE_BOTTLE"
  ]
};

const WIN_MASKS = [
  0b000000111,
  0b000111000,
  0b111000000,
  0b001001001,
  0b010010010,
  0b100100100,
  0b100010001,
  0b001010100
];

const MC_TEXTURE_ROOT = "https://mcasset.cloud/1.21.4/assets/minecraft/textures";
const THEME_STORAGE_KEY = "ttt_theme";

const elements = {
  difficulty: document.getElementById("difficulty"),
  seed: document.getElementById("seed"),
  generate: document.getElementById("generate"),
  randomize: document.getElementById("randomize"),
  resetMarks: document.getElementById("resetMarks"),
  copyLink: document.getElementById("copyLink"),
  themeToggle: document.getElementById("themeToggle"),
  statusText: document.getElementById("statusText"),
  board: document.getElementById("board")
};

let boardItems = [];
let completionMask = 0;

function prettyName(materialName) {
  return materialName
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function hasWinningLine(mask) {
  return WIN_MASKS.some((winMask) => (mask & winMask) === winMask);
}

function materialId(materialName) {
  return materialName.toLowerCase();
}

function textureCandidates(materialName) {
  const id = materialId(materialName);
  return [`${MC_TEXTURE_ROOT}/item/${id}.png`, `${MC_TEXTURE_ROOT}/block/${id}.png`];
}

function createTileContent(materialName, slot) {
  const wrapper = document.createElement("div");
  wrapper.className = "tile-content";

  const iconWrap = document.createElement("span");
  iconWrap.className = "tile-icon-wrap";

  const icon = document.createElement("img");
  icon.className = "tile-icon";
  icon.alt = prettyName(materialName);
  icon.loading = "lazy";
  icon.decoding = "async";

  const fallback = document.createElement("span");
  fallback.className = "tile-icon-fallback";
  fallback.textContent = "?";

  const candidates = textureCandidates(materialName);
  let candidateIndex = 0;
  icon.src = candidates[candidateIndex];
  icon.addEventListener("error", () => {
    candidateIndex += 1;
    if (candidateIndex < candidates.length) {
      icon.src = candidates[candidateIndex];
      return;
    }
    iconWrap.classList.add("missing");
    icon.removeAttribute("src");
  });

  iconWrap.appendChild(icon);
  iconWrap.appendChild(fallback);

  const textWrap = document.createElement("span");
  textWrap.className = "tile-text";

  const label = document.createElement("span");
  label.className = "tile-name";
  label.textContent = prettyName(materialName);

  const slotLabel = document.createElement("span");
  slotLabel.className = "slot";
  slotLabel.textContent = `Slot ${slot + 1}`;

  textWrap.appendChild(label);
  textWrap.appendChild(slotLabel);

  wrapper.appendChild(iconWrap);
  wrapper.appendChild(textWrap);
  return wrapper;
}

function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function hash() {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return function random() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function seededRandomFrom(seedText) {
  const seeder = xmur3(seedText);
  return mulberry32(seeder());
}

function shuffle(array, randomFn) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(randomFn() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function randomSeed() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeBoard(difficulty, seed) {
  const pool = [...ITEM_POOLS[difficulty]];
  const randomFn = seededRandomFrom(`${difficulty}:${seed}`);
  shuffle(pool, randomFn);

  const board = [];
  for (let slot = 0; slot < 9 && slot < pool.length; slot++) {
    board.push(pool[slot]);
  }
  for (let slot = pool.length; slot < 9; slot++) {
    const index = Math.floor(randomFn() * pool.length);
    board.push(pool[index]);
  }
  return board;
}

function syncUrl(difficulty, seed) {
  const url = new URL(window.location.href);
  url.searchParams.set("difficulty", difficulty);
  url.searchParams.set("seed", seed);
  window.history.replaceState({}, "", url.toString());
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  elements.themeToggle.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
}

function getInitialTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === "dark" || saved === "light") {
    return saved;
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function renderStatus() {
  elements.statusText.textContent = hasWinningLine(completionMask)
    ? "Winning line complete."
    : "No winning line yet.";
}

function renderBoard() {
  elements.board.innerHTML = "";

  for (let i = 0; i < boardItems.length; i++) {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.dataset.slot = String(i);
    if (((completionMask >> i) & 1) === 1) {
      tile.classList.add("covered");
    }

    tile.appendChild(createTileContent(boardItems[i], i));

    tile.addEventListener("click", () => {
      completionMask ^= 1 << i;
      renderBoard();
      renderStatus();
    });

    elements.board.appendChild(tile);
  }
}

function generateBoard() {
  const difficulty = elements.difficulty.value;
  const seed = elements.seed.value.trim() || randomSeed();
  elements.seed.value = seed;

  boardItems = makeBoard(difficulty, seed);
  completionMask = 0;

  renderBoard();
  renderStatus();
  syncUrl(difficulty, seed);
}

function loadFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const difficulty = params.get("difficulty");
  const seed = params.get("seed");

  const safeDifficulty = ITEM_POOLS[difficulty] ? difficulty : "easy";
  elements.difficulty.value = safeDifficulty;
  elements.seed.value = seed && seed.trim() ? seed : randomSeed();
}

async function copyShareLink() {
  const url = window.location.href;
  try {
    await navigator.clipboard.writeText(url);
    elements.statusText.textContent = "Share link copied to clipboard.";
  } catch (error) {
    elements.statusText.textContent = "Could not copy link automatically.";
  }
}

elements.generate.addEventListener("click", generateBoard);
elements.randomize.addEventListener("click", () => {
  elements.seed.value = randomSeed();
  generateBoard();
});
elements.resetMarks.addEventListener("click", () => {
  completionMask = 0;
  renderBoard();
  renderStatus();
});
elements.copyLink.addEventListener("click", copyShareLink);
elements.themeToggle.addEventListener("click", () => {
  const current = document.body.dataset.theme === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  localStorage.setItem(THEME_STORAGE_KEY, next);
});

applyTheme(getInitialTheme());
loadFromUrl();
generateBoard();
