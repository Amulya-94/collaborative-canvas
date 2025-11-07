// --- Helper function to get the room ID from the URL ---
function getRoomId() {
    // Get room from URL query (e.g., ?room=my-room-name)
    const params = new URLSearchParams(window.location.search);
    let room = params.get('room');
    if (!room || room.trim() === '') {
        room = 'default'; // Fallback to a 'default' room
    }
    return room;
}

// This object will store the cursor elements
const cursors = {};


// --- Main application logic, runs after page loads ---
window.addEventListener('load', () => {
    
    // --- Get all canvas and UI elements ---
    const canvas = document.getElementById('drawingCanvas');
    const ctx = canvas.getContext('2d');
    
    canvas.width = 800;
    canvas.height = 600;

    // --- State variables ---
    let isDrawing = false;
    let currentDrawMode = 'source-over';
    let currentOpacity = 1.0; // Our new state for opacity
    let currentStroke = {};
    
    // --- Tool References ---
    const colorPicker = document.getElementById('colorPicker');
    const strokeWidth = document.getElementById('strokeWidth');
    const penBtn = document.getElementById('penBtn');
    const markerBtn = document.getElementById('markerBtn');
    const eraserBtn = document.getElementById('eraserBtn');
    const clearBtn = document.getElementById('clearBtn');
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    const saveBtn = document.getElementById('saveBtn');

    // --- Modal References ---
    const userModal = document.getElementById('userModal');
    const usernameInput = document.getElementById('usernameInput');
    const joinBtn = document.getElementById('joinBtn');
    
    // --- Set initial canvas settings ---
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // --- Modal Logic ---
    joinBtn.addEventListener('click', () => {
        const username = usernameInput.value.trim();
        const roomId = getRoomId(); // Get room from URL

        if (username && roomId) {
            emitRoomJoin(roomId, username);
            userModal.style.display = 'none';
        } else {
            alert('Please enter a name!');
        }
    });
    
    // --- Drawing Functions ---
    // Updated startDraw to include opacity
    function startDraw(e) {
        isDrawing = true;
        const x = e.offsetX;
        const y = e.offsetY;
        currentStroke = {
            color: colorPicker.value,
            width: strokeWidth.value,
            mode: currentDrawMode,
            opacity: currentOpacity, // <-- Store opacity
            points: [ { x, y } ]
        };
        emitDrawEvent({
            type: 'start', x, y,
            color: currentStroke.color,
            width: currentStroke.width,
            mode: currentStroke.mode,
            opacity: currentStroke.opacity // <-- Emit opacity
        });
    }
    
    // Updated draw to set opacity and emit it
    function draw(e) {
        if (!isDrawing) return; 
        const lastPoint = currentStroke.points[currentStroke.points.length - 1];
        
        // --- Set Opacity, Mode, and Style ---
        ctx.globalAlpha = currentStroke.opacity; // <-- Use opacity
        ctx.globalCompositeOperation = currentStroke.mode;
        ctx.strokeStyle = currentStroke.color;
        ctx.lineWidth = currentStroke.width;
        
        ctx.beginPath();
        ctx.moveTo(lastPoint.x, lastPoint.y);
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.stroke();

        // --- Reset Opacity ---
        ctx.globalAlpha = 1.0; // <-- Reset for UI
        
        const newPoint = { x: e.offsetX, y: e.offsetY };
        currentStroke.points.push(newPoint);
        
        emitDrawEvent({
            type: 'move',
            fromX: lastPoint.x, fromY: lastPoint.y,
            toX: newPoint.x, toY: newPoint.y,
            color: currentStroke.color,
            width: currentStroke.width,
            mode: currentStroke.mode,
            opacity: currentStroke.opacity // <-- Emit opacity
        });
    }
    
    function stopDraw() {
        if (!isDrawing) return;
        isDrawing = false;
        if (currentStroke.points && currentStroke.points.length > 1) {
            emitEndStroke(currentStroke);
        }
        currentStroke = {};
        emitDrawEvent({ type: 'end' });
    }

    // --- Event Listeners for mouse/touch ---
    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', draw);
    canvas.addEventListener('mouseup', stopDraw);
    canvas.addEventListener('mouseleave', stopDraw);

    // --- 🎨 NEW Tool Selection Logic ---

    // This function handles switching tools, cursors, and active styles
    function setActiveTool(tool) {
        // 1. Clear active state from ALL tools
        penBtn.classList.remove('active-tool');
        markerBtn.classList.remove('active-tool');
        eraserBtn.classList.remove('active-tool');
        
        // 2. Set the new active tool
        if (tool === 'pen') {
            currentDrawMode = 'source-over';
            currentOpacity = 1.0; // Full opacity
            canvas.style.cursor = 'crosshair';
            penBtn.classList.add('active-tool'); // Highlight button
        } else if (tool === 'marker') {
            currentDrawMode = 'source-over';
            currentOpacity = 0.3; // Semi-transparent
            canvas.style.cursor = 'crosshair';
            markerBtn.classList.add('active-tool'); // Highlight button
        } else if (tool === 'eraser') {
            currentDrawMode = 'destination-out';
            currentOpacity = 1.0; // Eraser needs full opacity
            canvas.style.cursor = 'grab';
            eraserBtn.classList.add('active-tool'); // Highlight button
        }
    }

    // --- Updated Event Listeners for Toolbar ---
    
    penBtn.addEventListener('click', () => {
        setActiveTool('pen');
    });

    markerBtn.addEventListener('click', () => {
        setActiveTool('marker');
    });

    eraserBtn.addEventListener('click', () => {
        setActiveTool('eraser');
    });

    // When color is changed, auto-select the pen tool
    colorPicker.addEventListener('input', () => {
        setActiveTool('pen');
    });
    
    // --- Other Toolbar Listeners (no change) ---
    clearBtn.addEventListener('click', () => { emitClear(); });
    undoBtn.addEventListener('click', emitUndo);
    redoBtn.addEventListener('click', emitRedo);
    
    // --- Event Listener for Save Button (no change) ---
    saveBtn.addEventListener('click', () => {
        const dataUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = 'my-drawing.png';
        link.click();
    });

    // --- Cursor Position Emitter (no change) ---
    document.addEventListener('mousemove', (e) => {
        if (userModal.style.display === "none") {
            emitCursorMove({ x: e.clientX, y: e.clientY });
        }
    });

    // --- Set default tool on load ---
    setActiveTool('pen'); // Set Pen as the default

}); // <-- END of window.addEventListener('load')


