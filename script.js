const SIZE = 9;
const EMPTY = 0;
const DIFFICULTY_REMOVE_COUNTS = {
  easy: 36,
  normal: 42,
  intermediate: 48,
  hard: 54,
  expert: 58
};
const DEFAULT_DIFFICULTY = "easy";

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const resetBtn = document.getElementById("reset-btn");
const newBtn = document.getElementById("new-btn");
const numberButtons = document.querySelectorAll(".num-btn");
const difficultySelectEl = document.getElementById("difficulty-select");
const notesBtn = document.getElementById("notes-btn");
const floatingPickerEl = document.getElementById("floating-picker");
const floatingNotesBtn = document.getElementById("floating-notes-btn");
const floatingButtons = floatingPickerEl.querySelectorAll(".floating-btn");
const mangoCompanionEl = document.getElementById("mango-companion");
const mangoVisualAreaEl = document.getElementById("mango-visual-area");
const mangoVisualEl = document.getElementById("mango-visual");
const mangoCompanionToggleEl = document.getElementById("toggle-mango-companion");
const mangoHintsToggleEl = document.getElementById("toggle-mango-hints");
const mangoMessageEl = document.getElementById("mango-message");
const celebrationEl = document.getElementById("celebration");
const playAgainBtn = document.getElementById("play-again-btn");
const celebrationCardEl = document.getElementById("celebration-card");
const celebrationKickerEl = document.getElementById("celebration-kicker");
const celebrationTitleEl = document.getElementById("celebration-title");
const STORAGE_KEYS = {
  showMangoCompanion: "sudoku.showMangoCompanion",
  showMangoHints: "sudoku.showMangoHints"
};

const CELEBRATION_VARIANTS = [
  {
    danceClass: "dance-sway",
    faceClass: "face-joy",
    effectClass: "effect-sparkles",
    kicker: "Perfect Finish",
    title: "You solved the Sudoku"
  },
  {
    danceClass: "dance-side-step",
    faceClass: "face-wink",
    effectClass: "effect-hearts",
    kicker: "Elegant Move",
    title: "Mango is dancing for you"
  },
  {
    danceClass: "dance-bounce",
    faceClass: "face-proud",
    effectClass: "effect-glow",
    kicker: "Beautiful Solve",
    title: "That was a clean finish"
  },
  {
    danceClass: "dance-twist",
    faceClass: "face-calm",
    effectClass: "effect-confetti",
    kicker: "Brilliant Focus",
    title: "Another puzzle mastered"
  }
];

const THINKING_DELAY_MS = 9000;
const HAPPY_MOOD_DURATION_MS = 2200;
const CORRECT_PLACEMENT_MESSAGES = [
  "Clean placement. Mango approves.",
  "That fits nicely. Keep going.",
  "Sharp move. Mango stays bright-eyed."
];
const WARNING_MESSAGES = [
  "That one needs another look.",
  "Not quite. Try a gentler read of the grid.",
  "Mango senses a conflict there."
];
const WIN_MESSAGES = [
  "Puzzle complete. Mango is glowing with pride.",
  "Solved. Mango is ready for the full dance.",
  "Beautiful finish. The clay board is complete."
];

let solution = [];
let puzzle = [];
let current = [];
let selectedCell = null;
let selectedPosition = null;
let notes = [];
let notesMode = false;
let currentDifficulty = DEFAULT_DIFFICULTY;
let celebrationShown = false;
let lastCelebrationIndex = -1;
const desktopPointerQuery = window.matchMedia("(pointer: fine)");
const coarsePointerQuery = window.matchMedia("(pointer: coarse)");
let conflictPositions = new Set();
let placementFeedback = null;
let mangoState = "idle";
let mangoThinkingTimeoutId = null;
let mangoHappyTimeoutId = null;
let showMangoCompanion = true;
let showMangoHints = false;

function isCoarsePointer() {
  return coarsePointerQuery.matches;
}

