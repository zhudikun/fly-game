// ============================================================
// 飞行跑酷游戏 - game.js
// ============================================================

// --- 常量 ---
const GameState = { MENU: 0, PLAYING: 1, GAME_OVER: 2 };
const COLORS = {
    skyTop: '#87CEEB',
    skyBottom: '#E0F7FA',
    sun: '#FFF176',
    clouds: '#FFFFFF',
    mountains: ['#4CAF50', '#388E3C', '#2E7D32'],
    trees: ['#1B5E20', '#2E7D32', '#388E3C'],
    ground: '#8D6E63',
    grass: '#4CAF50',
    player: '#FF7043',
    playerAccent: '#FFAB91',
    playerDark: '#E64A19',
    obstacle: ['#795548', '#6D4C41', '#5D4037'],
    enemy: '#F44336',
    missile: '#D32F2F',
    text: '#FFFFFF',
    textShadow: '#1B5E20',
    hud: 'rgba(0,0,0,0.3)',
};

// --- 工具函数 ---
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }
function randomRange(min, max) { return min + Math.random() * (max - min); }
function checkAABB(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x &&
           a.y < b.y + b.height && a.y + a.height > b.y;
}

// --- InputManager ---
class InputManager {
    constructor() {
        this.keys = {};
        this.mouseY = null;
        this.mouseX = null;
        this.mouseActive = false;
        this.touchActive = false;
        this.touchX = null;
        this.touchY = null;
        this.clicked = false;
    }

    bind(canvas) {
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
                e.preventDefault();
            }
        });
        window.addEventListener('keyup', e => { this.keys[e.code] = false; });

        canvas.addEventListener('mousemove', e => {
            const rect = canvas.getBoundingClientRect();
            this.mouseX = e.clientX - rect.left;
            this.mouseY = e.clientY - rect.top;
            this.mouseActive = true;
        });
        canvas.addEventListener('mousedown', e => { this.clicked = true; });
        canvas.addEventListener('mouseleave', () => { this.mouseActive = false; });

        canvas.addEventListener('touchstart', e => {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = canvas.getBoundingClientRect();
            this.touchX = touch.clientX - rect.left;
            this.touchY = touch.clientY - rect.top;
            this.touchActive = true;
            this.clicked = true;
        }, { passive: false });
        canvas.addEventListener('touchmove', e => {
            e.preventDefault();
            const touch = e.touches[0];
            const rect = canvas.getBoundingClientRect();
            this.touchX = touch.clientX - rect.left;
            this.touchY = touch.clientY - rect.top;
        }, { passive: false });
        canvas.addEventListener('touchend', e => {
            e.preventDefault();
            this.touchActive = false;
        }, { passive: false });
    }

    consumeClick() {
        if (this.clicked) { this.clicked = false; return true; }
        return false;
    }

    getDirection(playerX, playerY, speed) {
        let dx = 0, dy = 0;
        // 键盘优先
        if (this.keys['ArrowUp'] || this.keys['KeyW']) dy = -1;
        if (this.keys['ArrowDown'] || this.keys['KeyS']) dy = 1;
        if (this.keys['ArrowLeft'] || this.keys['KeyA']) dx = -1;
        if (this.keys['ArrowRight'] || this.keys['KeyD']) dx = 1;
        if (dx !== 0 || dy !== 0) return { dx: dx * speed, dy: dy * speed };

        // 触摸/鼠标：跟随位置
        let tx = null, ty = null;
        if (this.touchActive) { tx = this.touchX; ty = this.touchY; }
        else if (this.mouseActive) { tx = this.mouseX; ty = this.mouseY; }

        if (tx !== null && ty !== null) {
            const diffX = tx - playerX;
            const diffY = ty - playerY;
            const dist = Math.sqrt(diffX * diffX + diffY * diffY);
            if (dist > 5) {
                const factor = Math.min(dist / 100, 1);
                return { dx: (diffX / dist) * speed * factor, dy: (diffY / dist) * speed * factor };
            }
        }
        return { dx: 0, dy: 0 };
    }
}

// --- Player ---
class Player {
    constructor(cw, ch) {
        this.width = 50;
        this.height = 30;
        this.x = cw * 0.15;
        this.y = ch / 2;
        this.speed = 350;
        this.tilt = 0;
        this.targetTilt = 0;
        this.trailTimer = 0;
    }

    update(dt, input, cw, ch) {
        const dir = input.getDirection(this.x, this.y, this.speed);
        this.x += dir.dx * dt;
        this.y += dir.dy * dt;

        this.x = clamp(this.x, this.width / 2, cw - this.width / 2);
        this.y = clamp(this.y, this.height / 2, ch - this.height / 2);

        // 倾斜
        this.targetTilt = clamp(dir.dy / this.speed * 0.5, -0.4, 0.4);
        this.tilt = lerp(this.tilt, this.targetTilt, 0.1);
        this.trailTimer += dt;
    }

