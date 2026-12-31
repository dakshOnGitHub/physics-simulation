const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");



// ---------- settings to play with ----------
const RADIUS = 4;
const DISPLAY_RADIUS = 8     // size of each particle (pixels)
const SPACING = 10;   // gap between particles when they spawn (pixels)
const ROWS = 30;
const COLS = 30;
const ROWS_CLICK = 7
const COLS_CLICK = 7
const GRAVITY = 900;  // pixels/s^2
const DT = 1 / 60;    // time step (s)
const H = 20
const STIFFNESS = 1000;
const NEAR_STIFFNESS = 2000;
const REST_DENSITY = 2;
let VISCOCITY = 0.1;
let widthOffSet = 200
let heightOffSet = 200

canvas.width = window.innerWidth- widthOffSet;
canvas.height = window.innerHeight - heightOffSet;

// wall positions on the canvas (pixels)
let wallLeft = 100
let wallRight = canvas.width - 100
let wallTop = 100
let wallBottom = canvas.height - 100

// limits for dragging the walls (pixels)
const EDGE_GAP = 10          // closest a wall can get to the canvas edge
const MIN_BOX_WIDTH = 300
const MIN_BOX_HEIGHT = 200
const MAX_WALL_SPEED = 8     // furthest a wall can move in one frame

// ---------- one water particle ----------
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.oldX = x; // position at the start of the frame
        this.oldY = y;
        this.vx = 0;
        this.vy = 0;
    }

    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, DISPLAY_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = getColor(this)
        ctx.fill();


    }
}

let particles = [];
let running = true;

canvas.addEventListener("click", (event) => {
    if(!grabbedWall()){ // letting go of a wall also counts as a click, so skip those
        const x1 = event.offsetX - (COLS_CLICK * SPACING) / 2
        const y1 = event.offsetY
        for (let row = 0; row < ROWS_CLICK; row++) {
            for (let col = 0; col < COLS_CLICK; col++) {
                // the small random shift stops them stacking in perfect columns
                const x = x1 + col * SPACING + Math.random();
                const y = y1 + row * SPACING + Math.random();
                particles.push(new Particle(x, y));
            }
        }
    }
})

// ---------- create the starting block of water ----------
function reset() {
    particles = [];
    for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
            // the small random shift stops them stacking in perfect columns
            const x = wallLeft + 20 + col * SPACING + Math.random();
            const y = wallTop + 20 + row * SPACING + Math.random();
            particles.push(new Particle(x, y));
        }
    }
}

// ---------- step 1: apply gravity and move ----------
function moveParticles() {
    for (const p of particles) {
        p.vy += GRAVITY * DT;
        p.oldX = p.x;
        p.oldY = p.y;
        p.x += p.vx * DT;
        p.y += p.vy * DT;
    }
}

// ---------- step 2: push overlapping particles apart ----------
// This is the part to replace with real water behaviour later.
// It checks every pair, so it gets slow with lots of particles.
function pushApart() {
    for(let i = 0; i < particles.length; i++){
        let neighbors = getNeighbors(particles[i])
        for(let j = 0; j < neighbors.length; j++){
            const a = particles[i];
            const b = neighbors[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist === 0 || dist >= RADIUS * 2) continue; // not overlapping

            const overlap = RADIUS * 2 - dist;
            const nx = dx / dist; // direction from a to b
            const ny = dy / dist;

            // each particle moves half of the overlap
            a.x -= nx * overlap / 2;
            a.y -= ny * overlap / 2;
            b.x += nx * overlap / 2;
            b.y += ny * overlap / 2;
        }

    }
}

function relaxDensity(){
    for(const p of particles){
        let density = 0
        let nearDensity = 0

        for(const n of getNeighbors(p)){
            const dx = n.x - p.x;
            const dy = n.y - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if(dist == 0 || dist >= H){
                continue;
            }

            let closeness = 1 - dist / H

            density += closeness * closeness

            nearDensity += closeness ** 3
        }

        p.density = density

        for(const n of getNeighbors(p)){
            const dx = n.x - p.x;
            const dy = n.y - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist == 0 || dist >= H) {
                continue;
            }

            const closeness = 1 - dist / H;
            const nx = dx / dist;
            const ny = dy / dist;


            pressure =  STIFFNESS * (density - REST_DENSITY)
            nearPressure = NEAR_STIFFNESS * nearDensity 
            push = (DT ** 2) * (pressure * closeness + nearPressure * (closeness ** 2))


            p.x -= nx * push / 2;
            p.y -= ny * push / 2;
            n.x += nx * push / 2;
            n.y += ny * push / 2;
        }
    }
}

