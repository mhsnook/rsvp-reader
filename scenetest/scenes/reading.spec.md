# Reading

## pasted text opens on the first word
reader:
- openTo /
- see input-screen
- typeInto paste-input 'alpha beta gamma delta. epsilon zeta eta theta.'
- click start-reading
- see read-screen
- see sentence-list
- scope word-display
- seeText alpha

## playing runs to the last word and stops
reader:
- openTo /
- typeInto paste-input 'alpha beta gamma delta. epsilon zeta.'
- click start-reading
- pressKey Space
- see Pause
- scope word-display
- seeText zeta.
- up
- see Play

## keyboard shortcuts change speed, skip and pause
reader:
- openTo /
- typeInto paste-input 'w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14 w15 w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30 w31 w32 w33 w34 w35 w36 w37 w38 w39.'
- click start-reading
- seeText 300 wpm
- pressKey ArrowUp
- seeText 320 wpm
- pressKey ArrowDown
- pressKey ArrowDown
- seeText 280 wpm
// ArrowRight skips five seconds of words: 280 wpm → 23 words
- pressKey ArrowRight
- scope word-display
- seeText w23
- up
- pressKey ArrowLeft
- scope word-display
- seeText w0

## focus mode hides the panels and Escape brings them back
reader:
- openTo /
- typeInto paste-input 'alpha beta gamma delta. epsilon zeta eta theta.'
- click start-reading
- see sentence-list
- pressKey f
- notSee sentence-list
- notSee progress-panel
- see exit-focus
- pressKey Escape
- see sentence-list
- pressKey f
- click exit-focus
- see progress-panel

## jumping to a word index from the progress panel
reader:
- openTo /
- typeInto paste-input 'w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11 w12 w13 w14.'
- click start-reading
- click word-count
- typeInto jump-input 7
- pressKey Enter
- scope word-display
- seeText w7
- up
- seeText 7 / 15 words

## typing in the jump box does not trigger reader shortcuts
reader:
- openTo /
- typeInto paste-input 'w0 w1 w2 w3 w4 w5 w6 w7 w8 w9.'
- click start-reading
- click word-count
- typeInto jump-input 3
- pressKey ArrowLeft
- pressKey f
- see sentence-list
- see jump-input

## clicking a sentence jumps to its first word
reader:
- openTo /
- typeInto paste-input 'First sentence here. Second one starts now. Third and last.'
- click start-reading
- click sentence-list 7 sentence
- scope word-display
- seeText Third

## chunk size shows several words at once
reader:
- openTo /
- typeInto paste-input 'alpha beta gamma delta. epsilon zeta eta theta.'
- click start-reading
- click chunk-picker 3
- scope word-display
- seeText alpha beta gamma