    render(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.tilt);

        // 鸟的身体
        ctx.fillStyle = COLORS.player;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // 头部
        ctx.fillStyle = COLORS.playerAccent;
        ctx.beginPath();
        ctx.arc(14, -2, 7, 0, Math.PI * 2);
        ctx.fill();

        // 嘴巴
        ctx.fillStyle = '#FFB300';
        ctx.beginPath();
        ctx.moveTo(20, -2);
        ctx.lineTo(26, -1);
        ctx.lineTo(20, 0);
        ctx.closePath();
        ctx.fill();

        // 眼睛
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(16, -4, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(16.5, -4.5, 0.8, 0, Math.PI * 2);
        ctx.fill();

        // 翅膀 - 根据时间扇动
        const wingAngle = Math.sin(Date.now() * 0.01) * 0.4;
        ctx.fillStyle = COLORS.playerDark;

        // 左翅膀
        ctx.save();
        ctx.translate(-2, -5);
        ctx.rotate(-wingAngle - 0.3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-15, -12);
        ctx.lineTo(-8, -18);
        ctx.lineTo(5, -5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 右翅膀
        ctx.save();
        ctx.translate(-2, 5);
        ctx.rotate(wingAngle + 0.3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-15, 12);
        ctx.lineTo(-8, 18);
        ctx.lineTo(5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 尾巴
        ctx.fillStyle = COLORS.player;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-25, -6);
        ctx.lineTo(-22, 0);
        ctx.lineTo(-25, 6);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
    }

    getBounds() {
        const shrink = 5;
        return {
            x: this.x - this.width / 2 + shrink,
            y: this.y - this.height / 2 + shrink,
            width: this.width - shrink * 2,
            height: this.height - shrink * 2,
        };
    }
}

// --- Background ---
class Background {
    constructor(cw, ch) {
        this.cw = cw;
        this.ch = ch;
        this.baseSpeed = 150;
        this.clouds = [];
        this.mountains1 = [];
        this.mountains2 = [];
        this.trees = [];
        this.offset1 = 0;
        this.offset2 = 0;
        this.offset3 = 0;

        // 生成云朵
        for (let i = 0; i < 8; i++) {
            this.clouds.push({
                x: Math.random() * cw * 1.5,
                y: randomRange(30, ch * 0.35),
                width: randomRange(80, 150),
                height: randomRange(30, 50),
                speed: randomRange(0.05, 0.15),
            });
        }

        // 生成山脉
        this.mountains1 = this.generateMountains(cw, ch, 0.25, 0.45);
        this.mountains2 = this.generateMountains(cw, ch, 0.15, 0.35);

        // 生成树木
        for (let i = 0; i < 15; i++) {
            this.trees.push({
                x: Math.random() * cw * 2,
                size: randomRange(20, 40),
            });
        }
    }

    generateMountains(cw, ch, heightMin, heightMax) {
        const points = [];
        const segWidth = 80;
        const count = Math.ceil(cw * 2 / segWidth) + 2;
        for (let i = 0; i < count; i++) {
            points.push({
                x: i * segWidth,
                h: randomRange(ch * heightMin, ch * heightMax),
            });
        }
        return points;
    }

    update(dt, difficulty) {
        const speed = this.baseSpeed * (1 + (difficulty - 1) * 0.3);
        this.offset1 = (this.offset1 + speed * 0.1 * dt) % this.cw;
        this.offset2 = (this.offset2 + speed * 0.3 * dt) % this.cw;
        this.offset3 = (this.offset3 + speed * 0.5 * dt) % this.cw;

        // 云朵移动
        this.clouds.forEach(c => {
            c.x -= speed * c.speed * dt;
            if (c.x + c.width < 0) c.x = this.cw + randomRange(50, 200);
        });

        // 树木移动
        this.trees.forEach(t => {
            t.x -= speed * 0.6 * dt;
            if (t.x + t.size < 0) t.x = this.cw + randomRange(50, 200);
        });
    }

    resize(cw, ch) {
        this.cw = cw;
        this.ch = ch;
        this.clouds.forEach(c => { c.y = randomRange(30, ch * 0.35); });
        this.mountains1 = this.generateMountains(cw, ch, 0.25, 0.45);
        this.mountains2 = this.generateMountains(cw, ch, 0.15, 0.35);
    }

    render(ctx) {
        const cw = this.cw, ch = this.ch;

        // 天空渐变
        const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
        skyGrad.addColorStop(0, COLORS.skyTop);
        skyGrad.addColorStop(1, COLORS.skyBottom);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, cw, ch);