function loadStoredBoolean(key, fallbackValue) {
  try {
    const storedValue = window.localStorage.getItem(key);
    if (storedValue === null) {
      return fallbackValue;
    }
    return storedValue === "true";
  } catch {
    return fallbackValue;
  }
}

function saveStoredBoolean(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Ignore storage write failures so gameplay still works.
  }
}

function syncMangoPreferenceUI() {
  mangoCompanionToggleEl.setAttribute("aria-pressed", String(showMangoCompanion));
  mangoHintsToggleEl.setAttribute("aria-pressed", String(showMangoHints));
  mangoCompanionToggleEl.classList.toggle("is-off", !showMangoCompanion);
  mangoHintsToggleEl.classList.toggle("is-off", !showMangoHints);
}

function applyMangoVisibility() {
  mangoVisualAreaEl.classList.toggle("is-hidden", !showMangoCompanion);
  mangoVisualAreaEl.setAttribute("aria-hidden", String(!showMangoCompanion));
  mangoVisualEl.setAttribute("aria-hidden", String(!showMangoCompanion));
}

function applyMangoHintVisibility() {
  mangoMessageEl.classList.toggle("is-hidden", !showMangoHints);
  mangoMessageEl.setAttribute("aria-hidden", String(!showMangoHints));
}

function setShowMangoCompanion(nextValue) {
  showMangoCompanion = nextValue;
  saveStoredBoolean(STORAGE_KEYS.showMangoCompanion, showMangoCompanion);
  syncMangoPreferenceUI();
  applyMangoVisibility();
}

function setShowMangoHints(nextValue) {
  showMangoHints = nextValue;
  saveStoredBoolean(STORAGE_KEYS.showMangoHints, showMangoHints);
  syncMangoPreferenceUI();
  applyMangoHintVisibility();
}

function toggleMangoCompanion() {
  setShowMangoCompanion(!showMangoCompanion);
}

function toggleMangoHints() {
  setShowMangoHints(!showMangoHints);
}

function initializeMangoPreferences() {
  showMangoCompanion = loadStoredBoolean(STORAGE_KEYS.showMangoCompanion, true);
  showMangoHints = loadStoredBoolean(STORAGE_KEYS.showMangoHints, false);
  syncMangoPreferenceUI();
  applyMangoVisibility();
  applyMangoHintVisibility();
}

function setMangoState(state, message) {
  mangoState = state;
  mangoCompanionEl.dataset.mangoState = state;
  mangoMessageEl.textContent = message;
}

function pickRandomMessage(messages) {
  return messages[Math.floor(Math.random() * messages.length)];
}

function clearMangoThinkingTimer() {
  if (mangoThinkingTimeoutId) {
    window.clearTimeout(mangoThinkingTimeoutId);
    mangoThinkingTimeoutId = null;
  }
}

function clearMangoHappyTimer() {
  if (mangoHappyTimeoutId) {
    window.clearTimeout(mangoHappyTimeoutId);
    mangoHappyTimeoutId = null;
  }
}

function scheduleMangoThinking() {
  clearMangoThinkingTimer();
  mangoThinkingTimeoutId = window.setTimeout(() => {
    if (mangoState !== "happy" && mangoState !== "win") {
      setMangoState("thinking", "Mango is tracing possibilities in the clay.");
    }
  }, THINKING_DELAY_MS);
}

function nudgeMangoIdle(message = "Calm and ready. Pick a cell.") {
  clearMangoHappyTimer();
  setMangoState("idle", message);
  scheduleMangoThinking();
}

function celebrateMangoProgress(message) {
  clearMangoHappyTimer();
  setMangoState("happy", message);
  mangoHappyTimeoutId = window.setTimeout(() => {
    nudgeMangoIdle("Nice progress. Keep the rhythm.");
  }, HAPPY_MOOD_DURATION_MS);
}

function warnMango(message) {
  clearMangoHappyTimer();
  setMangoState("warning", message);
  scheduleMangoThinking();
}

function celebrateMangoWin(message) {
  clearMangoThinkingTimer();
  clearMangoHappyTimer();
  setMangoState("win", message);
}

