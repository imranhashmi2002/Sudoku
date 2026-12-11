/* Lesson texts. Technique lessons use real example grids from data.js; the engine finds the exact step. */
self.LESSONS = [
  // ---------------- basics ----------------
  {
    id: 'rules', type: 'concept', group: 'Basics', name: 'The rules', tag: 'Start here',
    summary: 'Rows, columns, boxes — and one simple rule.',
    pages: [
      { t: 'The grid', x: 'A Sudoku is a 9×9 grid of 81 cells. Some cells are already filled in — these are the <b>givens</b> (shown in dark). Your job is to fill every empty cell with a digit from 1 to 9.', hl: {} },
      { t: 'Rows', x: 'A <b>row</b> runs left to right. There are 9 rows. <b>Each row must contain every digit 1–9 exactly once.</b> Highlighted: row 1.', hl: { units: [0] } },
      { t: 'Columns', x: 'A <b>column</b> runs top to bottom. There are 9 columns. <b>Each column must contain every digit 1–9 exactly once.</b> Highlighted: column 1.', hl: { units: [9] } },
      { t: 'Boxes', x: 'The thick lines split the grid into nine 3×3 <b>boxes</b>. <b>Each box must contain every digit 1–9 exactly once.</b> Highlighted: box 1 (top-left). Boxes are counted left to right, top to bottom: box 5 is the centre.', hl: { units: [18] } },
      { t: 'Units and peers', x: 'Rows, columns and boxes are all called <b>units</b>. Every cell belongs to exactly three units: one row, one column, one box. The other cells in those units are its <b>peers</b> — 20 of them. A cell can never hold the same digit as any of its peers. Highlighted: the peers of R5C5.', hl: { units: [4, 13, 22], cells: [40] } },
      { t: 'Cell names', x: 'Cells are named by row and column: <b>R3C7</b> means row 3, column 7. Lessons and hints use these names.', hl: { cells: [24] } },
      { t: 'One solution', x: 'A proper Sudoku has <b>exactly one solution</b>, and it can always be reached by logic — no guessing needed. Every technique in this app is a way of proving where a digit must go, or where it cannot go.', hl: {} }
    ]
  },
  {
    id: 'candidates', type: 'concept', group: 'Basics', name: 'Candidates & pencil marks', tag: 'Essential',
    summary: 'Small notes that show what each empty cell could still be.',
    pages: [
      { t: 'What is a candidate?', x: 'A <b>candidate</b> is a digit that could still go in an empty cell: it isn\'t already used by any of the cell\'s peers (same row, column or box). An empty cell can have 1 to 9 candidates.', hl: { cells: [40], units: [4, 13, 22] } },
      { t: 'Pencil marks (notes)', x: 'Candidates are written as small <b>pencil marks</b> in the cell. Turn on <b>Notes</b> and tap digits to add or remove them by hand.', hl: {}, pencil: false },
      { t: 'Fast Pencil', x: 'Writing every candidate by hand is slow and easy to get wrong. <b>Fast Pencil</b> fills in all possible candidates for every empty cell at once — based on the digits already on the board. Tap it now.', hl: {}, pencilButton: true },
      { t: 'Placing and eliminating', x: 'Solving is two kinds of moves: <b>placing</b> a digit when only one is possible, and <b>eliminating</b> candidates you can prove are impossible. Eliminations make new placements appear. When you place a digit, remove it from the notes of its peers (the app does this for you when "Auto-remove notes" is on).', hl: {} },
      { t: 'Keep them correct', x: 'Techniques only work if your notes are correct. If you\'re unsure, tap Fast Pencil again — it rebuilds every note from the digits on the board (but you lose eliminations you made by hand).', hl: {} }
    ]
  },
  {
    id: 'approach', type: 'concept', group: 'Basics', name: 'How to solve a puzzle', tag: 'Strategy',
    summary: 'Which technique to look for first — and when to move on.',
    pages: [
      { t: 'Easiest first', x: 'Always look for the easiest moves first. They are quickest to spot and often unlock the rest of the puzzle:<br>1. <b>Full House</b> and <b>Hidden Single</b> (scan each digit)<br>2. <b>Naked Single</b> (a cell with one candidate)<br>3. <b>Pointing</b> and <b>Claiming</b><br>4. <b>Pairs</b>, then triples and quads<br>5. <b>X-Wing</b>, Skyscraper, Kite<br>6. <b>Wings</b>, Swordfish, colouring, chains.', hl: {} },
      { t: 'Scanning', x: 'To find hidden singles, pick a digit (say 5) and look at each box: which cells are blocked by a 5 in the same row or column? If only one cell is left in a box, the 5 goes there. Do this for every digit — it\'s the fastest way to make progress in Easy and Medium puzzles.', hl: {} },
      { t: 'When to use notes', x: 'Easy puzzles can be solved without notes. From Medium up, use <b>Fast Pencil</b> once singles run out, then hunt for pairs and pointing. Hard and Expert puzzles need the advanced patterns.', hl: {} },
      { t: 'Stuck?', x: 'Tap <b>Hint</b>. It shows the next logical step, highlights the cells, and explains what to do and why — and you can jump straight to that technique\'s lesson.', hl: {} },
      { t: 'Difficulty levels', x: '<b>Easy</b>: singles only. <b>Medium</b>: needs pointing, claiming or pairs. <b>Hard</b>: needs triples, quads or X-Wing. <b>Expert</b>: needs wings, Swordfish, colouring, chains or uniqueness. Every puzzle in this app is checked to be solvable by these techniques, without guessing.', hl: {} }
    ]
  },

  // ---------------- singles ----------------
  {
    id: 'fullHouse', type: 'tech', group: 'Singles', name: 'Full House', tag: 'Easy',
    summary: 'A row, column or box with only one empty cell.',
    what: 'When a row, column or box has 8 cells filled, the last cell must be the one missing digit.',
    why: 'Every unit needs all nine digits. With eight already there, only one digit is left — and only one cell to put it in.',
    how: ['Look for a unit with exactly one empty cell.', 'Work out which digit 1–9 is missing.', 'Place it.'],
    noPencil: true
  },
  {
    id: 'hiddenSingle', type: 'tech', group: 'Singles', name: 'Hidden Single', tag: 'Easy',
    summary: 'A digit that fits in only one cell of a row, column or box.',
    what: 'Inside one unit, a digit can only go in a single cell — even if that cell has other candidates too. That cell must be that digit.',
    why: 'The unit needs the digit somewhere. Every other empty cell is blocked (it sees the same digit in its row, column or box), so there is only one place left.',
    how: ['Pick a digit, e.g. 7.', 'Pick a box (or row/column) that has no 7 yet.', 'Cross out every cell that sees a 7 elsewhere.', 'If exactly one cell is left, place the 7 there.'],
    noPencil: true
  },
  {
    id: 'nakedSingle', type: 'tech', group: 'Singles', name: 'Naked Single', tag: 'Easy',
    summary: 'A cell with only one candidate left.',
    what: 'A cell whose row, column and box together already contain eight different digits can only be the ninth.',
    why: 'A cell can\'t repeat any digit from its peers. If eight digits are ruled out, the remaining one is forced. With notes on, it\'s a cell with a single pencil mark.',
    how: ['Fill the candidates (Fast Pencil).', 'Look for a cell with exactly one candidate.', 'Place that digit.']
  },

  // ---------------- intersections ----------------
  {
    id: 'pointing', type: 'tech', group: 'Intersections', name: 'Pointing', tag: 'Medium',
    summary: 'A digit in a box is stuck on one line → clear it from the rest of that line.',
    what: 'If, inside a box, all the candidates for a digit lie in the same row (or column), that digit can be removed from the rest of that row (or column) outside the box. Also called a pointing pair/triple or locked candidates (type 1).',
    why: 'The box must contain the digit, and wherever it goes it will be on that line. The line only gets one copy of each digit, so no other cell on the line can have it.',
    how: ['Fill the candidates.', 'For one box, look at one digit\'s candidates.', 'If they are all in one row or one column, remove that digit from the rest of that row/column.']
  },
  {
    id: 'claiming', type: 'tech', group: 'Intersections', name: 'Claiming', tag: 'Medium',
    summary: 'A digit on a line is stuck in one box → clear it from the rest of that box.',
    what: 'If, in a row (or column), all candidates for a digit are inside one box, that digit can be removed from the other cells of that box. Also called box/line reduction or locked candidates (type 2).',
    why: 'The row must contain the digit, and it can only go in the part that lies inside the box. So the box\'s copy of that digit is on that row — no other cell of the box can have it.',
    how: ['Fill the candidates.', 'For one row or column, look at one digit\'s candidates.', 'If they are all in the same box, remove the digit from the rest of that box.']
  },

  // ---------------- subsets ----------------
  {
    id: 'nakedPair', type: 'tech', group: 'Subsets', name: 'Naked Pair', tag: 'Medium',
    summary: 'Two cells with the same two candidates.',
    what: 'Two cells in the same unit that both contain only the same two candidates (e.g. 4 and 9). Those two digits can be removed from every other cell in that unit.',
    why: 'One of the cells will be 4 and the other 9 — we don\'t know which, but together they use up both digits. No other cell in the unit can be 4 or 9.',
    how: ['Fill the candidates.', 'Look for two cells in one unit with the identical two candidates.', 'Remove those two digits from the other cells of that unit (and of any other unit both cells share).']
  },
  {
    id: 'hiddenPair', type: 'tech', group: 'Subsets', name: 'Hidden Pair', tag: 'Medium',
    summary: 'Two digits that can only go in the same two cells.',
    what: 'In one unit, two digits appear as candidates in only the same two cells. Those two cells must hold those two digits, so all their other candidates can be removed.',
    why: 'Both digits must appear in the unit and both are limited to these two cells. So the two cells are "taken" by them — nothing else can go there.',
    how: ['Fill the candidates.', 'In one unit, count where each digit can go.', 'If two digits are limited to the same two cells, remove every other candidate from those cells.']
  },
  {
    id: 'nakedTriple', type: 'tech', group: 'Subsets', name: 'Naked Triple', tag: 'Hard',
    summary: 'Three cells sharing only three candidates between them.',
    what: 'Three cells in one unit whose candidates, together, are only three digits (e.g. {1,5}, {5,8}, {1,8}). Remove those digits from the rest of the unit. Each cell does not need all three.',
    why: 'Three cells must hold three different digits, and these cells only have three to choose from — so they use up all three.',
    how: ['Fill the candidates.', 'Find three cells in one unit whose combined candidates are exactly three digits.', 'Remove those digits from the other cells of the unit.']
  },
  {
    id: 'hiddenTriple', type: 'tech', group: 'Subsets', name: 'Hidden Triple', tag: 'Hard',
    summary: 'Three digits limited to the same three cells.',
    what: 'In one unit, three digits can only go in the same three cells. Those cells must hold those three digits; remove their other candidates.',
    why: 'Each of the three digits needs a cell in the unit, and they only have these three cells between them, so the cells are fully used.',
    how: ['Fill the candidates.', 'Count where each digit can go in a unit.', 'If three digits are confined to the same three cells, clear all other candidates from those cells.']
  },
  {
    id: 'nakedQuad', type: 'tech', group: 'Subsets', name: 'Naked Quad', tag: 'Hard',
    summary: 'Four cells sharing only four candidates.',
    what: 'The same idea as a naked pair or triple, with four cells and four digits.',
    why: 'Four cells must take four different digits; they have only four available, so those digits are used up in this unit.',
    how: ['Fill the candidates.', 'Find four cells in one unit whose combined candidates are exactly four digits.', 'Remove those digits from the rest of the unit.']
  },
  {
    id: 'hiddenQuad', type: 'tech', group: 'Subsets', name: 'Hidden Quad', tag: 'Hard',
    summary: 'Four digits limited to the same four cells.',
    what: 'In one unit, four digits can only go in the same four cells, so those cells can hold nothing else.',
    why: 'Four digits need four cells and have exactly four available.',
    how: ['Fill the candidates.', 'Find four digits confined to the same four cells of a unit.', 'Remove every other candidate from those cells.']
  },

  // ---------------- fish ----------------
  {
    id: 'xWing', type: 'tech', group: 'Fish', name: 'X-Wing', tag: 'Hard',
    summary: 'One digit, two rows, the same two columns.',
    what: 'A digit has exactly two possible cells in each of two rows, and those cells are in the same two columns — forming a rectangle. The digit can be removed from every other cell in those two columns. (Works the same with columns and rows swapped.)',
    why: 'Each row needs the digit once, in one of its two cells. Whichever way it falls, the two rows place it in both columns (diagonally opposite corners). So both columns already get their copy from these rows.',
    how: ['Fill the candidates.', 'Pick a digit; find two rows where it has only two spots.', 'If those spots share the same two columns, remove the digit from the rest of those columns.']
  },
  {
    id: 'swordfish', type: 'tech', group: 'Fish', name: 'Swordfish', tag: 'Expert',
    summary: 'X-Wing with three rows and three columns.',
    what: 'A digit\'s candidates in three rows all lie within the same three columns (each row has 2 or 3 of them). The digit can be removed from the rest of those three columns.',
    why: 'Three rows need three copies of the digit in three different columns — and they only have these three columns, so every one of them is filled from these rows.',
    how: ['Fill the candidates.', 'Pick a digit; find three rows with 2–3 spots each.', 'If all spots fit inside three columns, clear the digit from the rest of those columns.']
  },
  {
    id: 'jellyfish', type: 'tech', group: 'Fish', name: 'Jellyfish', tag: 'Expert',
    summary: 'The four-row version of X-Wing and Swordfish.',
    what: 'A digit\'s candidates in four rows all fall within four columns. Remove the digit from the rest of those columns.',
    why: 'Four rows need four copies in four different columns, and only these four columns are available.',
    how: ['Fill the candidates.', 'Find four rows (or columns) whose spots for a digit cover exactly four columns (or rows).', 'Clear the digit from the rest of those lines.']
  },

  // ---------------- single-digit patterns ----------------
  {
    id: 'skyscraper', type: 'tech', group: 'Single-digit patterns', name: 'Skyscraper', tag: 'Expert',
    summary: 'Two strong links joined at the bottom.',
    what: 'A digit has exactly two spots in each of two rows. One end of each lines up in the same column (the "base"); the other ends (the "tops") don\'t. Any cell that sees both tops can\'t be that digit.',
    why: 'The two base cells share a column, so at most one is the digit. The row with a non-digit base must have the digit at its top. So at least one top is the digit.',
    how: ['Fill the candidates.', 'For one digit, find two rows (or columns) with exactly two spots.', 'If one end of each is in the same column, remove the digit from cells seeing both other ends.']
  },
  {
    id: 'twoStringKite', type: 'tech', group: 'Single-digit patterns', name: '2-String Kite', tag: 'Expert',
    summary: 'A row link and a column link joined in a box.',
    what: 'A digit has exactly two spots in a row and exactly two in a column. One end of each sits in the same box. The cell where the other ends\' row and column cross can\'t be that digit.',
    why: 'The two ends in the shared box can\'t both be the digit. So at least one of the far ends is — and the target cell sees both far ends.',
    how: ['Fill the candidates.', 'For one digit, find a row and a column each with exactly two spots, one end of each in the same box.', 'Remove the digit from the cell that sees both far ends.']
  },

  // ---------------- wings ----------------
  {
    id: 'xyWing', type: 'tech', group: 'Wings', name: 'XY-Wing', tag: 'Expert',
    summary: 'A pivot and two pincers, all with two candidates.',
    what: 'A pivot cell with candidates XY sees two "pincer" cells: one with XZ, one with YZ. Any cell that sees both pincers can\'t be Z. Also called Y-Wing.',
    why: 'If the pivot is X, the XZ pincer must be Z. If the pivot is Y, the YZ pincer must be Z. Either way a pincer is Z.',
    how: ['Fill the candidates.', 'Find a two-candidate cell (pivot) and two two-candidate cells it sees that share its digits as described.', 'Remove Z from cells seeing both pincers.']
  },
  {
    id: 'xyzWing', type: 'tech', group: 'Wings', name: 'XYZ-Wing', tag: 'Expert',
    summary: 'Like XY-Wing, but the pivot also holds Z.',
    what: 'A pivot with XYZ sees an XZ cell and a YZ cell. Any cell that sees all three cells can\'t be Z.',
    why: 'If the pivot is Z, fine; if it is X, the XZ cell is Z; if it is Y, the YZ cell is Z. One of the three is always Z.',
    how: ['Fill the candidates.', 'Find a three-candidate pivot and two two-candidate cells it sees, each sharing Z.', 'Remove Z from cells seeing all three.']
  },
  {
    id: 'wWing', type: 'tech', group: 'Wings', name: 'W-Wing', tag: 'Expert',
    summary: 'Two identical pairs connected by a strong link.',
    what: 'Two cells with the same two candidates XY that don\'t see each other, connected by a strong link on X (a unit where X has only two spots, one seeing each cell). Cells that see both XY cells can\'t be Y.',
    why: 'If neither cell were Y, both would be X — then both ends of the X link would be blocked, leaving that unit with no X. So one of them is Y.',
    how: ['Fill the candidates.', 'Find two matching two-candidate cells.', 'Find a unit where one of their digits has only two spots, one seeing each cell.', 'Remove the other digit from cells seeing both.']
  },

  // ---------------- chains & colouring ----------------
  {
    id: 'simpleColoring', type: 'tech', group: 'Chains & colouring', name: 'Simple Colouring', tag: 'Expert',
    summary: 'Colour a chain of conjugate pairs in two colours.',
    what: 'For one digit, link cells that form conjugate pairs (the only two spots in a unit). Colour them alternately green and blue. Either all greens or all blues are the digit. A cell that sees both colours can\'t be the digit ("trap"); if two cells of one colour see each other, that colour is false ("wrap").',
    why: 'In each conjugate pair exactly one cell is the digit, so truth alternates along the chain. One colour must be true and the other false.',
    how: ['Fill the candidates.', 'Pick a digit and link its two-spot units into a chain.', 'Colour alternately.', 'Eliminate from cells seeing both colours, or from a colour that contradicts itself.']
  },
  {
    id: 'xyChain', type: 'tech', group: 'Chains & colouring', name: 'XY-Chain', tag: 'Expert',
    summary: 'A chain of two-candidate cells that starts and ends with the same digit.',
    what: 'A chain of two-candidate cells, each seeing the next and sharing a digit with it. If the chain starts and ends with digit Z, any cell seeing both ends can\'t be Z. An XY-Wing is a 3-cell XY-Chain.',
    why: 'If the first cell isn\'t Z, it\'s its other digit, which forces the next cell, and so on until the last cell is Z. So one of the two ends is always Z.',
    how: ['Fill the candidates.', 'Start at a two-candidate cell and assume it is not Z.', 'Follow forced values cell to cell.', 'If you end at a cell forced to Z, remove Z from cells seeing both ends.']
  },

  // ---------------- uniqueness ----------------
  {
    id: 'uniqueRect', type: 'tech', group: 'Uniqueness', name: 'Unique Rectangle', tag: 'Expert',
    summary: 'Avoid a pattern that would give two solutions.',
    what: 'Four empty cells form a rectangle across two rows, two columns and two boxes. If three corners hold only the same pair AB, the fourth corner can\'t be A or B (type 1).',
    why: 'If all four corners were A/B, you could swap A and B and still have a valid grid — two solutions. A proper Sudoku has one, so the fourth corner must be something else.',
    how: ['Fill the candidates.', 'Find three corners of a rectangle (two boxes) with the same two candidates.', 'Remove those two digits from the fourth corner.']
  },
  {
    id: 'bug', type: 'tech', group: 'Uniqueness', name: 'BUG+1', tag: 'Expert',
    summary: 'All cells have two candidates except one.',
    what: 'BUG = "Bivalue Universal Grave". If every unsolved cell has two candidates except one cell with three, that cell must be the digit that appears three times in its row (or column or box).',
    why: 'Without that extra digit, every candidate would appear exactly twice in every unit — a pattern that always has two solutions. So the extra digit must be the answer.',
    how: ['Fill the candidates.', 'Check every empty cell has two candidates except one with three.', 'Place the digit that appears three times in that cell\'s row.']
  }
];
