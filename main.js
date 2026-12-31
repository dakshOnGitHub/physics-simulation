const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;


class ball {
    vy = 0;  // vertical velocity
    vx = 0;  // horizontal velocity
    g = 900; // acceleration due to gravity (pixels/s^2)
    PE = 0; // potential energy
    m = 1;  // mass of the ball (kg)
    dt = 1/60;  // time step (s)
    KE = 0.5 * this.m * this.vy ** 2;  // kinetic energy
    elasticity = 0.75;  // coefficient of restitution (bounciness)
    fc = 0.99; // rolling friction coefficient

    constructor(x, y, radius, color){ // constructor for the ball class
        this.x = x;
        this.y = y;
        this.radius = radius;
        this.color = color;
        this.PE = this.m * this.g * (canvas.height - this.y - this.radius); // initial potential energy based on height
    } 

    horizontalPush(vx){ // method to apply horizontal velocity to the ball
        this.vx = vx;
    }

    verticalPush(vy){ // method to apply vertical velocity to the ball
        this.vy = vy;
    }

    draw(){ // method to draw the ball on the canvas
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
    }

    touchingBorderY(){ // method to check if the ball is touching the top or bottom border of the canvas
        if(this.y - this.radius <= 0 || this.y + this.radius >= canvas.height){
            return true;
        }
        return false;
    }

    touchingBorderX(){  // method to check if the ball is touching the left or right border of the canvas
        if(this.x - this.radius <= 0 || this.x + this.radius >= canvas.width){
            return true;
        }
        return false;
    }

    isCollidingWith(otherBall){ // method to check if the ball is colliding with another ball
        const dx = this.x - otherBall.x;
        const dy = this.y - otherBall.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        return distance < this.radius + otherBall.radius;
    }

    move(){
        const onGround = this.vy === 0 && this.y + this.radius >= canvas.height;

        if(!onGround){
            this.vy += this.g * this.dt; // update vertical velocity based on gravity
            this.y += this.vy * this.dt;  // update vertical position based on vertical velocity
        } else {
            this.vx *= this.fc; // rolling friction slows it down gradually
            if(Math.abs(this.vx) < 1) this.vx = 0;
        }
        this.x += this.vx * this.dt;  // update horizontal position based on horizontal velocity

        if(this.y + this.radius >= canvas.height && this.vy > 0){ // hit floor while falling
            this.y = canvas.height - this.radius;
            this.vy = -this.vy * Math.sqrt(this.elasticity);

        }

        if(this.y - this.radius <= 0 && this.vy < 0){ // hit ceiling while moving up
            this.y = this.radius;
            this.vy = -this.vy; // reverse vertical velocity and reduce based on elasticity
        }

        if(this.x - this.radius <= 0 && this.vx < 0){ // hit left wall while moving left
            this.x = this.radius;
            this.vx = -this.vx * this.elasticity; // reverse horizontal velocity and reduce based on elasticity
        }
        if(this.x + this.radius >= canvas.width && this.vx > 0){ // hit right wall while moving right
            this.x = canvas.width - this.radius;
            this.vx = -this.vx * this.elasticity; // reverse horizontal velocity and reduce based on elasticity
        }
    }
}   

const balls = []; // array to hold all the balls
running = true; // variable to control whether the simulation is running or paused

function loop(){ // main animation loop
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if(running){
            for(const ball of balls){
                ball.move();
            }

            for(let i = 0; i < balls.length; i++){
                for(let j = i + 1; j < balls.length; j++){
                    if(balls[i].isCollidingWith(balls[j])){
                        const dx = balls[j].x - balls[i].x;
                        const dy = balls[j].y - balls[i].y;
                        const dist = Math.sqrt(dx ** 2 + dy ** 2);
                        if(dist === 0) continue; // same spot, no direction to push

                        const overlap = balls[i].radius + balls[j].radius - dist;
                        const nx = dx / dist;
                        const ny = dy / dist;

                        balls[i].x -= nx * overlap / 2;
                        balls[i].y -= ny * overlap / 2;
                        balls[j].x += nx * overlap / 2;
                        balls[j].y += ny * overlap / 2;
                        const a = balls[i];
                        const b = balls[j];

                        const v1n = a.vx * nx + a.vy * ny; // speed of a along the normal
                        const v2n = b.vx * nx + b.vy * ny; // speed of b along the normal

                        if(v1n - v2n > 0){ // only bounce if moving toward each other
                            const v1nNew = a.elasticity * v2n; // equal mass: swap normal speeds, with energy loss
                            const v2nNew = b.elasticity * v1n;

                            a.vx += (v1nNew - v1n) * nx;
                            a.vy += (v1nNew - v1n) * ny;
                            b.vx += (v2nNew - v2n) * nx;
                            b.vy += (v2nNew - v2n) * ny;
                        }
                    }
                }
            }
        }

        for(const ball of balls){
            ball.draw();
        }

        if(dragging){ // draw a line from the drag start to the mouse
            ctx.beginPath();
            ctx.moveTo(initX, initY);
            ctx.lineTo(mouseX, mouseY);
            ctx.stroke();
        }
        requestAnimationFrame(loop);
}

let dragging = false; // variable to track whether the user is currently dragging the mouse to create a new ball
let initX = 0; // variable to store the initial x-coordinate of the mouse when the user starts dragging
let initY = 0; //   variable to store the initial y-coordinate of the mouse when the user starts dragging
let mouseX = 0; // current mouse x-coordinate
let mouseY = 0; // current mouse y-coordinate

canvas.addEventListener("mousemove", (e) => { // track the mouse so the drag line can follow it
    mouseX = e.offsetX;
    mouseY = e.offsetY;
});

canvas.addEventListener("mousedown", (e) => { // event listener for when the user presses the mouse button down
    if (e.button === 0) {
        dragging = true;
        initX = e.offsetX;
        initY = e.offsetY;
        mouseX = e.offsetX;
        mouseY = e.offsetY;
    }
});
document.addEventListener("keydown", (e) => { // event listener for when the user presses a key on the keyboard
    if(e.key === "p"){ // event listener for when the user presses the "p" key to pause or resume the simulation
        console.log("Paused");
        running = !running;
    }

    if(e.key === "c"){ // event listener for when the user presses the "c" key to clear all balls from the canvas
        console.log("Reset");
        balls.length = 0;
    }
});
i=0;
const color = [
  "#FF0000",
  "#FF0F00",
  "#FF1E00",
  "#FF2D00",
  "#FF3C00",
  "#FF4B00",
  "#FF5A00",
  "#FF6900",
  "#FF7800",
  "#FF8700",
  "#FF9600",
  "#FFA500",
  "#FFB400",
  "#FFC300",
  "#FFD200",
  "#FFE100",
  "#FFF000",
  "#FFFF00",
];
canvas.addEventListener("mouseup", (e) => { // event listener for when the user releases the mouse button
    if (!dragging) return;
    dragging = false;
    const horizontalVelocity = -(e.offsetX - initX) * 5; // calculate the horizontal velocity based on the distance the mouse was dragged
    const verticalVelocity = -(e.offsetY - initY) * 5; // calculate the vertical velocity based on the distance the mouse was dragged
    const newBall = new ball(initX, initY, 20, color[i]); // create a new ball at the initial mouse position with a radius of 20 and a random color
    i++;
    if(i >= color.length){
        i = 0;
    }
    newBall.horizontalPush(horizontalVelocity); // apply the calculated horizontal velocity to the new ball
    balls.push(newBall); // add the new ball to the array of balls
    newBall.verticalPush(verticalVelocity); // apply the calculated vertical velocity to the new ball
});
loop(); 