function range(length) {
  return [...Array(length).keys()];
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function copyGrid(grid) {
  return grid.map((row) => [...row]);
}

function isSafe(grid, row, col, value) {
  for (let i = 0; i < SIZE; i += 1) {
    if (grid[row][i] === value || grid[i][col] === value) {
      return false;
    }
  }

  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;

  for (let r = boxRow; r < boxRow + 3; r += 1) {
    for (let c = boxCol; c < boxCol + 3; c += 1) {
      if (grid[r][c] === value) {
        return false;
      }
    }
  }

  return true;
}

function fillBoard(grid, row = 0, col = 0) {
  if (row === SIZE) {
    return true;
  }

  const nextRow = col === SIZE - 1 ? row + 1 : row;
  const nextCol = col === SIZE - 1 ? 0 : col + 1;

  const numbers = shuffle(range(SIZE).map((n) => n + 1));
  for (const num of numbers) {
    if (isSafe(grid, row, col, num)) {
      grid[row][col] = num;
      if (fillBoard(grid, nextRow, nextCol)) {
        return true;
      }
      grid[row][col] = EMPTY;
    }
  }

  return false;
}

function makeSolvedBoard() {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  fillBoard(grid);
  return grid;
}

function makePuzzleFromSolution(solved, removeCount) {
  const grid = copyGrid(solved);
  const positions = shuffle(range(SIZE * SIZE));

  for (let i = 0; i < removeCount; i += 1) {
    const pos = positions[i];
    const row = Math.floor(pos / SIZE);
    const col = pos % SIZE;
    grid[row][col] = EMPTY;
  }

  return grid;
}

function selectCell(cell) {
  if (selectedCell) {
    selectedCell.classList.remove("selected");
  }

  selectedCell = cell;
  selectedPosition = {
    row: Number(cell.dataset.row),
    col: Number(cell.dataset.col)
  };
  if (selectedCell) {
    selectedCell.classList.add("selected");
  }

  syncFloatingPickerPosition();
  scheduleMangoThinking();
}

function isFixedCellPosition(row, col) {
  return puzzle[row][col] !== EMPTY;
}

function isFixedCellElement(cell) {
  return isFixedCellPosition(Number(cell.dataset.row), Number(cell.dataset.col));
}

function hideFloatingPicker() {
  floatingPickerEl.classList.add("hidden");
  floatingPickerEl.setAttribute("aria-hidden", "true");
}

function showFloatingPicker() {
  if (!isCoarsePointer() || !selectedCell || !selectedPosition || isFixedCellElement(selectedCell)) {
    hideFloatingPicker();
    return;
  }

  syncFloatingPickerPosition();
  floatingPickerEl.classList.remove("hidden");
  floatingPickerEl.setAttribute("aria-hidden", "false");
}

function syncNotesButtonsUI() {
  notesBtn.classList.toggle("active", notesMode);
  notesBtn.textContent = notesMode ? "Notes: On" : "Notes: Off";
  floatingNotesBtn.classList.toggle("active", notesMode);
  floatingNotesBtn.textContent = notesMode ? "Notes: On" : "Notes: Off";
}

function syncFloatingPickerPosition() {
  if (!isCoarsePointer() || !selectedCell || !selectedPosition || isFixedCellElement(selectedCell)) {
    return;
  }

  const cellRect = selectedCell.getBoundingClientRect();
  const pickerRect = floatingPickerEl.getBoundingClientRect();
  const pickerWidth = pickerRect.width || 188;
  const pickerHeight = pickerRect.height || 232;
  const gap = 10;
  const viewportPadding = 12;

  let top = cellRect.bottom + gap;
  if (top + pickerHeight > window.innerHeight - viewportPadding) {
    top = cellRect.top - pickerHeight - gap;
  }
  top = Math.max(viewportPadding, Math.min(top, window.innerHeight - pickerHeight - viewportPadding));

  let left = cellRect.left + (cellRect.width - pickerWidth) / 2;
  left = Math.max(viewportPadding, Math.min(left, window.innerWidth - pickerWidth - viewportPadding));

  floatingPickerEl.style.top = `${top}px`;
  floatingPickerEl.style.left = `${left}px`;
}

function boardsMatch() {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (current[r][c] !== solution[r][c]) {
        return false;
      }
    }
  }
  return true;
}

