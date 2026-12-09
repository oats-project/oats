## Fixed

- **Super+C and Super+V copy and paste in a Desktop terminal on Omarchy.**
  Omarchy sends them to the Desktop's window as Ctrl+C and Ctrl+V, so Super+C
  stopped the agent with the interrupt and Super+V pasted no text. On Linux
  the Desktop now reads a Ctrl+C or a Ctrl+V that arrives while Super is held
  as Super's: in a terminal, Super+C copies the selection and Super+V pastes,
  as Ctrl+Shift+C and Ctrl+Shift+V do, and neither reaches the program. A
  Ctrl+C pressed without Super is still the interrupt
  ([desktop-keyboard.md](../../packages/desktop/docs/desktop-keyboard.md)).
