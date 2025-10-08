import Grid from "./classes/Grid.js";
import Obstacle from "./classes/Obstacle.js";
import Particle from "./classes/Particle.js";
import Player from "./classes/Player.js";
import SoundEffects from "./classes/SoundEffects.js";
import Star from "./classes/Star.js";
import { GameState, NUMBER_STARS } from "./utils/constants.js";

const soundEffects = new SoundEffects();

// =======================
// Elementos DOM
// =======================
const startScreen = document.querySelector(".start-screen");
const gameOverScreen = document.querySelector(".game-over");
const scoreUi = document.querySelector(".score-ui");
const scoreElement = scoreUi.querySelector(".score > span");
const levelElement = scoreUi.querySelector(".level > span");
const highElement = scoreUi.querySelector(".high > span");
const buttonPlay = document.querySelector(".button-play");
const buttonRestart = document.querySelector(".button-restart");
const pauseButton = document.getElementById("pauseButton");

gameOverScreen.remove();

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

ctx.imageSmoothingEnabled = false;

// =======================
// Variáveis do jogo
// =======================
let currentState = GameState.START;
let isPaused = false;

const gameData = {
  score: 0,
  level: 1,
  high: 0,
};

const showGameData = () => {
  scoreElement.textContent = gameData.score;
  levelElement.textContent = gameData.level;
  highElement.textContent = gameData.high;
};

const player = new Player(canvas.width, canvas.height);

const stars = [];
const playerProjectiles = [];
const invadersProjectiles = [];
const particles = [];
const obstacles = [];

const initObstacles = () => {
  const x = canvas.width / 2 - 50;
  const y = canvas.height - 250;
  const offset = canvas.width * 0.15;
  const color = "crimson";

  obstacles.push(new Obstacle({ x: x - offset, y }, 100, 20, color));
  obstacles.push(new Obstacle({ x: x + offset, y }, 100, 20, color));
};
initObstacles();

const grid = new Grid(
  Math.round(Math.random() * 9 + 1),
  Math.round(Math.random() * 9 + 1)
);

const keys = {
  left: false,
  right: false,
  shoot: { pressed: false, released: true },
};

const incrementScore = (value) => {
  gameData.score += value;
  if (gameData.score > gameData.high) gameData.high = gameData.score;
};
const incrementLevel = () => (gameData.level += 1);

const generateStars = () => {
  for (let i = 0; i < NUMBER_STARS; i++) {
    stars.push(new Star(canvas.width, canvas.height));
  }
};

const drawStars = () => {
  stars.forEach((star) => {
    star.draw(ctx);
    star.update();
  });
};

const drawProjectiles = () => {
  [...playerProjectiles, ...invadersProjectiles].forEach((projectile) => {
    projectile.draw(ctx);
    projectile.update();
  });
};

const drawParticles = () => {
  particles.forEach((particle) => {
    particle.draw(ctx);
    particle.update();
  });
};

const drawObstacles = () => {
  obstacles.forEach((obstacle) => obstacle.draw(ctx));
};

const clearProjectiles = () => {
  playerProjectiles.forEach((p, i) => p.position.y <= 0 && playerProjectiles.splice(i, 1));
  invadersProjectiles.forEach((p, i) => p.position.y > canvas.height && invadersProjectiles.splice(i, 1));
};

const clearParticles = () => {
  particles.forEach((p, i) => p.opacity <= 0 && particles.splice(i, 1));
};

const createExplosion = (position, size, color) => {
  for (let i = 0; i < size; i++) {
    particles.push(
      new Particle(
        { x: position.x, y: position.y },
        { x: (Math.random() - 0.5) * 1.5, y: (Math.random() - 0.5) * 1.5 },
        2,
        color
      )
    );
  }
};

const checkShootInvaders = () => {
  grid.invaders.forEach((invader, invaderIndex) => {
    playerProjectiles.some((projectile, projectileIndex) => {
      if (invader.hit(projectile)) {
        soundEffects.playHitSound();
        createExplosion(
          { x: invader.position.x + invader.width / 2, y: invader.position.y + invader.height / 2 },
          10,
          "#941CFF"
        );
        incrementScore(10);
        grid.invaders.splice(invaderIndex, 1);
        playerProjectiles.splice(projectileIndex, 1);
        return true;
      }
    });
  });
};

const showGameOverScreen = () => {
  document.body.append(gameOverScreen);
  gameOverScreen.classList.add("zoom-animation");
};

const gameOver = () => {
  ["white", "#4D9BE6", "crimson"].forEach((color, i) => {
    createExplosion(
      { x: player.position.x + player.width / 2, y: player.position.y + player.height / 2 },
      i === 0 ? 10 : 5,
      color
    );
  });

  player.alive = false;
  currentState = GameState.GAME_OVER;
  showGameOverScreen();
};

const checkShootPlayer = () => {
  invadersProjectiles.some((p, i) => {
    if (player.hit(p)) {
      soundEffects.playExplosionSound();
      invadersProjectiles.splice(i, 1);
      gameOver();
      return true;
    }
  });
};

