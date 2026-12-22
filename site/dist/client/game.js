// Fixed 60 Hz simulation. The native edition uses the same integer positions and replay tests.
export const WIDTH = 1280, HEIGHT = 720, BASE_Y = 651, WALL_Y = 531;
export const centers = [235, 505, 775, 1045];
export const points = [40, 30, 20, 10, 0, 150];
const min = Math.min, max = Math.max, abs = Math.abs;

export class Wall {
  constructor(x) {
    this.left = x - 60;
    this.cells = new Uint8Array(240);
    this.version = 0;
    this.repair();
  }
  static intact(i) {
    const y = Math.floor(i / 24), edge = min(i % 24, 23 - i % 24);
    return edge >= 5 - y && (y < 6 || edge < 16 - y);
  }
  repair() {
    for (let i = 0; i < 240; i++) this.cells[i] = Wall.intact(i);
    this.version++;
  }
  hit(x, y, radius) {
    const col = Math.floor((x - this.left) / 5), row = Math.floor((y - WALL_Y) / 5);
    if (col < 0 || col > 23 || row < 0 || row > 9 || !this.cells[24 * row + col]) return false;
    for (let i = 0; i < 240; i++) {
      const dx = i % 24 - col, dy = Math.floor(i / 24) - row;
      if (dx * dx + dy * dy <= radius) this.cells[i] = 0;
    }
    this.version++;
    return true;
  }
  crush(x, y) {
    if (abs(this.left + 60 - x) > 92 || y < WALL_Y - 20) return;
    for (let i = 0; i < 240; i++) {
      if (this.cells[i] && abs(this.left + (i % 24) * 5 + 2 - x) < 33 &&
          WALL_Y + Math.floor(i / 24) * 5 <= y + 20) {
        this.cells[i] = 0;
        this.version++;
      }
    }
  }
}

