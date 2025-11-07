# Collaborative Canvas

A real-time, multi-room collaborative drawing application built with Node.js, Socket.io, and Vanilla HTML5 Canvas.

## Features

* **Real-time Drawing:** See other users' strokes appear live.
* **Multiple Tools:** Pen, Marker (with opacity), and Eraser.
* **Room System:** Create or join unique rooms via URL (`?room=my-room-name`).
* **Global State:** Undo, Redo, and Clear actions are synced for all users in a room.
* **User Cursors:** See the cursors and names of other online users.
* **Persistence:** Drawings are saved on the server and reloaded when users join.
* **Export:** Save your drawing as a PNG.

## Technical Stack

* **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6 Modules)
* **Backend:** Node.js, Express.js
* **Real-time:** Socket.io

This project was built without any frontend frameworks (React, Vue) or canvas libraries to focus on core JavaScript and Canvas API skills.

## Setup & Running

1.  Clone the repository.
2.  Install server dependencies:
    ```bash
    npm install
    ```
3.  Start the server:
    ```bash
    node server/server.js
    ```
4.  The server will be running on `http://localhost:3000`.

## How to Test

1.  Open `http://localhost:3000?room=test-room-1` in a browser tab.
2.  Enter a username and join.
3.  Open `http://localhost:3000?room=test-room-1` in a *second* browser tab (or another device).
4.  Enter a different username and join.
5.  Draw on one canvas. The drawing will appear on the other. Test the undo, redo, and clear buttons.
6.  Now open `http://localhost:3000?room=test-room-2`. This will be a separate, blank canvas.

## Time Spent

it took me 2 days to complete this project.