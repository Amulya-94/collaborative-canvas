# Architecture Documentation

## Data Flow: Drawing Event

This diagram explains the flow of a single drawing segment from one user to another.

1.  **Client A:** User moves mouse (`mousemove`).
2.  **`canvas.js`:** The `draw()` function captures the `offsetX`/`offsetY`.
3.  **`canvas.js`:** `ctx.lineTo()` draws the segment locally for immediate feedback.
4.  **`websocket.js`:** `emitDrawEvent()` sends a JSON object to the server:
    `{ type: 'move', fromX, fromY, toX, toY, color, width, opacity, mode }`
5.  **`server.js`:** The server receives the `'draw'` event.
6.  **`server.js`:** The server *broadcasts* this event to all other clients in the same room:
    `socket.broadcast.to(socket.roomId).emit('draw', data)`
7.  **Client B:** `websocket.js` receives the `'draw'` event.
8.  **`canvas.js`:** The `window.drawFromNetwork(data)` function is called.
9.  **`canvas.js`:** `ctx.lineTo()` draws the segment from Client A onto Client B's canvas.

## WebSocket Protocol

| Event Name | Sender | Receiver | Data | Description |
| :--- | :--- | :--- | :--- | :--- |
| `room:join` | Client | Server | `{ roomId, username }` | Add user to a room, announce them. |
| `canvas:load` | Server | Client | `History[]` | Sent once to a new user to draw the full history. |
| `canvas:redraw` | Server | All Clients | `History[]` | Sent after undo/redo/clear to force a full redraw. |
| `user:list` | Server | All Clients | `UserMap{}` | Sends the new list of users in a room. |
| `draw` | Client | Server | `StrokeSegment{}` | A "live" segment of a drawing. |
| `draw` | Server | Clients | `StrokeSegment{}` | The server broadcasting that segment to others. |
| `draw:end_stroke` | Client | Server | `Stroke{}` | The full stroke, sent to be saved in history. |
| `history:clear` | Client | Server | (none) | Request to clear the canvas. |
| `history:undo` | Client | Server | (none) | Request to undo the last operation. |
| `history:redo` | Client | Server | (none) | Request to redo the last undone operation. |
| `cursor:move` | Client | Server | `{ x, y }` | Sent to update the user's cursor position. |

## Undo/Redo Strategy

The Global Undo/Redo feature is handled **entirely by the server** to ensure perfect state synchronization.

1.  **State:** The `server/drawing-state.js` file maintains the state for *all* rooms. The primary state consists of a `history` array (the "undo" stack) and a `redoStack` array.
2.  **Draw:** When a user finishes a stroke (`draw:end_stroke`), the full stroke object is pushed onto the `history` array, and the `redoStack` is cleared.
3.  **Undo:** When a client sends `history:undo`:
    * The server `pop()`s the last operation from the `history` array.
    * It `push()`es that operation onto the `redoStack`.
    * It emits a `canvas:redraw` event to all clients with the *new, shorter* history array.
4.  **Redo:** When a client sends `history:redo`:
    * The server `pop()`s the last operation from the `redoStack`.
    * It `push()`es that operation back onto the `history` array.
    * It emits a `canvas:redraw` event to all clients with the *new, longer* history array.

This strategy prevents conflicts, as the server is the single source of truth for the canvas state.

## Conflict Resolution

Our conflict resolution strategy is **Last-Write-Wins (LWW)**. The server processes all incoming draw events (`draw`) and history events (`draw:end_stroke`) in the exact order they are received (first-in, first-out). There is no complex merging or conflict resolution (like CRDTs). This is an efficient and standard model for an application of this scale.