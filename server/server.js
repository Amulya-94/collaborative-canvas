const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const path = require('path');
const drawingState = require('./drawing-state');

// Load all histories from disk
drawingState.loadHistory();

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const clientPath = path.join(__dirname, '../client');
app.use(express.static(clientPath));

// --- THE BIG CHANGE ---
// We no longer store a single 'users' object.
// We store a 'rooms' object that contains the users for each room.
// { "room1": { users: { "socketId": { ... } } } }
const rooms = {};

// Helper function to get or create a room
function getRoom(roomId) {
    if (!rooms[roomId]) {
        rooms[roomId] = { users: {} };
    }
    return rooms[roomId];
}

io.on('connection', (socket) => {
    console.log('A user connected. Waiting for room join...');

    // --- New Room-Joining Logic ---
    // We replace 'user:joined' with 'room:join'
    // This is now the *first* thing a client must do.
    socket.on('room:join', ({ roomId, username }) => {
        // 1. Join the Socket.io room
        socket.join(roomId);
        
        // 2. Store roomId and username on the socket for later
        socket.roomId = roomId;
        socket.username = username;

        // 3. Get the room and add the user
        const room = getRoom(roomId);
        room.users[socket.id] = { username };
        
        console.log(`User ${username} (${socket.id}) joined room: ${roomId}`);

        // 4. Send this user the history *for this room*
        socket.emit('canvas:load', drawingState.getHistory(roomId));

        // 5. Send the new user list *only to this room*
        io.to(roomId).emit('user:list', room.users);
    });

    // --- All other events are now room-specific ---

    socket.on('draw', (data) => {
        if (!socket.roomId) return; // Ignore if not in a room
        // Broadcast *only to the sender's room*
        socket.broadcast.to(socket.roomId).emit('draw', data);
    });

    socket.on('draw:end_stroke', (stroke) => {
        if (!socket.roomId) return;
        drawingState.addOperation(socket.roomId, { type: 'stroke', ...stroke });
    });

    socket.on('history:clear', () => {
        if (!socket.roomId) return;
        drawingState.addOperation(socket.roomId, { type: 'clear' });
        // Broadcast redraw *only to this room*
        io.to(socket.roomId).emit('canvas:redraw', drawingState.getHistory(socket.roomId));
    });

    socket.on('history:undo', () => {
        if (!socket.roomId) return;
        drawingState.undo(socket.roomId);
        io.to(socket.roomId).emit('canvas:redraw', drawingState.getHistory(socket.roomId));
    });

    socket.on('history:redo', () => {
        if (!socket.roomId) return;
        drawingState.redo(socket.roomId);
        io.to(socket.roomId).emit('canvas:redraw', drawingState.getHistory(socket.roomId));
    });

    socket.on('cursor:move', (data) => {
        if (!socket.roomId) return;
        socket.broadcast.to(socket.roomId).emit('cursor:move', {
            id: socket.id,
            x: data.x,
            y: data.y,
            username: socket.username
        });
    });

    socket.on('disconnect', () => {
        if (!socket.roomId) {
            console.log('A user disconnected (was not in a room).');
            return; // Not in a room, nothing to do
        }

        const room = getRoom(socket.roomId);
        const username = room.users[socket.id]?.username || 'A user';
        console.log(`${username} (${socket.id}) disconnected from room: ${socket.roomId}`);

        delete room.users[socket.id];

        // Broadcast the new user list *only to this room*
        io.to(socket.roomId).emit('user:list', room.users);
        
        // Broadcast the cursor removal *only to this room*
        socket.broadcast.to(socket.roomId).emit('user:disconnect', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});