// ==========================================================
// FUNCTIONS CALLED BY WEBSOCKET.JS (Listeners)
// These must be outside the 'load' event to be global
// ==========================================================

// --- Updated Network Drawing for Opacity ---
window.drawFromNetwork = (event) => {
    const canvas = document.getElementById('drawingCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const originalColor = ctx.strokeStyle;
    const originalWidth = ctx.lineWidth;
    const originalMode = ctx.globalCompositeOperation;
    const originalAlpha = ctx.globalAlpha; // <-- Store original opacity
    
    if (event.type === 'move') {
        ctx.globalAlpha = event.opacity || 1.0; // <-- Set received opacity
        ctx.globalCompositeOperation = event.mode;
        ctx.strokeStyle = event.color;
        ctx.lineWidth = event.width;
        ctx.beginPath();
        ctx.moveTo(event.fromX, event.fromY);
        ctx.lineTo(event.toX, event.toY);
        ctx.stroke();
    }
    
    // Reset to local values
    ctx.strokeStyle = originalColor;
    ctx.lineWidth = originalWidth;
    ctx.globalCompositeOperation = originalMode;
    ctx.globalAlpha = originalAlpha; // <-- Reset opacity
};

// --- Updated Redraw All for Opacity ---
window.redrawAll = (history) => {
    const canvas = document.getElementById('drawingCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const originalAlpha = ctx.globalAlpha; // <-- Store original opacity
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const op of history) {
        if (op.type === 'stroke') {
            ctx.globalAlpha = op.opacity || 1.0; // <-- Set opacity from history
            ctx.globalCompositeOperation = op.mode;
            ctx.strokeStyle = op.color;
            ctx.lineWidth = op.width;
            if (op.points && op.points.length > 1) {
                ctx.beginPath();
                ctx.moveTo(op.points[0].x, op.points[0].y);
                for (let i = 1; i < op.points.length; i++) {
                    ctx.lineTo(op.points[i].x, op.points[i].y);
                }
                ctx.stroke();
            }
        } else if (op.type === 'clear') {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
    }
    
    ctx.globalAlpha = originalAlpha; // <-- Reset opacity
};

// --- Function to build the User List ---
window.updateUserList = (userMap) => {
    const userListUL = document.getElementById('userListUL');
    if (!userListUL) return;

    userListUL.innerHTML = ''; // Clear the list
    
    for (const id in userMap) {
        const user = userMap[id];
        const li = document.createElement('li');
        li.innerText = user.username;
        userListUL.appendChild(li);
        
        if (typeof socket !== 'undefined' && socket.id === id) {
            const youBadge = document.createElement('span');
            youBadge.innerText = ' (You)';
            youBadge.style.color = '#888';
            youBadge.style.fontSize = '0.9em';
            li.appendChild(youBadge);
        }
    }
};

// --- Cursor Display Logic (FIXED) ---
window.updateCursor = (id, x, y, username) => {
    let cursor = cursors[id];
    if (!cursor) {
        cursor = document.createElement('div');
        cursor.className = 'network-cursor';
        
        const label = document.createElement('span');
        cursor.appendChild(label);
        document.body.appendChild(cursor);
        cursors[id] = cursor;
    }
    
    const label = cursor.querySelector('span');
    label.innerText = username ? username : id.substring(0, 4);
    
    cursor.style.left = `${x}px`;
    cursor.style.top = `${y}px`; // <-- This line is now correct
};

window.removeCursor = (id) => {
    const cursor = cursors[id];
    if (cursor) {
        cursor.remove();
        delete cursors[id];
    }
};