        // 太阳
        ctx.fillStyle = COLORS.sun;
        ctx.shadowColor = COLORS.sun;
        ctx.shadowBlur = 40;
        ctx.beginPath();
        ctx.arc(cw * 0.85, ch * 0.15, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // 云朵
        this.clouds.forEach(c => {
            ctx.fillStyle = COLORS.clouds;
            ctx.globalAlpha = 0.8;
            ctx.beginPath();
            ctx.ellipse(c.x, c.y, c.width / 2, c.height / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(c.x - c.width * 0.25, c.y + 5, c.width * 0.35, c.height * 0.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(c.x + c.width * 0.25, c.y + 3, c.width * 0.3, c.height * 0.35, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        // 远山层
        this.drawMountainLayer(ctx, this.mountains1, this.offset2, COLORS.mountains[0], ch * 0.55);
        // 近山层
        this.drawMountainLayer(ctx, this.mountains2, this.offset3, COLORS.mountains[1], ch * 0.65);

        // 地面
        ctx.fillStyle = COLORS.grass;
        ctx.fillRect(0, ch * 0.75, cw, ch * 0.25);

        // 椰子树
        this.trees.forEach(t => {
            const treeY = ch * 0.75;
            const trunkHeight = t.size * 0.7;

            // 弯曲的树干
            ctx.strokeStyle = '#8D6E63';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(t.x, treeY);
            ctx.quadraticCurveTo(t.x + t.size * 0.15, treeY - trunkHeight * 0.5, t.x + t.size * 0.1, treeY - trunkHeight);
            ctx.stroke();

            // 树干纹理
            ctx.strokeStyle = '#795548';
            ctx.lineWidth = 1;
            for (let i = 0; i < 4; i++) {
                const ty = treeY - trunkHeight * (0.2 + i * 0.2);
                const tx = t.x + t.size * 0.15 * (0.2 + i * 0.2);
                ctx.beginPath();
                ctx.moveTo(tx - 3, ty);
                ctx.lineTo(tx + 3, ty);
                ctx.stroke();
            }

            // 椰子树叶
            const leafX = t.x + t.size * 0.1;
            const leafY = treeY - trunkHeight;
            ctx.strokeStyle = '#2E7D32';
            ctx.lineWidth = 3;

            // 6片叶子
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI * 2 + Math.sin(Date.now() * 0.002 + t.x) * 0.1;
                const leafLen = t.size * 0.5;
                ctx.beginPath();
                ctx.moveTo(leafX, leafY);
                const endX = leafX + Math.cos(angle) * leafLen;
                const endY = leafY + Math.sin(angle) * leafLen * 0.6;
                const cpX = leafX + Math.cos(angle) * leafLen * 0.6;
                const cpY = leafY + Math.sin(angle) * leafLen * 0.3 - 10;
                ctx.quadraticCurveTo(cpX, cpY, endX, endY);
                ctx.stroke();

                // 叶子上的小叶片
                ctx.fillStyle = '#388E3C';
                for (let j = 0.3; j < 1; j += 0.25) {
                    const lx = leafX + (endX - leafX) * j;
                    const ly = leafY + (endY - leafY) * j;
                    ctx.beginPath();
                    ctx.ellipse(lx, ly, 4, 2, angle, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // 椰子
            ctx.fillStyle = '#8D6E63';
            ctx.beginPath();
            ctx.arc(leafX - 5, leafY + 5, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(leafX + 6, leafY + 4, 3.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    drawMountainLayer(ctx, points, offset, color, baseY) {
        const cw = this.cw, ch = this.ch;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, ch);

        const segWidth = 80;
        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < points.length; i++) {
                const p = points[i];
                const x = p.x - offset + pass * cw;
                if (x < -segWidth || x > cw + segWidth) continue;
                ctx.lineTo(x, ch - p.h);
            }
        }
        ctx.lineTo(cw * 2, ch);
        ctx.closePath();
        ctx.fill();
    }
}

// --- Obstacle ---
class Obstacle {
    constructor(x, y, width, height, type) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type; // 'building', 'mountain_top', 'mountain_bottom', 'enemy', 'missile'
        this.speed = 0;
        this.alive = true;
        this.enemyDir = 1;
        this.enemyTimer = 0;
    }

    update(dt, baseSpeed, playerY) {
        this.x -= (baseSpeed + this.speed) * dt;

        if (this.type === 'enemy') {
            this.enemyTimer += dt;
            this.y += Math.sin(this.enemyTimer * 2) * 50 * dt;
        }
        if (this.type === 'missile') {
            const dy = playerY - this.y;
            this.y += Math.sign(dy) * Math.min(Math.abs(dy), 80) * dt;
        }

        if (this.x + this.width < -50) this.alive = false;
    }

    render(ctx) {
        ctx.save();
        if (this.type === 'building') {
            // 椰子树障碍物
            const treeX = this.x + this.width / 2;
            const treeBottom = this.y + this.height;
            const treeTop = this.y;
            const trunkHeight = treeBottom - treeTop - 20;

            // 弯曲的树干
            ctx.strokeStyle = '#8D6E63';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.moveTo(treeX, treeBottom);
            ctx.quadraticCurveTo(treeX + 15, treeBottom - trunkHeight * 0.6, treeX + 10, treeTop + 20);
            ctx.stroke();

            // 树干纹理
            ctx.strokeStyle = '#795548';
            ctx.lineWidth = 1;
            for (let i = 0; i < 5; i++) {
                const ty = treeBottom - trunkHeight * (0.15 + i * 0.18);
                const tx = treeX + 15 * (0.15 + i * 0.18);
                ctx.beginPath();
                ctx.moveTo(tx - 4, ty);
                ctx.lineTo(tx + 4, ty);
                ctx.stroke();
            }

            // 椰子树叶
            const leafX = treeX + 10;
            const leafY = treeTop + 20;
            ctx.strokeStyle = '#2E7D32';
            ctx.lineWidth = 4;

            // 7片叶子
            for (let i = 0; i < 7; i++) {
                const angle = (i / 7) * Math.PI * 2;
                const leafLen = this.width * 0.7;
                ctx.beginPath();
                ctx.moveTo(leafX, leafY);
                const endX = leafX + Math.cos(angle) * leafLen;
                const endY = leafY + Math.sin(angle) * leafLen * 0.5;
                const cpX = leafX + Math.cos(angle) * leafLen * 0.6;
                const cpY = leafY + Math.sin(angle) * leafLen * 0.2 - 15;
                ctx.quadraticCurveTo(cpX, cpY, endX, endY);
                ctx.stroke();

                // 叶片
                ctx.fillStyle = '#388E3C';
                for (let j = 0.3; j < 1; j += 0.2) {
                    const lx = leafX + (endX - leafX) * j;
                    const ly = leafY + (endY - leafY) * j;
                    ctx.beginPath();
                    ctx.ellipse(lx, ly, 6, 3, angle, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // 椰子
            ctx.fillStyle = '#8D6E63';
            ctx.beginPath();
            ctx.arc(leafX - 6, leafY + 8, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(leafX + 7, leafY + 6, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(leafX, leafY + 10, 4, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'mountain_top') {
            // 改为岩石
            ctx.fillStyle = '#78909C';
            ctx.beginPath();
            ctx.moveTo(this.x, this.y + this.height);
            ctx.lineTo(this.x + this.width * 0.3, this.y + this.height * 0.4);
            ctx.lineTo(this.x + this.width * 0.5, this.y);
            ctx.lineTo(this.x + this.width * 0.7, this.y + this.height * 0.5);
            ctx.lineTo(this.x + this.width, this.y + this.height);
            ctx.closePath();
            ctx.fill();
            // 苔藓
            ctx.fillStyle = '#66BB6A';
            ctx.beginPath();
            ctx.ellipse(this.x + this.width * 0.4, this.y + this.height * 0.6, 8, 4, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.type === 'mountain_bottom') {
            // 改为岩石
            ctx.fillStyle = '#78909C';
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.width * 0.3, this.y + this.height * 0.6);
            ctx.lineTo(this.x + this.width * 0.5, this.y + this.height);
            ctx.lineTo(this.x + this.width * 0.7, this.y + this.height * 0.5);
            ctx.lineTo(this.x + this.width, this.y);
            ctx.closePath();
            ctx.fill();
            // 草
            ctx.fillStyle = '#81C784';
            for (let i = 0; i < 3; i++) {
                const gx = this.x + this.width * (0.3 + i * 0.2);
                const gy = this.y + this.height * 0.3;
                ctx.beginPath();
                ctx.moveTo(gx, gy);
                ctx.lineTo(gx - 4, gy - 12);
                ctx.lineTo(gx + 4, gy - 10);
                ctx.closePath();
                ctx.fill();
            }
        } else if (this.type === 'enemy') {
            // 改为老鹰
            ctx.fillStyle = '#5D4037';
            // 身体
            ctx.beginPath();
            ctx.ellipse(this.x, this.y, 12, 6, 0, 0, Math.PI * 2);
            ctx.fill();
            // 头
            ctx.fillStyle = '#4E342E';
            ctx.beginPath();
            ctx.arc(this.x + 10, this.y - 2, 5, 0, Math.PI * 2);
            ctx.fill();
            // 嘴
            ctx.fillStyle = '#FFB300';
            ctx.beginPath();
            ctx.moveTo(this.x + 14, this.y - 2);
            ctx.lineTo(this.x + 20, this.y - 1);
            ctx.lineTo(this.x + 14, this.y);
            ctx.closePath();
            ctx.fill();
            // 翅膀
            ctx.fillStyle = '#6D4C41';
            const wingFlap = Math.sin(Date.now() * 0.008) * 0.4;
            ctx.save();
            ctx.translate(this.x, this.y - 4);
            ctx.rotate(-wingFlap - 0.2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-10, -14);
            ctx.lineTo(-5, -18);
            ctx.lineTo(5, -5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            ctx.save();
            ctx.translate(this.x, this.y + 4);
            ctx.rotate(wingFlap + 0.2);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-10, 14);
            ctx.lineTo(-5, 18);
            ctx.lineTo(5, 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        } else if (this.type === 'missile') {
            // 改为黄蜂
            ctx.fillStyle = '#FFC107';
            // 身体
            ctx.beginPath();
            ctx.ellipse(this.x, this.y, 10, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            // 条纹
            ctx.fillStyle = '#000';
            ctx.fillRect(this.x - 4, this.y - 5, 3, 10);
            ctx.fillRect(this.x + 2, this.y - 5, 3, 10);
            // 翅膀
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            const wFlap = Math.sin(Date.now() * 0.02) * 0.3;
            ctx.save();
            ctx.translate(this.x, this.y - 4);
            ctx.rotate(-wFlap);
            ctx.beginPath();
            ctx.ellipse(0, -5, 8, 3, -0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.save();
            ctx.translate(this.x, this.y + 4);
            ctx.rotate(wFlap);
            ctx.beginPath();
            ctx.ellipse(0, 5, 8, 3, 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            // 毒刺
            ctx.fillStyle = '#F44336';
            ctx.beginPath();
            ctx.moveTo(this.x - 10, this.y);
            ctx.lineTo(this.x - 16, this.y);
            ctx.lineTo(this.x - 10, this.y + 2);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }

    getBounds() {
        return { x: this.x, y: this.y, width: this.width, height: this.height };
    }
}

// --- ObstacleManager ---
class ObstacleManager {
    constructor() {
        this.obstacles = [];
        this.spawnTimer = 0;
        this.spawnInterval = 1.8;
    }

    reset() {
        this.obstacles = [];
        this.spawnTimer = 0;
    }

    update(dt, difficulty, cw, ch, playerY) {
        this.spawnTimer += dt;
        const interval = this.spawnInterval / difficulty;
        if (this.spawnTimer >= interval) {
            this.spawn(cw, ch, difficulty);
            this.spawnTimer = 0;
        }
        this.obstacles.forEach(o => o.update(dt, 100 * difficulty, playerY));
        this.obstacles = this.obstacles.filter(o => o.alive);
    }

    spawn(cw, ch, difficulty) {
        const rand = Math.random();
        if (rand < 0.4) {
            // 上下建筑物 + 安全通道
            const gapSize = Math.max(130, 220 - (difficulty - 1) * 30);
            const gapY = gapSize / 2 + randomRange(gapSize / 2, ch - gapSize / 2);
            const bw = randomRange(50, 80);

            const topH = gapY - gapSize / 2;
            if (topH > 20) {
                this.obstacles.push(new Obstacle(cw, 0, bw, topH, 'building'));
            }
            const botY = gapY + gapSize / 2;
            const botH = ch - botY;
            if (botH > 20) {
                this.obstacles.push(new Obstacle(cw, botY, bw, botH, 'building'));
            }
        } else if (rand < 0.6) {
            // 山脉
            const mw = randomRange(60, 100);
            const mh = randomRange(80, 160);
            if (Math.random() > 0.5) {
                this.obstacles.push(new Obstacle(cw, 0, mw, mh, 'mountain_top'));
            } else {
                this.obstacles.push(new Obstacle(cw, ch - mh, mw, mh, 'mountain_bottom'));
            }
        } else if (rand < 0.85) {
            // 敌机
            const ey = randomRange(50, ch - 50);
            const enemy = new Obstacle(cw + 30, ey, 30, 20, 'enemy');
            enemy.speed = randomRange(20, 60);
            this.obstacles.push(enemy);
        } else if (difficulty > 1.5) {
            // 导弹（高难度）
            const my = randomRange(50, ch - 50);
            const missile = new Obstacle(cw + 20, my, 25, 10, 'missile');
            missile.speed = randomRange(80, 150);
            this.obstacles.push(missile);
        }
    }

    render(ctx) {
        this.obstacles.forEach(o => o.render(ctx));
    }
}

// --- Particle ---
class Particle {
    constructor(x, y, vx, vy, life, color, size) {
        this.x = x; this.y = y;
        this.vx = vx; this.vy = vy;
        this.life = life; this.maxLife = life;
        this.color = color; this.size = size;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;
        this.vy += 60 * dt;
    }

    render(ctx) {
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        ctx.globalAlpha = 1;
    }
}

// --- ParticleSystem ---
class ParticleSystem {
    constructor() { this.particles = []; }

    reset() { this.particles = []; }

    emit(x, y, count, config) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = config.speed * (0.3 + Math.random() * 0.7);
            this.particles.push(new Particle(
                x + randomRange(-5, 5), y + randomRange(-5, 5),
                Math.cos(angle) * speed, Math.sin(angle) * speed,
                config.life * (0.5 + Math.random() * 0.5),
                config.colors[Math.floor(Math.random() * config.colors.length)],
                config.size * (0.5 + Math.random())
            ));
        }
    }

    emitTrail(x, y) {
        // 羽毛粒子
        this.particles.push(new Particle(
            x, y + randomRange(-3, 3),
            randomRange(-60, -30), randomRange(-15, 15),
            randomRange(0.3, 0.6),
            ['#FFAB91', '#FF7043', '#FFF'][Math.floor(Math.random() * 3)],
            randomRange(3, 5)
        ));
    }

    update(dt) {
        this.particles = this.particles.filter(p => p.life > 0);
        this.particles.forEach(p => p.update(dt));
    }

    render(ctx) {
        this.particles.forEach(p => p.render(ctx));
    }
}

// --- ScoreManager ---
class ScoreManager {
    constructor() {
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('flyGameHighScore')) || 0;
        this.distance = 0;
    }

    reset() { this.score = 0; this.distance = 0; }

    update(dt, baseSpeed, difficulty) {
        this.distance += baseSpeed * difficulty * dt;
        this.score = Math.floor(this.distance / 10);
    }

    checkHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('flyGameHighScore', this.highScore);
            return true;
        }
        return false;
    }
}

// --- UIRenderer ---
class UIRenderer {
    constructor() {
        this.newRecordScale = 1;
        this.newRecordDir = 1;
    }

    renderMenu(ctx, cw, ch, highScore) {
        // 标题
        ctx.textAlign = 'center';
        ctx.fillStyle = COLORS.text;
        ctx.font = 'bold 56px Arial, sans-serif';
        ctx.shadowColor = COLORS.textShadow;
        ctx.shadowBlur = 20;
        ctx.fillText('小鸟飞翔', cw / 2, ch * 0.3);
        ctx.shadowBlur = 0;

        // 副标题
        ctx.font = '20px Arial, sans-serif';
        ctx.fillStyle = '#666';
        ctx.fillText('在大自然中自由翱翔', cw / 2, ch * 0.3 + 40);

        // 操作提示
        ctx.font = '18px Arial, sans-serif';
        ctx.fillStyle = '#777';
        ctx.fillText('WASD / 方向键 / 触摸 控制小鸟', cw / 2, ch * 0.55);
        ctx.fillText('躲避树木和岩石，飞得更远', cw / 2, ch * 0.55 + 30);
        ctx.fillText('按 M 切换音效', cw / 2, ch * 0.55 + 60);

        // 开始按钮
        const pulse = 0.8 + Math.sin(Date.now() * 0.005) * 0.2;
        ctx.globalAlpha = pulse;
        ctx.font = 'bold 28px Arial, sans-serif';
        ctx.fillStyle = COLORS.player;
        ctx.fillText('点击开始 / 按空格开始', cw / 2, ch * 0.72);
        ctx.globalAlpha = 1;

        // 最高分
        if (highScore > 0) {
            ctx.font = '16px Arial, sans-serif';
            ctx.fillStyle = '#4CAF50';
            ctx.fillText('最高分: ' + highScore, cw / 2, ch * 0.82);
        }
    }

    renderHUD(ctx, score, highScore, cw, muted) {
        ctx.fillStyle = COLORS.hud;
        ctx.fillRect(0, 0, cw, 40);

        ctx.font = 'bold 18px Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#fff';
        ctx.fillText('分数: ' + score, 15, 27);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffeb3b';
        ctx.fillText('最高: ' + highScore, cw - 15, 27);

        // 静音按钮
        ctx.font = '20px Arial, sans-serif';
        ctx.fillStyle = muted ? '#e53935' : '#4fc3f7';
        ctx.fillText(muted ? '🔇' : '🔊', cw - 90, 28);
    }

    renderGameOver(ctx, cw, ch, score, highScore, isNewRecord) {
        // 半透明遮罩 - 使用绿色调
        ctx.fillStyle = 'rgba(27, 94, 32, 0.6)';
        ctx.fillRect(0, 0, cw, ch);

        ctx.textAlign = 'center';

        // 游戏结束
        ctx.font = 'bold 48px Arial, sans-serif';
        ctx.fillStyle = '#4CAF50';
        ctx.shadowColor = '#1B5E20';
        ctx.shadowBlur = 15;
        ctx.fillText('坠落了...', cw / 2, ch * 0.3);
        ctx.shadowBlur = 0;

        // 分数
        ctx.font = 'bold 32px Arial, sans-serif';
        ctx.fillStyle = '#fff';
        ctx.fillText('飞行距离: ' + score, cw / 2, ch * 0.45);

        // 新纪录
        if (isNewRecord) {
            this.newRecordScale += this.newRecordDir * 0.02;
            if (this.newRecordScale > 1.2) this.newRecordDir = -1;
            if (this.newRecordScale < 0.9) this.newRecordDir = 1;

            ctx.save();
            ctx.translate(cw / 2, ch * 0.55);
            ctx.scale(this.newRecordScale, this.newRecordScale);
            ctx.font = 'bold 24px Arial, sans-serif';
            ctx.fillStyle = '#FFD54F';
            ctx.fillText('新纪录!', 0, 0);
            ctx.restore();
        }

        // 最高分
        ctx.font = '18px Arial, sans-serif';
        ctx.fillStyle = '#A5D6A7';
        ctx.fillText('最远距离: ' + highScore, cw / 2, ch * 0.62);

        // 重试提示
        const pulse = 0.7 + Math.sin(Date.now() * 0.005) * 0.3;
        ctx.globalAlpha = pulse;
        ctx.font = 'bold 22px Arial, sans-serif';
        ctx.fillStyle = COLORS.player;
        ctx.fillText('点击重试 / 按空格重试', cw / 2, ch * 0.75);
        ctx.globalAlpha = 1;
    }
}

// --- ScreenShake ---
class ScreenShake {
    constructor() { this.intensity = 0; this.timer = 0; }

    trigger(intensity, duration) {
        this.intensity = intensity;
        this.timer = duration;
    }

    update(dt) {
        if (this.timer > 0) {
            this.timer -= dt;
            if (this.timer <= 0) this.intensity = 0;
        }
    }

    getOffset() {
        if (this.intensity <= 0) return { x: 0, y: 0 };
        const t = this.timer * 10;
        return {
            x: (Math.random() - 0.5) * this.intensity * 2,
            y: (Math.random() - 0.5) * this.intensity * 2,
        };
    }
}

// --- SoundManager ---
class SoundManager {
    constructor() {
        this.ctx = null;
        this.initialized = false;
        this.muted = false;
    }

    init() {
        if (this.initialized) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    playExplosion() {
        if (!this.ctx || this.muted) return;
        // 树枝折断声
        const duration = 0.3;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            const t = i / bufferSize;
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3) * 0.5;
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.value = 0.25;
        source.connect(gain);
        gain.connect(this.ctx.destination);
        source.start();
    }

    playStart() {
        if (!this.ctx || this.muted) return;
        // 鸟鸣声
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 800;
        gain.gain.value = 0.1;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.frequency.setTargetAtTime(1200, this.ctx.currentTime, 0.05);
        osc.frequency.setTargetAtTime(900, this.ctx.currentTime + 0.1, 0.05);
        osc.frequency.setTargetAtTime(1400, this.ctx.currentTime + 0.2, 0.05);
        gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.3, 0.05);
        osc.stop(this.ctx.currentTime + 0.4);
    }

    playScoreMilestone() {
        if (!this.ctx || this.muted) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 660;
        gain.gain.value = 0.12;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.frequency.setTargetAtTime(990, this.ctx.currentTime, 0.05);
        gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.15, 0.05);
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playMissileWarning() {
        if (!this.ctx || this.muted) return;
        // 蜜蜂嗡嗡声
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 150;
        gain.gain.value = 0.04;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.frequency.setTargetAtTime(200, this.ctx.currentTime, 0.05);
        osc.frequency.setTargetAtTime(150, this.ctx.currentTime + 0.05, 0.05);
        osc.frequency.setTargetAtTime(200, this.ctx.currentTime + 0.1, 0.05);
        gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.15, 0.03);
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playScoreMilestone() {
        if (!this.ctx || this.muted) return;
        // 风铃声
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 1000;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.frequency.setTargetAtTime(1500, this.ctx.currentTime, 0.1);
        osc.frequency.setTargetAtTime(1200, this.ctx.currentTime + 0.1, 0.1);
        gain.gain.setTargetAtTime(0, this.ctx.currentTime + 0.3, 0.05);
        osc.stop(this.ctx.currentTime + 0.4);
    }

    toggleMute() {
        this.muted = !this.muted;
    }
}

// ============================================================
// Game 主对象
// ============================================================
const Game = {
    canvas: null,
    ctx: null,
    state: GameState.MENU,
    player: null,
    input: null,
    background: null,
    obstacles: null,
    particles: null,
    scoreManager: null,
    ui: null,
    shake: null,
    sound: null,
    difficulty: 1,
    playTime: 0,
    paused: false,
    lastTime: 0,
    logicalWidth: 0,
    logicalHeight: 0,

    init() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.input = new InputManager();
        this.input.bind(this.canvas);
        this.particles = new ParticleSystem();
        this.scoreManager = new ScoreManager();
        this.ui = new UIRenderer();
        this.shake = new ScreenShake();
        this.sound = new SoundManager();

        this.resize();
        window.addEventListener('resize', () => this.resize());

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.paused = true;
        });

        this.lastTime = performance.now();
        requestAnimationFrame(t => this.gameLoop(t));
    },

    resize() {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        this.logicalWidth = rect.width;
        this.logicalHeight = rect.height;

        if (this.background) {
            this.background.resize(this.logicalWidth, this.logicalHeight);
        }
    },

    startGame() {
        const cw = this.logicalWidth, ch = this.logicalHeight;
        this.state = GameState.PLAYING;
        this.player = new Player(cw, ch);
        this.background = new Background(cw, ch);
        this.obstacles = new ObstacleManager();
        this.particles.reset();
        this.scoreManager.reset();
        this.difficulty = 1;
        this.playTime = 0;
        this.ui.newRecordScale = 1;
        this.ui.newRecordDir = 1;
        this.lastMilestone = 0;

        this.sound.init();
        this.sound.playStart();
    },

    gameLoop(timestamp) {
        if (this.paused) {
            this.paused = false;
            this.lastTime = timestamp;
            requestAnimationFrame(t => this.gameLoop(t));
            return;
        }

        let dt = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        dt = Math.min(dt, 0.05);

        // 静音切换
        if (this.input.keys['KeyM']) {
            this.input.keys['KeyM'] = false;
            this.sound.toggleMute();
        }

        this.update(dt);
        this.render();

        requestAnimationFrame(t => this.gameLoop(t));
    },

    update(dt) {
        const cw = this.logicalWidth, ch = this.logicalHeight;

        if (this.state === GameState.MENU) {
            if (!this.background) this.background = new Background(cw, ch);
            this.background.update(dt, 1);
            if (this.input.consumeClick() || this.input.keys['Space']) {
                this.input.keys['Space'] = false;
                this.startGame();
            }
            return;
        }

        if (this.state === GameState.PLAYING) {
            this.playTime += dt;
            this.difficulty = Math.min(3.0, 1.0 + this.playTime / 90);

            this.player.update(dt, this.input, cw, ch);
            this.background.update(dt, this.difficulty);
            this.obstacles.update(dt, this.difficulty, cw, ch, this.player.y);
            this.scoreManager.update(dt, 150, this.difficulty);
            this.particles.update(dt);
            this.shake.update(dt);

            // 分数里程碑音效
            const milestone = Math.floor(this.scoreManager.score / 500) * 500;
            if (milestone > this.lastMilestone && milestone > 0) {
                this.lastMilestone = milestone;
                this.sound.playScoreMilestone();
            }

            // 翅膀扇动粒子
            if (this.player.trailTimer > 0.05) {
                this.player.trailTimer = 0;
                const bounds = this.player.getBounds();
                this.particles.emitTrail(bounds.x - 5, this.player.y);
            }

            // 蜜蜂警告音效
            for (const obs of this.obstacles.obstacles) {
                if (obs.type === 'missile' && obs.x < cw * 0.8 && obs.x > cw * 0.5) {
                    if (!obs.warned) {
                        obs.warned = true;
                        this.sound.playMissileWarning();
                    }
                }
            }

            // 碰撞检测
            const hit = this.checkCollisions();
            if (hit) {
                this.state = GameState.GAME_OVER;
                const isNew = this.scoreManager.checkHighScore();
                this.shake.trigger(10, 0.3);
                // 羽毛和树叶粒子效果
                this.particles.emit(this.player.x, this.player.y, 25, {
                    speed: 150, life: 1.0, size: 6,
                    colors: ['#FF7043', '#FFAB91', '#4CAF50', '#81C784', '#FFF'],
                });
                this.sound.playExplosion();
            }
            return;
        }

        if (this.state === GameState.GAME_OVER) {
            this.particles.update(dt);
            this.shake.update(dt);
            if (this.input.consumeClick() || this.input.keys['Space']) {
                this.input.keys['Space'] = false;
                this.startGame();
            }
        }
    },

    checkCollisions() {
        const pb = this.player.getBounds();
        for (const obs of this.obstacles.obstacles) {
            if (checkAABB(pb, obs.getBounds())) return true;
        }
        return false;
    },

    render() {
        const ctx = this.ctx;
        const cw = this.logicalWidth, ch = this.logicalHeight;

        ctx.clearRect(0, 0, cw, ch);

        const shakeOffset = this.shake.getOffset();
        ctx.save();
        ctx.translate(shakeOffset.x, shakeOffset.y);

        if (this.state === GameState.MENU) {
            if (this.background) this.background.render(ctx);
            this.ui.renderMenu(ctx, cw, ch, this.scoreManager.highScore);
        } else if (this.state === GameState.PLAYING) {
            this.background.render(ctx);
            this.obstacles.render(ctx);
            this.player.render(ctx);
            this.particles.render(ctx);
            this.ui.renderHUD(ctx, this.scoreManager.score, this.scoreManager.highScore, cw, this.sound.muted);
        } else if (this.state === GameState.GAME_OVER) {
            this.background.render(ctx);
            this.obstacles.render(ctx);
            this.particles.render(ctx);
            this.ui.renderGameOver(ctx, cw, ch, this.scoreManager.score, this.scoreManager.highScore, this.scoreManager.score > 0 && this.scoreManager.score >= this.scoreManager.highScore);
        }

        ctx.restore();
    },
};

// 启动
window.addEventListener('DOMContentLoaded', () => Game.init());
