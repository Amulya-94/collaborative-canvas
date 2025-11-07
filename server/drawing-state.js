const fs = require('fs');
const path = require('path');

const historyFilePath = path.join(__dirname, 'drawing-history.json');

// --- THE BIG CHANGE ---
// Instead of one array, 'allHistories' is now an OBJECT.
// The KEY is the 'roomId', and the VALUE is the state for that room.
// {
//   "room1": { history: [], redoStack: [] },
//   "room2": { history: [], redoStack: [] }
// }
let allHistories = {};

let saveTimeout = null;

// --- Helper function to get or create a room's state ---
function getRoomState(roomId) {
    if (!allHistories[roomId]) {
        // If this room is new, create its default state
        allHistories[roomId] = {
            history: [],
            redoStack: []
        };
    }
    return allHistories[roomId];
}

// --- Save & Load (Slightly modified) ---
function saveHistory() {
    if (saveTimeout) {
        clearTimeout(saveTimeout);
    }
    saveTimeout = setTimeout(() => {
        console.log('Saving all room histories to disk...');
        try {
            // We now save the *entire* allHistories object
            const data = JSON.stringify(allHistories, null, 2);
            fs.writeFileSync(historyFilePath, data, 'utf8');
            console.log('Histories saved successfully.');
        } catch (err) {
            console.error('Error saving history:', err);
        }
        saveTimeout = null;
    }, 1000);
}

function loadHistory() {
    try {
        if (fs.existsSync(historyFilePath)) {
            console.log('Loading all room histories from disk...');
            const data = fs.readFileSync(historyFilePath, 'utf8');
            allHistories = JSON.parse(data);
            console.log(`Loaded histories for ${Object.keys(allHistories).length} rooms.`);
        } else {
            console.log('No history file found. Starting fresh.');
            allHistories = {};
        }
    } catch (err) {
        console.error('Error loading history:', err);
        allHistories = {};
    }
}

// --- History Functions (Now require a roomId) ---

function addOperation(roomId, op) {
    const room = getRoomState(roomId);
    room.history.push(op);
    room.redoStack = []; // New operation clears redo stack
    saveHistory();
}

function undo(roomId) {
    const room = getRoomState(roomId);
    if (room.history.length === 0) return;
    const lastOp = room.history.pop();
    room.redoStack.push(lastOp);
    saveHistory();
}

function redo(roomId) {
    const room = getRoomState(roomId);
    if (room.redoStack.length === 0) return;
    const lastRedoOp = room.redoStack.pop();
    room.history.push(lastRedoOp);
    saveHistory();
}

function getHistory(roomId) {
    return getRoomState(roomId).history;
}

// Export all our functions
module.exports = {
    addOperation,
    undo,
    redo,
    getHistory,
    loadHistory // This one is still global
};