function unitMatchesSolution(cells) {
  return cells.every(({ row, col }) => current[row][col] !== EMPTY && current[row][col] === solution[row][col]);
}

function getCompletedUnitMessage(row, col) {
  const rowCells = range(SIZE).map((cellCol) => ({ row, col: cellCol }));
  const colCells = range(SIZE).map((cellRow) => ({ row: cellRow, col }));
  const boxCells = [];
  const boxRowStart = Math.floor(row / 3) * 3;
  const boxColStart = Math.floor(col / 3) * 3;

  for (let boxRow = boxRowStart; boxRow < boxRowStart + 3; boxRow += 1) {
    for (let boxCol = boxColStart; boxCol < boxColStart + 3; boxCol += 1) {
      boxCells.push({ row: boxRow, col: boxCol });
    }
  }

  if (unitMatchesSolution(rowCells)) {
    return "Row complete. Mango looks pleased.";
  }

  if (unitMatchesSolution(colCells)) {
    return "Column complete. Clean work.";
  }

  if (unitMatchesSolution(boxCells)) {
    return "Box complete. Mango gives a soft cheer.";
  }

  return null;
}

function makeCellKey(row, col) {
  return `${row}:${col}`;
}

function collectConflictKeysForCells(cells) {
  const positionsByValue = new Map();

  cells.forEach(({ row, col, value }) => {
    if (value === EMPTY) {
      return;
    }

    if (!positionsByValue.has(value)) {
      positionsByValue.set(value, []);
    }

    positionsByValue.get(value).push(makeCellKey(row, col));
  });

  const conflictKeys = new Set();
  positionsByValue.forEach((positions) => {
    if (positions.length > 1) {
      positions.forEach((position) => conflictKeys.add(position));
    }
  });
  return conflictKeys;
}

function updateConflictPositions() {
  const nextConflicts = new Set();

  for (let row = 0; row < SIZE; row += 1) {
    const rowCells = [];
    const colCells = [];

    for (let col = 0; col < SIZE; col += 1) {
      rowCells.push({ row, col, value: current[row][col] });
      colCells.push({ row: col, col: row, value: current[col][row] });
    }

    collectConflictKeysForCells(rowCells).forEach((key) => nextConflicts.add(key));
    collectConflictKeysForCells(colCells).forEach((key) => nextConflicts.add(key));
  }

  for (let boxRowStart = 0; boxRowStart < SIZE; boxRowStart += 3) {
    for (let boxColStart = 0; boxColStart < SIZE; boxColStart += 3) {
      const boxCells = [];
      for (let row = boxRowStart; row < boxRowStart + 3; row += 1) {
        for (let col = boxColStart; col < boxColStart + 3; col += 1) {
          boxCells.push({ row, col, value: current[row][col] });
        }
      }
      collectConflictKeysForCells(boxCells).forEach((key) => nextConflicts.add(key));
    }
  }

  conflictPositions = nextConflicts;
}

function getValueUsageCounts() {
  const counts = Array(SIZE + 1).fill(0);

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const value = current[row][col];
      if (value !== EMPTY) {
        counts[value] += 1;
      }
    }
  }

  return counts;
}

function syncNumberInputAvailability() {
  const valueUsageCounts = getValueUsageCounts();

  numberButtons.forEach((btn) => {
    if (!btn.dataset.value) {
      return;
    }

    const value = Number(btn.dataset.value);
    const isUnavailable = valueUsageCounts[value] >= SIZE;
    btn.disabled = isUnavailable;
    btn.setAttribute("aria-disabled", String(isUnavailable));
  });

  floatingButtons.forEach((btn) => {
    if (!btn.dataset.value) {
      return;
    }

    const value = Number(btn.dataset.value);
    const isUnavailable = valueUsageCounts[value] >= SIZE;
    btn.disabled = isUnavailable;
    btn.setAttribute("aria-disabled", String(isUnavailable));
  });
}