function applyViscosity(){
    for(const p of particles){
        let sumVx = 0;
        let sumVy = 0;
        let total = 0
        for(const n of getNeighbors(p)){
            let dist = Math.sqrt((p.x - n.x)**2 + (p.y - n.y) ** 2)
            if( dist == 0 ||dist >= H){
                continue;
            }
            let closeness = 1 - dist / H
            sumVx += closeness * n.vx
            sumVy += closeness * n.vy
            total += closeness
        }

        if(total == 0){
            continue
        }

        averageVelocityX = sumVx / total
        averageVelocityY = sumVy / total

        p.vx += (averageVelocityX - p.vx) * VISCOCITY
        p.vy += (averageVelocityY - p.vy) * VISCOCITY
    }

}

// ---------- step 3: keep particles on the screen ----------
function keepInside() {
    for (const p of particles) {
        p.x = Math.max(wallLeft + RADIUS, Math.min(wallRight - RADIUS, p.x));
        p.y = Math.max(wallTop + RADIUS, Math.min(wallBottom - RADIUS, p.y));
    }
}

// ---------- step 4: velocity = how far it really moved / time ----------
function updateVelocities() {
    for (const p of particles) {
        p.vx = (p.x - p.oldX) / DT;
        p.vy = (p.y - p.oldY) / DT;
    }
}

let grid = new Map();
function buildGrid(){
    grid.clear()
    for(const p of particles){
        let col = Math.floor(p.y/H)
        let row = Math.floor(p.x/H)
        const key = row + "," + col
        if(!grid.has(key)){
            grid.set(key, [])
        }
        grid.get(key).push(p)
    }

}

function getNeighbors(p){
    let col = Math.floor(p.y/H)
    let row = Math.floor(p.x/H)

    let neighbors = []

    //right of main
    if(grid.has((row + 1) + "," + col)){
        neighbors.push(...grid.get((row + 1) + "," + col))
    }

    //left of main
    if(grid.has((row - 1) + "," + col)){
        neighbors.push(...grid.get((row - 1) + "," + col))
    }

    //bottom of main
    if(grid.has((row) + "," + (col + 1))){
        neighbors.push(...grid.get((row) + "," + (col + 1)))
    }

    //top of main
    if(grid.has((row) + "," + (col - 1))){
        neighbors.push(...grid.get((row) + "," + (col - 1)))
    }

    //top right of main
    if(grid.has((row + 1) + "," + (col - 1))){
        neighbors.push(...grid.get((row + 1) + "," + (col - 1)))
    }

    //top left of main
    if(grid.has((row - 1) + "," + (col - 1))){
        neighbors.push(...grid.get((row - 1) + "," + (col - 1)))
    }

    //bottom right of main
    if(grid.has((row + 1) + "," + (col + 1))){
        neighbors.push(...grid.get((row + 1) + "," + (col + 1)))
    }

    //bottom left of main
    if(grid.has((row - 1) + "," + (col + 1))){
        neighbors.push(...grid.get((row - 1) + "," + (col + 1)))
    }
    if(grid.has(row + "," + col)){
        neighbors.push(...grid.get((row) + "," + col))
    }
    return neighbors
}

const MAX_SPEED = 600;
const SPEED_STEP = 50;
const speedColors = new Map();

for (let speed = 0; speed <= MAX_SPEED; speed += SPEED_STEP) {
    const t = speed / MAX_SPEED;            // 0 = slowest, 1 = fastest
    const red = Math.round(255 * t);
    const blue = Math.round(255 * (1 - t));
    speedColors.set(speed, `rgb(${red}, 60, ${blue})`);
}


function getColor(p) {
    const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
    const key = Math.min(MAX_SPEED, Math.floor(speed / SPEED_STEP) * SPEED_STEP);
    return speedColors.get(key);
}

