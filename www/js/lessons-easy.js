/* Very simple explanations, memory tricks and "learn in depth" extras for every technique lesson.
   easy:     the idea in plain words, with an everyday picture
   trick:    one line to remember it by
   look:     where to look for it in a real puzzle
   mistakes: what people get wrong
   related:  which techniques it is like */
self.LESSON_EASY = {
  fullHouse: {
    easy: 'Think of a team photo with 9 spots. 8 people are already standing in their spots. Who is missing, and where do they stand? The <b>last empty spot</b> gets the <b>last missing digit</b>.',
    trick: '8 filled, 1 empty → the missing digit goes in the hole.',
    look: 'Rows, columns or boxes that look almost full. Check each one for a single empty cell.',
    mistakes: ['Counting wrong: write the missing digit only after checking all of 1 to 9.', 'Forgetting it works for rows and columns too, not only boxes.'],
    related: 'Hidden Single is the same idea when more than one cell is empty.'
  },
  hiddenSingle: {
    easy: 'Pick one digit, like 7. Every 7 already on the board "shoots" a laser along its row and its column. In a box with no 7 yet, cover every cell a laser hits. If only <b>one cell is left uncovered</b>, the 7 must go there.',
    trick: 'One digit, one box: block the lasers, the last safe cell wins.',
    look: 'Pick a digit that appears many times on the board (6, 7 or 8 times). It has the most lasers, so its last spots are easy to find.',
    mistakes: ['Looking at the cell instead of the digit: the cell can have other candidates, it still must be this digit.', 'Forgetting that filled cells are also not available.'],
    related: 'Naked Single looks at one cell. Hidden Single looks at one digit. Use both.'
  },
  nakedSingle: {
    easy: 'Stand in one empty cell and look around: along your row, down your column, and inside your box. If you can see <b>8 different digits</b>, only <b>one digit is left</b> for you.',
    trick: 'One note in a cell = that is the answer.',
    look: 'With Fast Pencil on, look for cells with just one small number. Without notes, look at cells whose row, column and box are very full.',
    mistakes: ['Not updating notes after placing a digit — old notes can hide a single or show a fake one.'],
    related: 'Full House is a special Naked Single. Hidden Single is its partner.'
  },
  pointing: {
    easy: 'A box needs a 5. All the places for that 5 sit on <b>one straight line</b>. So the box will put its 5 on that line — and the rest of the line can\'t have 5. The box is "<b>pointing</b>" along the line and saying "mine!"',
    trick: 'Box → line: the box points down the line and clears it.',
    look: 'Inside one box, look at one digit\'s notes. Are they all in one row or all in one column?',
    mistakes: ['Removing the digit inside the box — only remove it on the line, <b>outside</b> the box.', 'Using it when one note is off the line: every note of that digit in the box must be on the line.'],
    related: 'Claiming is the mirror: line → box.'
  },
  claiming: {
    easy: 'A row needs a 3. All the places for that 3 in the row are <b>inside one box</b>. So that box gets its 3 from this row — no other cell in the box can be 3. The row "<b>claims</b>" the 3 of that box.',
    trick: 'Line → box: the line claims the box and clears it.',
    look: 'Along one row or column, look at one digit\'s notes. Are they all inside the same box?',
    mistakes: ['Removing it from the row — only remove from the <b>rest of the box</b>.'],
    related: 'Pointing is the mirror: box → line.'
  },
  nakedPair: {
    easy: 'Two cells in a row both have notes <b>4 9</b> and nothing else. One is 4, the other is 9 — we just don\'t know which. Like two friends sitting on two chairs: the chairs are taken. <b>Nobody else</b> in that row can be 4 or 9.',
    trick: 'Two twins with the same two notes → those two digits leave everyone else.',
    look: 'Find two cells with exactly two notes that are the <b>same pair</b>, in the same row, column or box.',
    mistakes: ['The two cells must be in the same unit (row, column or box).', 'Both cells must have <b>only</b> those two notes. 4 9 and 4 9 7 is not a pair.'],
    related: 'Naked Triple and Quad are the same with 3 or 4 cells. Hidden Pair is the reverse view.'
  },
  hiddenPair: {
    easy: 'In a box, the digits 2 and 6 can only go in the <b>same two cells</b>. Those two cells are "booked" by 2 and 6 — they can\'t be anything else. So <b>wipe all other notes</b> from those two cells.',
    trick: 'Two digits, two cells only → keep those two, erase the rest.',
    look: 'Count, digit by digit, how many places it has in a unit. Look for two digits that both appear exactly twice, in the same two cells.',
    mistakes: ['The two digits must appear in <b>no other</b> cell of that unit.', 'It clears notes inside the two cells — it does not clear the rest of the unit.'],
    related: 'Once you clear it, it becomes a Naked Pair.'
  },
  nakedTriple: {
    easy: 'Three cells in a row whose notes use only <b>three digits</b> between them, like {1 5}, {5 8}, {1 8}. Three cells, three digits — all used up. No other cell in that row can have 1, 5 or 8.',
    trick: 'Three cells, three digits in total → those digits leave everyone else.',
    look: 'Cells with 2 or 3 notes in the same unit. Combine their notes: do three cells use only three digits?',
    mistakes: ['Each cell does <b>not</b> need all three digits — {1 5}, {5 8}, {1 8} counts.', 'Count the digits of all three cells together. More than three = not a triple.'],
    related: 'A bigger Naked Pair. Naked Quad is the four-cell version.'
  },
  hiddenTriple: {
    easy: 'In a row, three digits can only go in the <b>same three cells</b>. Those three cells are booked for those three digits. Erase every other note from them.',
    trick: 'Three digits trapped in three cells → erase the rest in those cells.',
    look: 'In a unit, find digits that appear only 2 or 3 times. Do three of them share the same three cells?',
    mistakes: ['The three digits must not appear anywhere else in the unit.'],
    related: 'A bigger Hidden Pair. After it, you have a Naked Triple.'
  },
  nakedQuad: {
    easy: 'Four cells, and together they only use <b>four digits</b>. They will use up those four digits, so no other cell in that unit can have them.',
    trick: 'Four cells, four digits in total → those digits leave everyone else.',
    look: 'Units with many empty cells. Group four cells whose notes add up to only four digits.',
    mistakes: ['Count all digits of the four cells together — exactly four.'],
    related: 'The big brother of Naked Pair and Triple.'
  },
  hiddenQuad: {
    easy: 'Four digits that can only go in the <b>same four cells</b> of a unit. Those cells are booked. Erase every other note from them.',
    trick: 'Four digits trapped in four cells → erase the rest in those cells.',
    look: 'Rare. Look in units with many empty cells where only a few cells have many notes.',
    mistakes: ['The four digits must not appear in any other cell of the unit.'],
    related: 'The big brother of Hidden Pair and Triple.'
  },
  xWing: {
    easy: 'Look at one digit, say 4. In row 2 it has <b>only two spots</b>. In row 7 it also has <b>only two spots</b> — in the <b>same two columns</b>. The four spots make a rectangle. Row 2 takes one corner, row 7 takes the opposite corner — like an <b>X</b>. Either way, both columns get their 4 from these rows. So clear 4 from the <b>rest of those two columns</b>.',
    trick: 'Two rows, two spots each, same columns → draw an X, clean the columns.',
    look: 'Pick one digit. Find rows where it has exactly two spots. Do two such rows line up in the same two columns? (Try columns too: then clean the rows.)',
    mistakes: ['Each of the two rows must have <b>exactly two</b> spots for the digit.', 'Rows make the pattern → you clear <b>columns</b>. Columns make the pattern → you clear <b>rows</b>.'],
    related: 'Swordfish is the 3-row version. Jellyfish is the 4-row version.'
  },
  swordfish: {
    easy: 'Like an X-Wing, but with <b>three rows</b>. One digit has only 2–3 spots in each of three rows, and all those spots fit in the <b>same three columns</b>. The three rows will fill those three columns. Clear the digit from the rest of those columns.',
    trick: 'X-Wing with three rows: 3 rows, 3 columns → clean the columns.',
    look: 'Pick one digit. Find rows with only 2 or 3 spots. Can three of them fit into three columns?',
    mistakes: ['A row can have 2 spots — it does not need all 3 columns.', 'Every spot of those rows must be inside the three columns.'],
    related: 'Bigger X-Wing; smaller Jellyfish.'
  },
  jellyfish: {
    easy: 'The <b>four-row</b> version: one digit\'s spots in four rows fit into four columns. Those rows fill those columns, so clear the digit from the rest of the columns.',
    trick: '4 rows into 4 columns → clean the columns.',
    look: 'Very rare. Only when nothing easier works.',
    mistakes: ['All spots of the four rows must be inside the four columns.'],
    related: 'X-Wing (2), Swordfish (3), Jellyfish (4): the fish family.'
  },
  skyscraper: {
    easy: 'One digit, two rows with <b>only two spots each</b>. Picture two tall buildings standing on the <b>same ground (column)</b>. The bottoms are in the same column, so they can\'t both be the digit — so at least one <b>roof (top)</b> is. Any cell that sees <b>both roofs</b> can\'t be the digit.',
    trick: 'Same floor, different roofs → whoever sees both roofs loses the digit.',
    look: 'One digit. Rows (or columns) where it has exactly two spots. Do two of them share one column at one end?',
    mistakes: ['Both rows must have exactly two spots for the digit.', 'Remove only from cells that see <b>both</b> tops.'],
    related: 'An X-Wing with one leg out of line. 2-String Kite is its cousin.'
  },
  twoStringKite: {
    easy: 'One digit has only two spots in a <b>row</b> and only two spots in a <b>column</b>. One end of each sits in the <b>same box</b> — that knot ties the two strings into a kite. One of the two far ends must be the digit, so the cell where those far ends <b>cross</b> can\'t be.',
    trick: 'A row string and a column string tied in one box → cut the digit where the far ends cross.',
    look: 'One digit. A row with two spots and a column with two spots, with one end of each in the same box.',
    mistakes: ['The two ends in the box must be different cells.', 'Only the crossing cell of the two far ends loses the digit.'],
    related: 'Like a Skyscraper, but one string is a row and one is a column.'
  },
  xyWing: {
    easy: 'Three cells, each with two notes. The middle one (<b>pivot</b>) has <b>X Y</b>. It sees one friend with <b>X Z</b> and another with <b>Y Z</b>. If pivot is X, the first friend is Z. If pivot is Y, the second friend is Z. <b>Either way someone is Z.</b> So any cell that sees both friends can\'t be Z.',
    trick: 'Pivot XY, wings XZ and YZ → Z is on a wing, so whoever sees both wings loses Z.',
    look: 'Cells with two notes. Find one that shares one digit with each of two others, while those two share a third digit Z.',
    mistakes: ['All three cells must have <b>exactly two</b> notes.', 'The pivot must see both wings. The wings don\'t need to see each other.'],
    related: 'XYZ-Wing (pivot has 3 notes). XY-Chain (a longer version).'
  },
  xyzWing: {
    easy: 'Like an XY-Wing, but the pivot has three notes <b>X Y Z</b>. Its wings are <b>X Z</b> and <b>Y Z</b>. Whatever the pivot is, Z ends up in one of the three cells. So a cell that sees <b>all three</b> can\'t be Z.',
    trick: 'XY-Wing with Z in the pivot too → only cells seeing all three lose Z.',
    look: 'A three-note cell that sees two two-note cells, all three sharing one digit Z.',
    mistakes: ['The target must see the pivot <b>and</b> both wings — usually it\'s in the pivot\'s box.'],
    related: 'XY-Wing.'
  },
  wWing: {
    easy: 'Two cells far apart, both with the same notes <b>X Y</b>. Somewhere a row, column or box has X in <b>only two spots</b> — one sees the first cell, one sees the second. They can\'t both be X (that unit would lose its X). So one of them is <b>Y</b>. Cells that see both can\'t be Y.',
    trick: 'Twin pairs joined by an X-bridge → Y is in one twin, so clear Y from cells seeing both.',
    look: 'Two cells with the same two notes that don\'t see each other. Then look for a two-spot link for one of the digits between them.',
    mistakes: ['The bridge unit must have <b>exactly two</b> spots for X, and each spot must see one twin.'],
    related: 'XY-Wing, Simple Colouring.'
  },
  simpleColoring: {
    easy: 'Pick one digit. Find units where it has <b>only two spots</b> — one of them is the digit, the other isn\'t. Join these pairs into a chain and paint them in turn: <b>green, blue, green, blue…</b> In the end <b>all greens are right or all blues are right</b>. A cell that sees a green <b>and</b> a blue can\'t be the digit.',
    trick: 'Two colours, one is true → a cell seeing both colours loses the digit.',
    look: 'One digit with many two-spot units. Draw the chain and colour it.',
    mistakes: ['Only link along units with exactly two spots.', 'If two cells of the same colour see each other, that colour is wrong — remove the digit from all cells of that colour.'],
    related: 'Skyscraper and 2-String Kite are short colour chains.'
  },
  xyChain: {
    easy: 'A line of cells with two notes each, where each cell sees the next and shares a digit with it, like dominoes. If the first cell is <b>not Z</b>, it knocks the next domino, and the next… until the last one <b>is Z</b>. So one of the two ends is always Z, and any cell that sees both ends can\'t be Z.',
    trick: 'Dominoes of two-note cells: start Z, end Z → clear Z from cells seeing both ends.',
    look: 'Puzzles with lots of two-note cells. Start from one and follow where it forces.',
    mistakes: ['Each step must go through the shared digit to the cell\'s <b>other</b> digit.'],
    related: 'An XY-Wing is a 3-cell XY-Chain.'
  },
  uniqueRect: {
    easy: 'Four cells form a rectangle in two boxes. If all four were only <b>A or B</b>, you could swap A and B and get <b>two answers</b>. A good Sudoku has <b>one answer</b>. So if three corners are only A B, the fourth corner must be <b>something else</b> — remove A and B from it.',
    trick: 'Three corners AB → the fourth corner can\'t be A or B.',
    look: 'Two-note cells with the same pair. Do three of them make three corners of a rectangle across exactly two boxes?',
    mistakes: ['The rectangle must sit in exactly <b>two boxes</b>.', 'The cells must be empty (not given).'],
    related: 'BUG+1 also uses "one answer only".'
  },
  bug: {
    easy: 'Almost every empty cell has <b>two notes</b>, and only one cell has <b>three</b>. If it were two, the grid would have two answers. So the extra digit is the answer: put in that cell the digit that appears <b>three times</b> in its row.',
    trick: 'All twos and one three → the three-note cell gets the digit that shows up 3 times.',
    look: 'Late in a puzzle when almost all cells have two notes.',
    mistakes: ['Check <b>every</b> empty cell: exactly one may have three notes; all others must have two.'],
    related: 'Unique Rectangle.'
  }
};
// merge into the lessons
self.LESSONS.forEach(l => { if (self.LESSON_EASY[l.id]) Object.assign(l, self.LESSON_EASY[l.id]); });