export class Game {
  constructor(effect = () => {}) {
    this.effect = effect;
    this.reset();
  }
  reset() {
    this.state = 'ready';
    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.frame = 0;
    this.seed = 31;
    this.arrange();
  }
  start() {
    this.reset();
    this.state = 'playing';
    this.effect('start');
  }
  random(limit) {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return (this.seed >>> 8) % limit;
  }
  arrange() {
    this.enemy = [];
    this.walls = centers.map(x => new Wall(x));
    this.player = 640;
    this.invincible = this.wait = this.reload = this.volley = this.steps = 0;
    this.shot = this.courier = null;
    this.bombs = [];
    this.direction = this.wave % 2 ? 1 : -1;
    this.untilMarch = 25;
    this.untilBomb = 71;
    this.untilCourier = 690;
    this.shiftX = this.shiftY = this.slideTime = this.slide = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 9; col++) {
        const shape = (this.wave - 1) % 4;
        if ((shape === 1 && abs(col - 4) > row + 2) ||
            (shape === 2 && row === 3 && col % 2 === 1)) continue;
        const offset = shape === 2 ? 10 * (4 - abs(col - 4)) :
          shape === 3 ? (col % 2) * 31 : shape === 1 ? 5 * abs(col - 4) : 0;
        this.enemy.push({ col, row, x: 640 + (col - 4) * 100,
          y: 105 + row * 73 + offset + min(48, (this.wave - 1) * 8) });
      }
    }
  }
  march() {
    const dx = this.direction * 16;
    const down = this.enemy.some(e => e.x + dx < 72 || e.x + dx > WIDTH - 72);
    this.shiftX = down ? 0 : dx;
    this.shiftY = down ? 24 : 0;
    if (down) this.direction *= -1;
    const interval = max(3, 3 + Math.floor(this.enemy.length * 2 / 3) - min(10, this.wave - 1));
    this.untilMarch = interval;
    this.slideTime = this.slide = min(11, interval);
    this.effect('step', this.steps++ % 4);
    for (const e of this.enemy) {
      e.x += this.shiftX;
      e.y += this.shiftY;
      if (e.y + 21 >= BASE_Y - 22) {
        this.lives = 0;
        this.loseShip(true);
        return;
      }
      for (const shield of this.walls) shield.crush(e.x, e.y);
    }
  }
  drop() {
    const front = this.enemy.filter(e => !this.enemy.some(other => e.col === other.col && other.y > e.y));
    let shooter = front[this.random(front.length)];
    if (++this.volley % 3 === 0) {
      for (const e of front) if (abs(e.x - this.player) < abs(shooter.x - this.player)) shooter = e;
    }
    this.bombs.push({ x: shooter.x, y: shooter.y + 21, v: 4 + min(4, Math.floor(this.wave / 2)) });
    this.untilBomb = max(22, 58 - 3 * this.wave - Math.floor((36 - this.enemy.length) / 3)) + this.random(21);
    this.effect('drop', shooter.x, shooter.y);
  }
  award(e, type) {
    const value = points[type];
    this.score += value;
    this.effect(type === 5 ? 'bonus' : 'hit', e.x, e.y, type, value);
    if (this.score % 2000 < value && this.lives < 5) {
      this.lives++;
      this.effect('life', this.player, BASE_Y - 40);
    }
    if (type === 5) {
      const count = wall => wall.cells.reduce((n, b) => n + b, 0);
      this.walls.reduce((a,b) => count(a) <= count(b) ? a : b).repair();
    }
  }
  loseShip(breached) {
    this.state = 'hit';
    this.wait = 65;
    if (!breached) this.lives--;
    this.shot = null;
    this.bombs.length = 0;
    this.effect('death', this.player, BASE_Y, 4);
  }
  // Walk through the path in small increments so a shot can't skip a thin wall.
  advance(b, speed) {
    const friendly = speed < 0;
    for (let n = 0; n < abs(speed); n += 3) {
      b.y += Math.sign(speed) * min(3, abs(speed) - n);
      if (b.y < -16 || b.y > HEIGHT) return true;
      if (b.y >= WALL_Y && b.y < WALL_Y + 50) {
        for (const wall of this.walls) if (wall.hit(b.x, b.y, friendly ? 7 : 12)) {
          this.effect('chip', b.x, b.y);
          return true;
        }
      }
      if (friendly) {
        if (this.courier && abs(this.courier.x - b.x) <= 37 && abs(b.y - 36) <= 16) {
          this.award(this.courier, 5);
          this.courier = null;
          return true;
        }
        for (let i = this.enemy.length - 1; i >= 0; i--) {
          const e = this.enemy[i];
          if (abs(e.x - b.x) <= 31 && abs(e.y - b.y) <= 20) {
            this.enemy.splice(i, 1);
            this.award(e, e.row);
            if (!this.enemy.length) {
              this.state = 'clear';
              this.wait = 102;
              this.bombs.length = 0;
              this.courier = null;
              this.effect('clear');
            }
            return true;
          }
        }
        const k = this.bombs.findIndex(t => abs(t.x - b.x) <= 6 && abs(t.y - b.y) <= 12);
        if (k >= 0) {
          this.bombs.splice(k, 1);
          this.effect('chip', b.x, b.y);
          return true;
        }
      } else if (!this.invincible && abs(b.x - this.player) <= 27 && abs(b.y - BASE_Y) <= 19) {
        this.loseShip(false);
        return true;
      }
    }
    return false;
  }
  tick(direction, fire) {
    if (this.state === 'ready' || this.state === 'over') return;
    this.frame++;
    if (this.wait) {
      if (--this.wait) return;
      if (!this.lives) {
        this.state = 'over';
        this.effect('over');
        return;
      }
      if (this.state === 'clear') {
        this.wave++;
        this.arrange();
        this.effect('start');
      } else {
        this.player = 640;
        this.invincible = 105;
        this.untilBomb = 45;
      }
      this.state = 'playing';
      return;
    }
    if (this.invincible) this.invincible--;
    if (this.reload) this.reload--;
    if (this.slide) this.slide--;
    this.player = max(52, min(WIDTH - 52, this.player + direction * 7));
    if (--this.untilMarch === 0) this.march();
    if (this.state !== 'playing') return;
    if (--this.untilBomb === 0) this.drop();
    if (--this.untilCourier === 0) {
      const left = this.random(2) === 0;
      this.courier = { x: left ? -44 : WIDTH + 44, y: 36, v: left ? 4 : -4 };
      this.untilCourier = 920 + this.random(360);
      this.effect('fly');
    }
    if (this.courier) {
      this.courier.x += this.courier.v;
      if (abs(this.courier.x - 640) > 690) this.courier = null;
    }
    if (fire && !this.shot && !this.reload) {
      this.shot = { x: this.player, y: BASE_Y - 25 };
      this.reload = 12;
      this.effect('fire', this.player, BASE_Y - 28);
    }
    if (this.shot && this.advance(this.shot, -14)) this.shot = null;
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      if (this.advance(this.bombs[i], this.bombs[i].v)) {
        if (this.state === 'hit') break;
        this.bombs.splice(i, 1);
      }
    }
  }
}