// ---------- main loop ----------
function loop() {
    if (running) {
        moveWalls();
        moveParticles();
        buildGrid();
        relaxDensity();
        keepInside();
        updateVelocities();
        applyViscosity();
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // the tank background, then the water trimmed to stay inside it
    ctx.save();
    ctx.beginPath();
    ctx.rect(wallLeft, wallTop, wallRight - wallLeft, wallBottom - wallTop);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.clip();
    for (const p of particles) {
        p.draw();
    }
    ctx.restore();

    // the walls, on top of the water
    ctx.strokeStyle = "#51606f";
    ctx.lineWidth = 2;
    ctx.strokeRect(wallLeft, wallTop, wallRight - wallLeft, wallBottom - wallTop);

    requestAnimationFrame(loop);
}

// ---------- controls ----------
document.addEventListener("keydown", (e) => {
    if (e.key === "p") {
        running = !running;
    }
    if (e.key === "c") reset();
});

const slider = document.getElementById("viscosity");

const valueText = document.getElementById("viscosityValue");

slider.addEventListener("input", () => {
    VISCOCITY = Number(slider.value);
    valueText.textContent = slider.value;
});

const GRAB = 10;

canvas.addEventListener("mousemove", (event) => {
    if(dragging) return; // keep the resize cursor while dragging

    const x = event.offsetX;
    const y = event.offsetY;

    // is the mouse level with the box, not off past its ends?
    const withinX = x > wallLeft - GRAB && x < wallRight + GRAB;
    const withinY = y > wallTop - GRAB && y < wallBottom + GRAB;

    const nearLeft = Math.abs(x - wallLeft) < GRAB && withinY;
    const nearRight = Math.abs(x - wallRight) < GRAB && withinY;
    const nearTop = Math.abs(y - wallTop) < GRAB && withinX;
    const nearBottom = Math.abs(y - wallBottom) < GRAB && withinX;

    if ((nearLeft && nearTop) || (nearRight && nearBottom)) {
        canvas.style.cursor = "nwse-resize";   // ↘ corners
    } else if ((nearRight && nearTop) || (nearLeft && nearBottom)) {
        canvas.style.cursor = "nesw-resize";   // ↙ corners
    } else if (nearLeft || nearRight) {
        canvas.style.cursor = "ew-resize";     // ↔
    } else if (nearTop || nearBottom) {
        canvas.style.cursor = "ns-resize";     // ↕
    } else {
        canvas.style.cursor = "default";
    }
});

let dragging = false
let mouseX = 0
let mouseY = 0

// which walls the last mouse press grabbed (two of them for a corner)
let grabLeft = false
let grabRight = false
let grabTop = false
let grabBottom = false

function grabbedWall() {
    return grabLeft || grabRight || grabTop || grabBottom
}

canvas.addEventListener("mousedown", (event) => {
    mouseX = event.offsetX
    mouseY = event.offsetY

    const withinX = mouseX > wallLeft - GRAB && mouseX < wallRight + GRAB;
    const withinY = mouseY > wallTop - GRAB && mouseY < wallBottom + GRAB;

    grabLeft = Math.abs(mouseX - wallLeft) < GRAB && withinY;
    grabRight = Math.abs(mouseX - wallRight) < GRAB && withinY;
    grabTop = Math.abs(mouseY - wallTop) < GRAB && withinX;
    grabBottom = Math.abs(mouseY - wallBottom) < GRAB && withinX;

    dragging = grabbedWall()
})

canvas.addEventListener("mousemove", (event) => {
    mouseX = event.offsetX
    mouseY = event.offsetY
})

// on the window, so letting go outside the canvas still counts
window.addEventListener("mouseup", () => {
    dragging = false
})

// move a wall towards the target, but only up to MAX_WALL_SPEED,
// and never outside min and max
function stepWall(wall, target, min, max) {
    target = Math.max(min, Math.min(max, target))
    const step = Math.max(-MAX_WALL_SPEED, Math.min(MAX_WALL_SPEED, target - wall))
    return wall + step
}

function moveWalls() {
    if(!dragging) return

    if(grabLeft) wallLeft = stepWall(wallLeft, mouseX, EDGE_GAP, wallRight - MIN_BOX_WIDTH)
    if(grabRight) wallRight = stepWall(wallRight, mouseX, wallLeft + MIN_BOX_WIDTH, canvas.width - EDGE_GAP)
    if(grabTop) wallTop = stepWall(wallTop, mouseY, EDGE_GAP, wallBottom - MIN_BOX_HEIGHT)
    if(grabBottom) wallBottom = stepWall(wallBottom, mouseY, wallTop + MIN_BOX_HEIGHT, canvas.height - EDGE_GAP)
}

reset();
loop();
