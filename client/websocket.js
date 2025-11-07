const socket = io();

socket.on('connect', () => {
    console.log('Connected to server! My Socket ID:', socket.id);
});

// --- Emitters (Sending data to server) ---

function emitDrawEvent(data) {
    socket.emit('draw', data);
}

function emitEndStroke(stroke) {
    socket.emit('draw:end_stroke', stroke);
}

function emitCursorMove(data) {
    socket.emit('cursor:move', data);
}

function emitUndo() {
    socket.emit('history:undo');
}

function emitRedo() {
    socket.emit('history:redo');
}

function emitClear() {
    socket.emit('history:clear');
}

function emitRoomJoin(roomId, username) {
    socket.emit('room:join', { roomId, username });
}


// --- Listeners (Receiving data from server) ---

socket.on('draw', (data) => {
    if (window.drawFromNetwork) {
        window.drawFromNetwork(data);
    }
});

socket.on('cursor:move', (data) => {
    if (window.updateCursor) {
        window.updateCursor(data.id, data.x, data.y, data.username);
    }
});

socket.on('user:disconnect', (userId) => {
    if (window.removeCursor) {
        window.removeCursor(userId);
    }
});

socket.on('canvas:load', (history) => {
    if (window.redrawAll) {
        console.log('Loading full history...');
        window.redrawAll(history);
    }
});

socket.on('canvas:redraw', (history) => {
    if (window.redrawAll) {
        console.log('Redrawing canvas from history...');
        window.redrawAll(history);
    }
});

socket.on('user:list', (userMap) => {
    if (window.updateUserList) {
        window.updateUserList(userMap);
    }
});