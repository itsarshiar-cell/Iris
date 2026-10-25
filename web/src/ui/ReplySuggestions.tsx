// ReplySuggestions.tsx

// Goal: Full-reply suggestions from the server, selectable with one dwell.

// Planned:
// - Shows the latest { type: 'suggestions' } replies, slot i is the gaze target "reply:i"
// - Selecting one fills the composer (so the user can edit) or sends it right away (decide by testing)
// - Clears when a new transcript arrives, until new suggestions come in
