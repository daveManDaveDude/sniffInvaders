import { WIDTH, HEIGHT, WALL_Y, BASE_Y, Wall } from './game.js';

const colors = ['#ff467e','#bd7bff','#4ae4ff','#8cff6d','#70efff','#ffd261'];
const sprites = ['ships.png','pixels.png','barrier.png','blocks.png'].map(name => {
  const image = new Image();
  image.src = 'assets/' + name;
  return image;
});
export const ready = Promise.all(sprites.map(s => s.decode()));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function actor(ctx, pixel, type, frame, x, y, w) {
  ctx.drawImage(sprites[+pixel], frame * 256, type * 192, 256, 192,
    x - w / 2, y - w * .375, w, w * .75);
}

export function portrait(type, pixel, size = 160) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size * .75;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = !pixel;
  actor(ctx, pixel, type, 0, size / 2, size * .375, size * 1.22);
  return canvas;
}

function wallImage(wall, pixel) {
  if (!wall.tile || wall.tile.rev !== wall.version || wall.tile.pixel !== pixel) {
    const tile = wall.tile ?? document.createElement('canvas');
    tile.width = 360;
    tile.height = 150;
    const ctx = tile.getContext('2d');
    ctx.drawImage(sprites[2 + +pixel], 0, 0);
    for (let i = 0; i < 240; i++) {
      if (!wall.cells[i] && Wall.intact(i)) ctx.clearRect(i % 24 * 15, Math.floor(i / 24) * 15, 15, 15);
    }
    tile.rev = wall.version;
    tile.pixel = pixel;
    wall.tile = tile;
  }
  return wall.tile;
}
export class Renderer {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.g = game;
    this.ctx = canvas.getContext('2d');
    this.stars = Array.from({length:235}, (_,i) => ({
      x: Math.random(), y: Math.random(), z: Math.random(), flare: i < 14
    }));
    this.time = 0;
    this.flush();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  resize() {
    const c = this.canvas;
    const density = Math.min(2.25, window.devicePixelRatio || 1, 2660 / c.clientWidth);
    c.width = Math.round(c.clientWidth * density);
    c.height = Math.round(c.clientHeight * density);
    this.height = c.height;
    this.width = Math.min(c.width, c.height * 2.5);
    this.left = (c.width - this.width) / 2;
    this.sx = this.width / WIDTH;
    this.sy = c.height / HEIGHT;
    this.unit = Math.min(this.sx * 1.16, this.sy * 1.1, Math.sqrt(this.sx * this.sy));
    this.wallScale = Math.min(this.sy, 1.42 * this.sx);
  }
  // On a tall display, keep cover low and wide. Use the same mapping for incoming fire.
  screenY(y) {
    if (y <= WALL_Y || y >= BASE_Y || this.sy === this.wallScale) return y*this.sy;
    if (y <= WALL_Y+50) return WALL_Y*this.sy + (y-WALL_Y)*this.wallScale;
    const gap = (BASE_Y-WALL_Y)*this.sy - 50*this.wallScale;
    return BASE_Y*this.sy - gap * (BASE_Y-y)/(BASE_Y-WALL_Y-50);
  }
  flush() {
    this.shake = 0;
    this.particles = [];
    this.pops = [];
  }
  fx(name,x,y,type,value) {
    if (name === 'life') this.pops.push({x,y,text:'+1 LIFE',age:0,color:colors[4]});
    if (value) this.pops.push({x,y,text:'+'+value,age:0,color:colors[type]});
    if (!['fire','death','hit','bonus','chip'].includes(name)) return;
    const blast = name === 'death', spark = name === 'chip' || name === 'fire';
    if (blast && !reduced.matches) this.shake = 13;
    if (reduced.matches) return;
    const n = blast ? 46 : spark ? 7 : 19;
    for(let i = 0; i < n; i++) {
      const rad = Math.random() * Math.PI * 2, speed = (1 + 5 * Math.random()) * (spark ? .52 : 1);
      this.particles.push({x,y, vx: Math.sin(rad) * speed, vy: Math.cos(rad) * speed,
        age:0, life:(spark ? 6 : blast ? 24 : 13) * (1 + Math.random()), size:Math.random() * 4 + 2,
        color:i % 4 === 0 ? '#ffffff' : blast && i % 2 ? '#ff8a40' : colors[type ?? 4]});
    }
  }
  sky(ctx, t, retro) {
    const {width:w,height:h}=this.canvas, u=this.unit;
    for (const star of this.stars) {
      const {x,y,z,flare} = star, size = (flare ? 2.1 : .6 + z * 1.28) * u;
      if (retro && z < .68) continue;
      const sx = Math.round(x*w), sy = Math.round(((y + t * .00007*(1 + z * 2))%1)*h);
      ctx.globalAlpha = retro ? .55 : .47 + Math.sin(x*200 + t*.03+z*4)*.32;
      ctx.fillStyle = z > .6 ? '#dbeaff' : '#919aff';
      ctx.fillRect(sx, sy, size, size);
      if (!retro && flare) {
        ctx.globalAlpha *= .55;
        ctx.fillRect(sx-2*size,sy+.32*size,5*size,.36*size);
        ctx.fillRect(sx+.32*size,sy-2*size,.36*size,5*size);
      }
    }
    const phase = t % 540;
    if (!retro && !reduced.matches && phase < 48) {
      const x = (.68 - phase*.011)*w, y = (.05 + phase*.008)*h;
      const grad = ctx.createLinearGradient(x,y,x+w*.09,y-h*.065);
      grad.addColorStop(0,'#93cafb');
      grad.addColorStop(1,'transparent');
      ctx.strokeStyle = grad;
      ctx.globalAlpha = Math.sin(phase*Math.PI/48)*.7;
      ctx.lineWidth = u*1.6;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w*.09,y-h*.065);ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  draw(dt, pixel) {
    const {ctx, g, unit:u, sx, sy} = this;
    const t = this.time += dt;
    const motion = reduced.matches ? 0 : t;
    ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
    this.sky(ctx,motion,pixel);
    ctx.save();
    const jitter = () => (Math.random()-.5)*this.shake*u;
    this.shake = Math.max(0, this.shake - dt*.82);
    ctx.translate(this.left+jitter(), jitter());
    ctx.imageSmoothingEnabled = !pixel;
    const slip = !pixel && g.slideTime ? (g.slide / g.slideTime) ** 2 : 0;
    const idle = g.state === 'ready';
    const drift = idle && !pixel ? Math.sin(motion*.016)*8 : 0;
    for (const e of g.enemy) {
      const bob = pixel || !motion ? 0 : Math.sin(motion*.055+e.col*.66+e.row*1.1)*3.2;
      const frame = pixel ? (idle ? Math.floor(motion/31) : g.steps)%2*2 :
        Math.floor(motion/10 + e.col*.45 + e.row) % 4;
      actor(ctx,pixel,e.row,frame,(e.x+drift-g.shiftX*slip)*sx,this.screenY(e.y+bob-g.shiftY*slip),104*u);
    }
    if (g.courier) actor(ctx,pixel,5,Math.floor(t/7)%4,g.courier.x*sx,36*sy,120*u);
    if (!pixel) { ctx.shadowColor='#06ffd94d';ctx.shadowBlur=u*13; }
    for (const wall of g.walls) ctx.drawImage(wallImage(wall,pixel),wall.left*sx,WALL_Y*sy,120*sx,50*this.wallScale);
    ctx.shadowBlur=0;
    if (g.lives && g.state !== 'hit' && (!g.invincible || Math.floor(g.invincible/5)%2 === 0)) {
      const y = BASE_Y*sy + (idle && !pixel && motion ? Math.sin(motion*.065)*2*u : 0);
      actor(ctx,pixel,4,Math.floor(motion/4)%4,g.player*sx,y,126*u);
    }
    const laser = (b, friendly) => {
      const x=b.x*sx, y=this.screenY(b.y), d=friendly ? 1 : -1;
      const u=Math.max(this.unit,Math.sqrt(sx*sy)*.92);
      ctx.fillStyle = friendly ? '#42ffff' : '#ff4a79';
      if(pixel) {
        ctx.fillRect(x-3*u,y,6*u,17*u*d);
      } else {
        ctx.shadowColor=ctx.fillStyle;
        ctx.shadowBlur=14*u;
        ctx.fillRect(x-3*u,y,6*u,22*u*d);
        ctx.shadowBlur=0;
        ctx.fillStyle='#fff';
        ctx.fillRect(x-1.4*u,y,2.8*u,17*u*d);
        ctx.beginPath();ctx.arc(x,y,3*u,0,Math.PI*2);ctx.fill();
      }
    };
    if (g.shot) laser(g.shot,true);
    for (const bomb of g.bombs) laser(bomb,false);
    for (const f of this.particles) {
      f.age+=dt;
      f.x+=f.vx*dt;f.y+=f.vy*dt;
      f.vx*=.96**dt;f.vy=f.vy*.96**dt+.085*dt;
      ctx.globalAlpha=Math.max(0,1-f.age/f.life);
      ctx.fillStyle=f.color;
      const size=f.size*u;
      if (pixel) ctx.fillRect(f.x*sx,this.screenY(f.y),size,size);
      else {
        ctx.save();ctx.translate(f.x*sx,this.screenY(f.y));ctx.rotate(Math.atan2(f.vy,f.vx));
        ctx.fillRect(0,0,size*1.7,size*.61);ctx.restore();
      }
    }
    this.particles=this.particles.filter(f=>f.age<f.life);
    ctx.textAlign='center';
    ctx.font='bold '+Math.max(22*u,12)+'px '+(pixel?'monospace':'Oxanium, sans-serif');
    for(const f of this.pops) {
      f.age+=dt;
      ctx.globalAlpha=Math.max(0,Math.min(1,2-f.age/19));
      ctx.fillStyle=f.color;
      ctx.fillText(f.text,f.x*sx,Math.max(21*u,this.screenY(f.y)-f.age*.9*u));
    }
    this.pops=this.pops.filter(f=>f.age<38);
    ctx.restore();
  }
}