function clearCelebrationVariantClasses() {
  CELEBRATION_VARIANTS.forEach((variant) => {
    celebrationCardEl.classList.remove(variant.danceClass, variant.faceClass, variant.effectClass);
  });
}

function getRandomCelebrationVariant() {
  if (CELEBRATION_VARIANTS.length === 1) {
    lastCelebrationIndex = 0;
    return CELEBRATION_VARIANTS[0];
  }

  let nextIndex = lastCelebrationIndex;
  while (nextIndex === lastCelebrationIndex) {
    nextIndex = Math.floor(Math.random() * CELEBRATION_VARIANTS.length);
  }

  lastCelebrationIndex = nextIndex;
  return CELEBRATION_VARIANTS[nextIndex];
}

function applyCelebrationVariant() {
  const variant = getRandomCelebrationVariant();
  clearCelebrationVariantClasses();
  celebrationCardEl.classList.add(variant.danceClass, variant.faceClass, variant.effectClass);
  celebrationKickerEl.textContent = variant.kicker;
  celebrationTitleEl.textContent = variant.title;
}

function hideCelebration() {
  celebrationEl.classList.add("hidden");
  celebrationEl.setAttribute("aria-hidden", "true");
  celebrationShown = false;
}

function showCelebration() {
  if (celebrationShown) {
    return;
  }
  applyCelebrationVariant();
  celebrationEl.classList.remove("hidden");
  celebrationEl.setAttribute("aria-hidden", "false");
  celebrationShown = true;
}

function toggleNotesMode() {
  notesMode = !notesMode;
  syncNotesButtonsUI();
  nudgeMangoIdle(notesMode ? "Notes on. Mango is watching the candidates." : "Notes off. Time to place with confidence.");
}

function refreshBoardAfterInput() {
  const previousSelection = selectedPosition ? { ...selectedPosition } : null;
  renderBoard();

  if (previousSelection) {
    const selector = `.cell[data-row="${previousSelection.row}"][data-col="${previousSelection.col}"]`;
    const cell = boardEl.querySelector(selector);
    if (cell) {
      selectCell(cell);
    }
  }
}

function selectCellByPosition(row, col) {
  const cell = boardEl.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
  if (cell) {
    selectCell(cell);
  }
}

function moveSelection(rowDelta, colDelta) {
  let nextRow = 0;
  let nextCol = 0;

  if (selectedPosition) {
    nextRow = Math.min(SIZE - 1, Math.max(0, selectedPosition.row + rowDelta));
    nextCol = Math.min(SIZE - 1, Math.max(0, selectedPosition.col + colDelta));
  }

  selectCellByPosition(nextRow, nextCol);
}

function clearPeerNotesForValue(row, col, value) {
  if (value === EMPTY) {
    return;
  }

  for (let index = 0; index < SIZE; index += 1) {
    if (index !== col && !isFixedCellPosition(row, index)) {
      notes[row][index].delete(value);
    }

    if (index !== row && !isFixedCellPosition(index, col)) {
      notes[index][col].delete(value);
    }
  }

  const boxRowStart = Math.floor(row / 3) * 3;
  const boxColStart = Math.floor(col / 3) * 3;

  for (let boxRow = boxRowStart; boxRow < boxRowStart + 3; boxRow += 1) {
    for (let boxCol = boxColStart; boxCol < boxColStart + 3; boxCol += 1) {
      const isCurrentCell = boxRow === row && boxCol === col;
      if (!isCurrentCell && !isFixedCellPosition(boxRow, boxCol)) {
        notes[boxRow][boxCol].delete(value);
      }
    }
  }
}