const checkShootObstacles = () => {
  obstacles.forEach((o) => {
    playerProjectiles.some((p, i) => o.hit(p) && playerProjectiles.splice(i, 1));
    invadersProjectiles.some((p, i) => o.hit(p) && invadersProjectiles.splice(i, 1));
  });
};

const checkInvadersCollidedObstacles = () => {
  obstacles.forEach((obstacle, i) => {
    grid.invaders.some((invader) => invader.collided(obstacle) && obstacles.splice(i, 1));
  });
};

const checkPlayerCollidedInvaders = () => {
  grid.invaders.some((invader) => {
    if (
      invader.position.x >= player.position.x &&
      invader.position.x <= player.position.x + player.width &&
      invader.position.y >= player.position.y
    ) {
      gameOver();
    }
  });
};

const spawnGrid = () => {
  if (grid.invaders.length === 0) {
    soundEffects.playNextLevelSound();
    grid.rows = Math.round(Math.random() * 9 + 1);
    grid.cols = Math.round(Math.random() * 9 + 1);
    grid.restart();
    incrementLevel();
    if (obstacles.length === 0) initObstacles();
  }
};

// =======================
// Touch full-screen (lado esquerdo/direito)
// =======================
let touchLeft = false;
let touchRight = false;

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  const touchX = e.touches[0].clientX;

  if (touchX < canvas.width / 2) touchLeft = true;
  else touchRight = true;
});

canvas.addEventListener("touchend", (e) => {
  e.preventDefault();
  touchLeft = false;
  touchRight = false;
});

// =======================
// Loop do jogo
// =======================
const gameLoop = () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawStars();

  if (currentState === GameState.PLAYING) {
   // Movimento via toque (só se houver toque)
if (touchLeft || touchRight) {
  if (touchLeft) {
    keys.left = true;
    keys.right = false;
  } else if (touchRight) {
    keys.right = true;
    keys.left = false;
  }

  if (keys.shoot.released) keys.shoot.pressed = true;
} else {
  // Se não houver toque, não altera teclas de teclado
  keys.shoot.pressed = keys.shoot.pressed; // mantém estado
}


    // Se jogo pausado
    if (isPaused) {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "white";
      ctx.font = "20px 'Press Start 2P'";
      ctx.textAlign = "center";
      ctx.fillText("JOGO PAUSADO", canvas.width / 2, canvas.height / 2);
    } else {
      showGameData();
      spawnGrid();
      drawProjectiles();
      drawParticles();
      drawObstacles();
      clearProjectiles();
      clearParticles();
      checkShootInvaders();
      checkShootPlayer();
      checkShootObstacles();
      checkInvadersCollidedObstacles();
      checkPlayerCollidedInvaders();
      grid.draw(ctx);
      grid.update(player.alive);

      ctx.save();
      ctx.translate(player.position.x + player.width / 2, player.position.y + player.height / 2);

      if (keys.shoot.pressed && keys.shoot.released) {
        soundEffects.playShootSound();
        player.shoot(playerProjectiles);
        keys.shoot.released = false;
      }

      if (keys.left && player.position.x >= 0) {
        player.moveLeft();
        ctx.rotate(-0.15);
      }

      if (keys.right && player.position.x <= canvas.width - player.width) {
        player.moveRight();
        ctx.rotate(0.15);
      }

      ctx.translate(-player.position.x - player.width / 2, -player.position.y - player.height / 2);
      player.draw(ctx);
      ctx.restore();
    }
  }

  if (currentState === GameState.GAME_OVER) {
    drawProjectiles();
    drawParticles();
    drawObstacles();
    clearProjectiles();
    clearParticles();
    grid.draw(ctx);
    grid.update(player.alive);
  }

  if (!isPaused) requestAnimationFrame(gameLoop);
};

// =======================
// Reiniciar jogo
// =======================
const restartGame = () => {
  currentState = GameState.PLAYING;
  player.alive = true;
  grid.invaders.length = 0;
  grid.invadersVelocity = 1;
  invadersProjectiles.length = 0;
  gameData.score = 0;
  gameData.level = 0;
  gameOverScreen.remove();
};

// =======================
// Controles teclado
// =======================
addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "a") keys.left = true;
  if (key === "d") keys.right = true;
  if (key === "enter") keys.shoot.pressed = true;
});
addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (key === "a") keys.left = false;
  if (key === "d") keys.right = false;
  if (key === "enter") {
    keys.shoot.pressed = false;
    keys.shoot.released = true;
  }
});

// =======================
// Botões
// =======================
buttonPlay.addEventListener("click", () => {
  startScreen.remove();
  scoreUi.style.display = "block";
  currentState = GameState.PLAYING;

  setInterval(() => {
    const invader = grid.getRandomInvader();
    if (invader) invader.shoot(invadersProjectiles);
  }, 1000);

  gameLoop();
});

buttonRestart.addEventListener("click", restartGame);

pauseButton.addEventListener("click", () => {
  if (currentState !== GameState.PLAYING) return;
  isPaused = !isPaused;
  pauseButton.textContent = isPaused ? "▶" : "⏸";
  if (!isPaused) gameLoop();
});

// =======================
// Inicialização
// =======================
generateStars();
gameLoop();
