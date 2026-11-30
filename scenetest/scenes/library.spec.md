# Library and settings

## going back keeps the place, and resume returns to it
reader:
- openTo /
- typeInto paste-input 'w0 w1 w2 w3 w4 w5 w6 w7 w8 w9 w10 w11.'
- click start-reading
- click word-count
- typeInto jump-input 6
- pressKey Enter
- click back-button
- see input-screen
- scope continue-reading
- seeText w0 w1 w2 w3 w4…
- seeText 50% · 12 words · 300 wpm
- click resume
- up
- scope word-display
- seeText w6

## the saved list and position survive a reload
reader:
- openTo /
- typeInto paste-input 'w0 w1 w2 w3 w4 w5 w6 w7 w8 w9.'
- click start-reading
- click word-count
- typeInto jump-input 4
- pressKey Enter
- click back-button
- reload
- click continue-reading resume
- scope word-display
- seeText w4

## palette, font and chunk size are remembered after a reload
reader:
- openTo /
- click palette-toggle
- seeText ☀ light
- click font-button
- see font-picker
- click font-picker serif
- notSee font-picker
- typeInto paste-input 'alpha beta gamma delta. epsilon zeta.'
- click start-reading
- click chunk-picker 3
- reload
- seeText ☀ light
- typeInto paste-input 'alpha beta gamma delta. epsilon zeta.'
- click start-reading
- scope word-display
- seeText alpha beta gamma

## the info dialog opens and closes
reader:
- openTo /
- click info-button
- scope info-modal
- seeText What is RSVP?
- click close-modal
- up
- notSee info-modal