function setCellInput(value) {
  if (!selectedPosition) {
    return;
  }

  const { row, col } = selectedPosition;
  if (isFixedCellPosition(row, col)) {
    return;
  }

  let shouldVibrate = false;
  let wasCorrectPlacement = false;
  let completedUnitMessage = null;
  let solvedBoard = false;

  if (notesMode && value !== EMPTY) {
    if (current[row][col] !== EMPTY) {
      return;
    }

    if (notes[row][col].has(value)) {
      notes[row][col].delete(value);
    } else {
      notes[row][col].add(value);
    }
  } else {
    current[row][col] = value;
    notes[row][col].clear();
    clearPeerNotesForValue(row, col, value);
    wasCorrectPlacement = value !== EMPTY && solution[row][col] === value;
    placementFeedback = wasCorrectPlacement ? { row, col } : null;
    shouldVibrate = wasCorrectPlacement;
    if (wasCorrectPlacement) {
      completedUnitMessage = getCompletedUnitMessage(row, col);
      solvedBoard = boardsMatch();
    }
  }

  refreshBoardAfterInput();

  if (solvedBoard) {
    celebrateMangoWin(pickRandomMessage(WIN_MESSAGES));
  } else if (completedUnitMessage) {
    celebrateMangoProgress(completedUnitMessage);
  } else if (wasCorrectPlacement) {
    nudgeMangoIdle(pickRandomMessage(CORRECT_PLACEMENT_MESSAGES));
  } else if (!notesMode) {
    if (value === EMPTY) {
      nudgeMangoIdle("Cell cleared. Mango is still thinking.");
    } else {
      warnMango(pickRandomMessage(WARNING_MESSAGES));
    }
  }

  if (shouldVibrate && isCoarsePointer() && typeof navigator.vibrate === "function") {
    navigator.vibrate(12);
  }

  if (solvedBoard) {
    statusEl.textContent = "You solved it!";
    showCelebration();
  } else {
    statusEl.textContent = "";
    hideCelebration();
  }

  if (isCoarsePointer()) {
    hideFloatingPicker();
  }
}

function renderBoard() {
  updateConflictPositions();
  boardEl.innerHTML = "";
  selectedCell = null;

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      cell.dataset.box = String(Math.floor(row / 3) * 3 + Math.floor(col / 3));
      cell.dataset.boxTone = (Math.floor(row / 3) + Math.floor(col / 3)) % 2 === 0 ? "a" : "b";

      const value = current[row][col];

      const valueEl = document.createElement("span");
      valueEl.className = "cell-value";
      valueEl.textContent = value === EMPTY ? "" : String(value);
      cell.appendChild(valueEl);

      if (value === EMPTY) {
        const notesEl = document.createElement("div");
        notesEl.className = "cell-notes";
        for (let n = 1; n <= SIZE; n += 1) {
          const noteEl = document.createElement("span");
          noteEl.className = "note";
          noteEl.textContent = notes[row][col].has(n) ? String(n) : "";
          notesEl.appendChild(noteEl);
        }
        cell.appendChild(notesEl);
      }

      if (puzzle[row][col] !== EMPTY) {
        cell.classList.add("fixed");
      }

      if (conflictPositions.has(makeCellKey(row, col))) {
        cell.classList.add("conflict");
      }

      if (placementFeedback && placementFeedback.row === row && placementFeedback.col === col) {
        cell.classList.add("placement-correct");
      }

      if (selectedPosition && selectedPosition.row === row && selectedPosition.col === col) {
        cell.classList.add("selected");
        selectedCell = cell;
      }

      cell.addEventListener("click", () => {
        selectCell(cell);
        if (isCoarsePointer() && !isFixedCellElement(cell)) {
          showFloatingPicker();
        } else {
          hideFloatingPicker();
        }
      });
      boardEl.appendChild(cell);
    }
  }

  syncNumberInputAvailability();
  placementFeedback = null;
}

function setDifficultyUI() {
  difficultySelectEl.value = currentDifficulty;
}

function newPuzzle() {
  const removeCount = DIFFICULTY_REMOVE_COUNTS[currentDifficulty];
  solution = makeSolvedBoard();
  puzzle = makePuzzleFromSolution(solution, removeCount);
  current = copyGrid(puzzle);
  notes = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => new Set()));
  selectedPosition = null;
  selectedCell = null;
  statusEl.textContent = "";
  hideCelebration();
  hideFloatingPicker();
  setDifficultyUI();
  renderBoard();
  nudgeMangoIdle("Fresh board. Mango is calm and ready.");
}

function resetPuzzle() {
  current = copyGrid(puzzle);
  notes = Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => new Set()));
  selectedPosition = null;
  selectedCell = null;
  statusEl.textContent = "";
  hideCelebration();
  hideFloatingPicker();
  renderBoard();
  nudgeMangoIdle("Puzzle reset. The clay is smooth again.");
}

numberButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.id === "notes-btn") {
      toggleNotesMode();
      return;
    }

    if (btn.dataset.clear) {
      setCellInput(EMPTY);
      return;
    }
    setCellInput(Number(btn.dataset.value));
  });
});

floatingButtons.forEach((btn) => {
  btn.addEventListener("click", (event) => {
    event.stopPropagation();

    if (btn.id === "floating-notes-btn") {
      toggleNotesMode();
      return;
    }

    if (btn.dataset.clear) {
      setCellInput(EMPTY);
      return;
    }

    setCellInput(Number(btn.dataset.value));
  });
});

difficultySelectEl.addEventListener("change", () => {
  const nextDifficulty = difficultySelectEl.value;
  if (!nextDifficulty || nextDifficulty === currentDifficulty) {
    return;
  }

  currentDifficulty = nextDifficulty;
  difficultySelectEl.blur();
  newPuzzle();
});

document.addEventListener("keydown", (event) => {
  const navDeltas = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
    w: [-1, 0],
    s: [1, 0],
    a: [0, -1],
    d: [0, 1]
  };
  const navMove = navDeltas[event.key];
  const normalizedKey = event.key.toLowerCase();
  const target = event.target;
  const isEditableTarget = target instanceof Element && (
    target.matches("input, select, textarea") || target.closest("[contenteditable=\"true\"]")
  );

  if (normalizedKey === "n" && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    toggleNotesMode();
    return;
  }

  if (isEditableTarget) {
    return;
  }

  if (desktopPointerQuery.matches && navMove && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    moveSelection(navMove[0], navMove[1]);
    return;
  }

  if (desktopPointerQuery.matches && !event.altKey && !event.ctrlKey && !event.metaKey) {
    if (normalizedKey === "m") {
      event.preventDefault();
      toggleMangoCompanion();
      return;
    }

    if (normalizedKey === "h") {
      event.preventDefault();
      toggleMangoHints();
      return;
    }

    if (normalizedKey === "r") {
      event.preventDefault();
      resetPuzzle();
      return;
    }

    if (event.code === "Space") {
      event.preventDefault();
      newPuzzle();
      return;
    }
  }

  if (event.key >= "1" && event.key <= "9") {
    setCellInput(Number(event.key));
  } else if (event.key === "Backspace" || event.key === "Delete" || event.key === "0") {
    setCellInput(EMPTY);
  }
}, true);

document.addEventListener("click", (event) => {
  if (!isCoarsePointer() || floatingPickerEl.classList.contains("hidden")) {
    return;
  }

  const target = event.target;
  if (!(target instanceof Element)) {
    return;
  }

  if (floatingPickerEl.contains(target) || boardEl.contains(target)) {
    return;
  }

  hideFloatingPicker();
});

window.addEventListener("resize", () => {
  if (!isCoarsePointer()) {
    hideFloatingPicker();
    return;
  }

  syncFloatingPickerPosition();
});

window.addEventListener("scroll", () => {
  if (floatingPickerEl.classList.contains("hidden")) {
    return;
  }

  syncFloatingPickerPosition();
}, { passive: true });

resetBtn.addEventListener("click", resetPuzzle);
newBtn.addEventListener("click", newPuzzle);
playAgainBtn.addEventListener("click", newPuzzle);
mangoCompanionToggleEl.addEventListener("click", () => {
  toggleMangoCompanion();
});
mangoHintsToggleEl.addEventListener("click", () => {
  toggleMangoHints();
});

initializeMangoPreferences();
syncNotesButtonsUI();
newPuzzle();
