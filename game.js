// 游戏配置
const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game-container',
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 600 },
            debug: false
        }
    },
    scene: {
        preload: preload,
        create: create,
        update: update
    }
};

// 世界配置
const WORLD_WIDTH = 5000;
const WORLD_HEIGHT = 600;
const GROUND_Y = 550;

// 玩家状态枚举
const PlayerState = {
    IDLE: 'idle',
    WALK: 'walk',
    JUMP: 'jump',
    CROUCH: 'crouch',
    CROUCH_WALK: 'crouch_walk',
    SHOOT: 'shoot',
    DEAD: 'dead'
};

// 游戏变量
let game;
let player;
let platforms;
let cursors;
let keys;
let bullets;
let enemies;
let muzzleFlash;
let gameOver = false;
let score = 0;
let scoreText;
let healthBar;
let healthBarBackground;
let gameOverText;
let restartText;
let stateMachine;

// 启动游戏
window.onload = function() {
    game = new Phaser.Game(config);
};

function preload() {
    // 简单的图形不需要预加载，用Phaser绘制
}

function create() {
    // 设置世界边界
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    
    // 创建背景
    createBackground(this);
    
    // 创建地面
    platforms = this.physics.add.staticGroup();
    
    // 主地面（整个世界长度）
    platforms.create(WORLD_WIDTH / 2, GROUND_Y + 30, '').setScale(WORLD_WIDTH / 32, 1).refreshBody();
    
    // 随机平台
    const platformPositions = [
        { x: 400, y: 420, width: 4 },
        { x: 800, y: 380, width: 5 },
        { x: 1300, y: 400, width: 4 },
        { x: 1800, y: 350, width: 6 },
        { x: 2300, y: 420, width: 4 },
        { x: 2800, y: 380, width: 5 },
        { x: 3300, y: 400, width: 4 },
        { x: 3800, y: 350, width: 6 },
        { x: 4300, y: 420, width: 4 },
        { x: 4700, y: 380, width: 5 }
    ];
    
    platformPositions.forEach(pos => {
        platforms.create(pos.x, pos.y, '').setScale(pos.width, 1).refreshBody();
    });
    
    // 隐藏平台的矩形显示
    platforms.getChildren().forEach(platform => {
        platform.setVisible(false);
    });
    
    // 创建地面视觉效果
    createGroundVisual(this);
    
    // 创建玩家
    createPlayer(this);
    
    // 设置摄像机跟随玩家
    this.cameras.main.startFollow(player);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setFollowOffset(-200, 0); // 让玩家稍微偏左，前方有更多视野
    
    // 创建子弹组
    bullets = this.physics.add.group({
        maxSize: 30,
        runChildUpdate: true
    });
    
    // 创建敌人组
    enemies = this.physics.add.group({
        maxSize: 8,
        runChildUpdate: true
    });
    
    // 创建枪口闪光
    muzzleFlash = this.add.graphics();
    muzzleFlash.setVisible(false);
    
    // 创建输入
    cursors = this.input.keyboard.createCursorKeys();
    keys = this.input.keyboard.addKeys({
        'W': Phaser.Input.Keyboard.KeyCodes.W,
        'A': Phaser.Input.Keyboard.KeyCodes.A,
        'S': Phaser.Input.Keyboard.KeyCodes.S,
        'D': Phaser.Input.Keyboard.KeyCodes.D,
        'J': Phaser.Input.Keyboard.KeyCodes.J
    });
    
    // 鼠标左键射击
    this.input.on('pointerdown', function(pointer) {
        if (pointer.leftButtonDown()) {
            player.input.shoot = true;
        }
    }, this);
    
    this.input.on('pointerup', function(pointer) {
        if (!pointer.leftButtonDown()) {
            player.input.shoot = false;
        }
    }, this);
    
    // 创建UI
    createUI(this);
    
    // 碰撞检测
    this.physics.add.collider(player, platforms);
    this.physics.add.collider(enemies, platforms);
    this.physics.add.overlap(bullets, enemies, bulletHitEnemy, null, this);
    this.physics.add.overlap(player, enemies, playerHitEnemy, null, this);
    
    // 敌人生成定时器
    this.time.addEvent({
        delay: 2500,
        callback: spawnEnemy,
        callbackScope: this,
        loop: true
    });
    
    // 立即生成第一个敌人
    spawnEnemy();
}

function createBackground(scene) {
    // 创建背景渐变（固定视口大小，随摄像机移动）
    const background = scene.add.graphics();
    background.fillGradientStyle(0x1a1a2e, 0x16213e, 0x0f3460, 0x0f3460);
    background.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    
    // 添加远景建筑（以500像素为间隔重复）
    const buildingGraphics = scene.add.graphics();
    buildingGraphics.fillStyle(0x0f0f1a, 1);
    
    // 远景建筑模板
    const farBuildings = [
        { x: 0, y: 400, width: 120, height: 200 },
        { x: 150, y: 350, width: 100, height: 250 },
        { x: 300, y: 380, width: 150, height: 220 },
        { x: 500, y: 320, width: 80, height: 280 },
        { x: 620, y: 360, width: 120, height: 240 },
        { x: 750, y: 390, width: 100, height: 210 }
    ];
    
    // 重复绘制远景建筑
    for (let offsetX = 0; offsetX < WORLD_WIDTH; offsetX += 900) {
        farBuildings.forEach(b => {
            buildingGraphics.fillRect(offsetX + b.x, b.y, b.width, b.height);
        });
    }
    
    // 中景建筑
    const midGraphics = scene.add.graphics();
    midGraphics.fillStyle(0x151525, 1);
    
    const midBuildings = [
        { x: -50, y: 450, width: 100, height: 150 },
        { x: 100, y: 420, width: 80, height: 180 },
        { x: 250, y: 460, width: 120, height: 140 },
        { x: 450, y: 430, width: 90, height: 170 },
        { x: 600, y: 450, width: 110, height: 150 },
        { x: 750, y: 440, width: 100, height: 160 }
    ];
    
    // 重复绘制中景建筑
    for (let offsetX = 0; offsetX < WORLD_WIDTH; offsetX += 1000) {
        midBuildings.forEach(b => {
            midGraphics.fillRect(offsetX + b.x, b.y, b.width, b.height);
        });
    }
}

function createGroundVisual(scene) {
    const groundGraphics = scene.add.graphics();
    
    // 主地面（整个世界长度）
    groundGraphics.fillStyle(0x4a4a4a, 1);
    groundGraphics.fillRect(0, GROUND_Y, WORLD_WIDTH, 50);
    
    // 地面纹理细节
    groundGraphics.fillStyle(0x3a3a3a, 1);
    for (let i = 0; i < WORLD_WIDTH; i += 40) {
        if (Math.random() > 0.3) {
            groundGraphics.fillRect(i, GROUND_Y, 20, 5);
        }
        if (Math.random() > 0.5) {
            groundGraphics.fillRect(i + 10, GROUND_Y + 10, 15, 3);
        }
    }
    
    // 平台视觉
    const platformPositions = [
        { x: 400, y: 420, width: 4 },
        { x: 800, y: 380, width: 5 },
        { x: 1300, y: 400, width: 4 },
        { x: 1800, y: 350, width: 6 },
        { x: 2300, y: 420, width: 4 },
        { x: 2800, y: 380, width: 5 },
        { x: 3300, y: 400, width: 4 },
        { x: 3800, y: 350, width: 6 },
        { x: 4300, y: 420, width: 4 },
        { x: 4700, y: 380, width: 5 }
    ];
    
    groundGraphics.fillStyle(0x5a5a5a, 1);
    groundGraphics.lineStyle(2, 0x7a7a7a, 1);
    
    platformPositions.forEach(pos => {
        const platX = pos.x - (pos.width * 32); // 左边缘
        const platWidth = pos.width * 64;
        groundGraphics.fillRect(platX, pos.y, platWidth, 30);
        groundGraphics.strokeRect(platX, pos.y, platWidth, 2);
    });
    
    // 地面边缘高光
    groundGraphics.lineStyle(2, 0x7a7a7a, 1);
    groundGraphics.strokeRect(0, GROUND_Y, WORLD_WIDTH, 2);
}

function createPlayer(scene) {
    // 创建玩家图形
    const playerGraphics = scene.add.graphics();
    const playerSprite = scene.add.sprite(100, 500, '');
    
    // 绘制玩家（矩形代替）
    drawPlayer(playerGraphics, PlayerState.IDLE, true);
    
    // 创建物理身体
    player = scene.physics.add.existing(playerSprite);
    player.body.setSize(32, 48);
    player.body.setCollideWorldBounds(true);
    
    // 玩家属性
    player.setOrigin(0.5, 0.5);
    player.maxHealth = 100;
    player.health = 100;
    player.facing = 1; // 1 = 右, -1 = 左
    player.onGround = false;
    player.isCrouching = false;
    player.canJump = true;
    player.jumpHoldTime = 0;
    player.maxJumpHoldTime = 200; // 毫秒
    player.shootCooldown = 0;
    player.shootDelay = 150; // 毫秒
    player.invincible = false;
    player.invincibleTime = 0;
    player.invincibleDuration = 2000; // 毫秒
    
    // 输入状态
    player.input = {
        left: false,
        right: false,
        jump: false,
        jumpPressed: false,
        crouch: false,
        shoot: false
    };
    
    // 状态机
    stateMachine = {
        currentState: PlayerState.IDLE,
        previousState: null,
        
        enter: function(state) {
            if (this.currentState === state) return;
            
            this.previousState = this.currentState;
            this.currentState = state;
            
            // 状态进入时的动作
            switch(state) {
                case PlayerState.IDLE:
                    player.body.setVelocityX(0);
                    break;
                case PlayerState.CROUCH:
                    player.body.setSize(32, 24);
                    player.body.setOffset(0, 24);
                    break;
                case PlayerState.CROUCH_WALK:
                    player.body.setSize(32, 24);
                    player.body.setOffset(0, 24);
                    break;
                case PlayerState.JUMP:
                    if (player.onGround && player.canJump) {
                        player.body.setVelocityY(-400);
                        player.onGround = false;
                        player.jumpHoldTime = 0;
                    }
                    break;
            }
            
            // 更新图形
            updatePlayerGraphics();
        },
        
        update: function(time, delta) {
            const state = this.currentState;
            
            // 检查蹲下/站起时的碰撞体积
            if (state !== PlayerState.CROUCH && state !== PlayerState.CROUCH_WALK && player.isCrouching) {
                // 检查头顶是否有空间
                const checkRect = new Phaser.Geom.Rectangle(
                    player.x - 16,
                    player.y - 48,
                    32,
                    24
                );
                
                let hasSpace = true;
                platforms.getChildren().forEach(platform => {
                    if (platform.body && Phaser.Geom.Intersects.RectangleToRectangle(checkRect, platform.body)) {
                        hasSpace = false;
                    }
                });
                
                if (hasSpace) {
                    player.isCrouching = false;
                    player.body.setSize(32, 48);
                    player.body.setOffset(0, 0);
                }
            }
            
            switch(state) {
                case PlayerState.IDLE:
                    if (player.input.left || player.input.right) {
                        this.enter(PlayerState.WALK);
                    } else if (player.input.jumpPressed && player.onGround && !player.isCrouching) {
                        this.enter(PlayerState.JUMP);
                    } else if (player.input.crouch && player.onGround) {
                        this.enter(PlayerState.CROUCH);
                    }
                    break;
                    
                case PlayerState.WALK:
                    // 移动逻辑
                    handleMovement(delta);
                    
                    if (!player.input.left && !player.input.right) {
                        this.enter(PlayerState.IDLE);
                    } else if (player.input.jumpPressed && player.onGround && !player.isCrouching) {
                        this.enter(PlayerState.JUMP);
                    } else if (player.input.crouch && player.onGround) {
                        this.enter(PlayerState.CROUCH);
                    }
                    break;
                    
                case PlayerState.JUMP:
                    // 跳跃保持
                    if (player.input.jump && player.jumpHoldTime < player.maxJumpHoldTime) {
                        player.body.setVelocityY(-400);
                        player.jumpHoldTime += delta;
                    }
                    
                    // 空中移动
                    handleAirMovement(delta);
                    
                    // 落地检测
                    if (player.onGround) {
                        if (player.input.left || player.input.right) {
                            this.enter(PlayerState.WALK);
                        } else {
                            this.enter(PlayerState.IDLE);
                        }
                    }
                    break;
                    
                case PlayerState.CROUCH:
                    player.body.setVelocityX(0);
                    
                    if (!player.input.crouch && !player.isCrouching) {
                        if (player.input.left || player.input.right) {
                            this.enter(PlayerState.WALK);
                        } else {
                            this.enter(PlayerState.IDLE);
                        }
                    } else if (player.input.left || player.input.right) {
                        this.enter(PlayerState.CROUCH_WALK);
                    }
                    break;
                    
                case PlayerState.CROUCH_WALK:
                    handleCrouchMovement(delta);
                    
                    if (!player.input.left && !player.input.right) {
                        this.enter(PlayerState.CROUCH);
                    } else if (!player.input.crouch && !player.isCrouching) {
                        this.enter(PlayerState.WALK);
                    }
                    break;
                    
                case PlayerState.DEAD:
                    player.body.setVelocityX(0);
                    break;
            }
            
            // 射击处理
            if (player.input.shoot && player.shootCooldown <= 0) {
                shoot();
                player.shootCooldown = player.shootDelay;
            }
            if (player.shootCooldown > 0) {
                player.shootCooldown -= delta;
            }
            
            // 无敌时间处理
            if (player.invincible) {
                player.invincibleTime -= delta;
                if (player.invincibleTime <= 0) {
                    player.invincible = false;
                    player.alpha = 1;
                } else {
                    // 闪烁效果
                    player.alpha = Math.floor(player.invincibleTime / 100) % 2 === 0 ? 1 : 0.5;
                }
            }
        }
    };
}

function drawPlayer(graphics, state, facingRight) {
    graphics.clear();
    
    const color = facingRight ? 0x00ff00 : 0x00cc00;
    const outlineColor = 0x006600;
    
    // 根据状态绘制不同形态
    switch(state) {
        case PlayerState.CROUCH:
        case PlayerState.CROUCH_WALK:
            // 蹲下形态
            graphics.fillStyle(color, 1);
            graphics.lineStyle(2, outlineColor, 1);
            
            // 身体（蹲下）
            graphics.fillRect(-16, 0, 32, 24);
            graphics.strokeRect(-16, 0, 32, 24);
            
            // 头
            graphics.fillStyle(0xffcc88, 1);
            graphics.fillRect(-12, -8, 24, 12);
            graphics.fillStyle(outlineColor, 1);
            graphics.lineStyle(2, outlineColor, 1);
            graphics.strokeRect(-12, -8, 24, 12);
            
            // 眼睛
            graphics.fillStyle(0x000000, 1);
            if (facingRight) {
                graphics.fillRect(4, -5, 4, 4);
            } else {
                graphics.fillRect(-8, -5, 4, 4);
            }
            break;
            
        default:
            // 站立/行走/跳跃形态
            graphics.fillStyle(color, 1);
            graphics.lineStyle(2, outlineColor, 1);
            
            // 身体
            graphics.fillRect(-16, -16, 32, 32);
            graphics.strokeRect(-16, -16, 32, 32);
            
            // 腿
            graphics.fillStyle(0x009900, 1);
            graphics.fillRect(-14, 16, 12, 24);
            graphics.fillRect(2, 16, 12, 24);
            graphics.fillStyle(outlineColor, 1);
            graphics.lineStyle(2, outlineColor, 1);
            graphics.strokeRect(-14, 16, 12, 24);
            graphics.strokeRect(2, 16, 12, 24);
            
            // 头
            graphics.fillStyle(0xffcc88, 1);
            graphics.fillRect(-12, -36, 24, 20);
            graphics.fillStyle(outlineColor, 1);
            graphics.lineStyle(2, outlineColor, 1);
            graphics.strokeRect(-12, -36, 24, 20);
            
            // 眼睛
            graphics.fillStyle(0x000000, 1);
            if (facingRight) {
                graphics.fillRect(4, -32, 4, 4);
            } else {
                graphics.fillRect(-8, -32, 4, 4);
            }
            
            // 帽子
            graphics.fillStyle(0x006600, 1);
            graphics.fillRect(-14, -40, 28, 6);
            if (facingRight) {
                graphics.fillRect(-14, -44, 10, 6);
            } else {
                graphics.fillRect(4, -44, 10, 6);
            }
            break;
    }
    
    // 武器
    graphics.fillStyle(0x666666, 1);
    if (facingRight) {
        graphics.fillRect(16, -8, 24, 8);
        graphics.fillStyle(0x444444, 1);
        graphics.fillRect(36, -8, 8, 4);
    } else {
        graphics.fillRect(-40, -8, 24, 8);
        graphics.fillStyle(0x444444, 1);
        graphics.fillRect(-44, -8, 8, 4);
    }
}

function updatePlayerGraphics() {
    // 更新玩家朝向和状态的显示
    if (player) {
        // 重新绘制（简化版，实际项目中应该使用纹理）
    }
}

function handleMovement(delta) {
    const moveSpeed = 300;
    const acceleration = 1500;
    const friction = 2000;
    
    if (player.input.right) {
        player.facing = 1;
        if (player.body.velocity.x < moveSpeed) {
            player.body.setVelocityX(Math.min(player.body.velocity.x + acceleration * delta / 1000, moveSpeed));
        }
    } else if (player.input.left) {
        player.facing = -1;
        if (player.body.velocity.x > -moveSpeed) {
            player.body.setVelocityX(Math.max(player.body.velocity.x - acceleration * delta / 1000, -moveSpeed));
        }
    } else {
        // 减速
        if (player.body.velocity.x > 0) {
            player.body.setVelocityX(Math.max(player.body.velocity.x - friction * delta / 1000, 0));
        } else if (player.body.velocity.x < 0) {
            player.body.setVelocityX(Math.min(player.body.velocity.x + friction * delta / 1000, 0));
        }
    }
}

function handleAirMovement(delta) {
    const airMoveSpeed = 250;
    const airAcceleration = 1200;
    
    if (player.input.right) {
        player.facing = 1;
        if (player.body.velocity.x < airMoveSpeed) {
            player.body.setVelocityX(Math.min(player.body.velocity.x + airAcceleration * delta / 1000, airMoveSpeed));
        }
    } else if (player.input.left) {
        player.facing = -1;
        if (player.body.velocity.x > -airMoveSpeed) {
            player.body.setVelocityX(Math.max(player.body.velocity.x - airAcceleration * delta / 1000, -airMoveSpeed));
        }
    }
}

function handleCrouchMovement(delta) {
    const crouchMoveSpeed = 150;
    const acceleration = 1000;
    const friction = 1500;
    
    if (player.input.right) {
        player.facing = 1;
        if (player.body.velocity.x < crouchMoveSpeed) {
            player.body.setVelocityX(Math.min(player.body.velocity.x + acceleration * delta / 1000, crouchMoveSpeed));
        }
    } else if (player.input.left) {
        player.facing = -1;
        if (player.body.velocity.x > -crouchMoveSpeed) {
            player.body.setVelocityX(Math.max(player.body.velocity.x - acceleration * delta / 1000, -crouchMoveSpeed));
        }
    } else {
        // 减速
        if (player.body.velocity.x > 0) {
            player.body.setVelocityX(Math.max(player.body.velocity.x - friction * delta / 1000, 0));
        } else if (player.body.velocity.x < 0) {
            player.body.setVelocityX(Math.min(player.body.velocity.x + friction * delta / 1000, 0));
        }
    }
}

function shoot() {
    if (gameOver || stateMachine.currentState === PlayerState.DEAD) return;
    
    const scene = game.scene.scenes[0];
    
    // 创建子弹
    let bullet = bullets.getFirstDead();
    
    if (!bullet && bullets.getLength() < bullets.maxSize) {
        bullet = scene.physics.add.sprite(0, 0, '');
        bullets.add(bullet);
        
        // 子弹视觉
        const bulletGraphics = scene.add.graphics();
        bulletGraphics.fillStyle(0xffff00, 1);
        bulletGraphics.fillCircle(0, 0, 4);
        
        // 子弹属性
        bullet.body.setSize(8, 8);
        bullet.body.allowGravity = false;
        bullet.distanceTraveled = 0;
        bullet.maxDistance = 600;
        bullet.speed = 800;
        bullet.setVisible(false);
        bullet.setActive(false);
    }
    
    if (bullet) {
        // 确定枪口位置
        let bulletX = player.x + (player.facing * 40);
        let bulletY = player.y - 8;
        
        // 蹲下时的枪口位置
        if (player.isCrouching || stateMachine.currentState === PlayerState.CROUCH || stateMachine.currentState === PlayerState.CROUCH_WALK) {
            bulletY = player.y + 8;
        }
        
        // 激活子弹
        bullet.setPosition(bulletX, bulletY);
        bullet.setActive(true);
        bullet.setVisible(true);
        bullet.distanceTraveled = 0;
        
        // 设置速度
        bullet.setVelocityX(player.facing * bullet.speed);
        bullet.setVelocityY(0);
        
        // 创建枪口闪光
        createMuzzleFlash(bulletX, bulletY);
    }
}

function createMuzzleFlash(x, y) {
    const scene = game.scene.scenes[0];
    
    // 清除之前的闪光
    muzzleFlash.clear();
    
    // 绘制闪光
    muzzleFlash.fillStyle(0xffff00, 1);
    muzzleFlash.fillCircle(x, y, 12);
    muzzleFlash.fillStyle(0xff8800, 1);
    muzzleFlash.fillCircle(x, y, 8);
    muzzleFlash.fillStyle(0xffffff, 1);
    muzzleFlash.fillCircle(x, y, 4);
    
    muzzleFlash.setVisible(true);
    
    // 短暂显示后隐藏
    scene.time.delayedCall(50, () => {
        muzzleFlash.setVisible(false);
    });
}

function spawnEnemy() {
    if (gameOver || !game || !game.scene || !game.scene.scenes || game.scene.scenes.length === 0) return;
    
    const scene = game.scene.scenes[0];
    if (!scene.cameras || !scene.cameras.main) return;
    
    const camera = scene.cameras.main;
    
    // 检查敌人数量
    const activeEnemies = enemies.getChildren().filter(e => e.active).length;
    if (activeEnemies >= 6) return;
    
    // 生成位置（摄像机视野右侧外）
    const spawnX = camera.scrollX + 900;
    const spawnY = GROUND_Y - 25; // 地面高度
    
    // 检查生成位置是否在世界边界内
    if (spawnX < 0 || spawnX > WORLD_WIDTH - 100) return;
    
    // 创建敌人
    let enemy = enemies.getFirstDead();
    
    if (!enemy) {
        enemy = scene.physics.add.sprite(spawnX, spawnY, '');
        enemies.add(enemy);
        
        // 敌人属性
        enemy.body.setSize(28, 44);
        enemy.body.setCollideWorldBounds(true);
        enemy.maxHealth = 2;
        enemy.health = enemy.maxHealth;
        enemy.facing = -1; // 默认向左
        enemy.moveSpeed = 80;
        enemy.patrolDirection = -1;
        enemy.patrolTimer = 0;
        enemy.chasing = false;
        enemy.hitFlash = false;
        enemy.hitFlashTimer = 0;
        
        // 敌人视觉
        drawEnemy(enemy);
    }
    
    if (enemy) {
        enemy.setPosition(spawnX, spawnY);
        enemy.setActive(true);
        enemy.setVisible(true);
        enemy.health = enemy.maxHealth;
        enemy.patrolDirection = -1;
        enemy.facing = -1;
        enemy.body.setVelocityX(enemy.moveSpeed * enemy.patrolDirection);
        enemy.hitFlash = false;
        enemy.alpha = 1;
    }
}

function drawEnemy(enemy) {
    const scene = game.scene.scenes[0];
    
    // 绘制敌人图形
    const enemyGraphics = scene.add.graphics();
    enemyGraphics.fillStyle(0xcc0000, 1);
    enemyGraphics.lineStyle(2, 0x660000, 1);
    
    // 身体
    enemyGraphics.fillRect(-14, -14, 28, 28);
    enemyGraphics.strokeRect(-14, -14, 28, 28);
    
    // 腿
    enemyGraphics.fillStyle(0x990000, 1);
    enemyGraphics.fillRect(-12, 14, 10, 20);
    enemyGraphics.fillRect(2, 14, 10, 20);
    enemyGraphics.fillStyle(0x660000, 1);
    enemyGraphics.lineStyle(2, 0x660000, 1);
    enemyGraphics.strokeRect(-12, 14, 10, 20);
    enemyGraphics.strokeRect(2, 14, 10, 20);
    
    // 头
    enemyGraphics.fillStyle(0x888888, 1);
    enemyGraphics.fillRect(-12, -30, 24, 18);
    enemyGraphics.fillStyle(0x660000, 1);
    enemyGraphics.lineStyle(2, 0x660000, 1);
    enemyGraphics.strokeRect(-12, -30, 24, 18);
    
    // 眼睛（发光）
    enemyGraphics.fillStyle(0xff0000, 1);
    enemyGraphics.fillRect(-8, -26, 6, 6);
    enemyGraphics.fillRect(2, -26, 6, 6);
}

function bulletHitEnemy(bullet, enemy) {
    if (!bullet.active || !enemy.active) return;
    
    // 禁用子弹
    bullet.setActive(false);
    bullet.setVisible(false);
    
    // 敌人受伤
    enemy.health--;
    
    // 闪烁效果
    enemy.hitFlash = true;
    enemy.hitFlashTimer = 200;
    enemy.alpha = 0.5;
    
    // 检查死亡
    if (enemy.health <= 0) {
        // 敌人死亡
        enemy.setActive(false);
        enemy.setVisible(false);
        
        // 加分
        score += 100;
        scoreText.setText('分数: ' + score);
    }
}

function playerHitEnemy(player, enemy) {
    if (!player.active || !enemy.active) return;
    if (player.invincible) return;
    
    // 玩家受伤
    player.health -= 25;
    
    // 更新血条
    updateHealthBar();
    
    // 无敌时间
    player.invincible = true;
    player.invincibleTime = player.invincibleDuration;
    
    // 击退效果
    const knockbackDir = player.x < enemy.x ? -1 : 1;
    player.body.setVelocityX(knockbackDir * 300);
    player.body.setVelocityY(-200);
    
    // 检查死亡
    if (player.health <= 0) {
        stateMachine.enter(PlayerState.DEAD);
        gameOver = true;
        showGameOver();
    }
}

function createUI(scene) {
    // 分数文本
    scoreText = scene.add.text(20, 20, '分数: 0', {
        fontSize: '20px',
        fill: '#ffff00',
        fontFamily: 'Arial'
    });
    scoreText.setScrollFactor(0);
    
    // 血条背景
    healthBarBackground = scene.add.graphics();
    healthBarBackground.fillStyle(0x333333, 1);
    healthBarBackground.fillRect(20, 50, 200, 20);
    healthBarBackground.lineStyle(2, 0xffffff, 1);
    healthBarBackground.strokeRect(20, 50, 200, 20);
    healthBarBackground.setScrollFactor(0);
    
    // 血条
    healthBar = scene.add.graphics();
    updateHealthBar();
    healthBar.setScrollFactor(0);
    
    // 生命值文本
    const healthText = scene.add.text(25, 53, '生命', {
        fontSize: '14px',
        fill: '#ffffff',
        fontFamily: 'Arial'
    });
    healthText.setScrollFactor(0);
}

function updateHealthBar() {
    if (!healthBar) return;
    
    healthBar.clear();
    
    const maxWidth = 196;
    const healthPercent = player.health / player.maxHealth;
    const currentWidth = maxWidth * Math.max(0, healthPercent);
    
    // 根据血量设置颜色
    let barColor;
    if (healthPercent > 0.6) {
        barColor = 0x00ff00; // 绿色
    } else if (healthPercent > 0.3) {
        barColor = 0xffff00; // 黄色
    } else {
        barColor = 0xff0000; // 红色
    }
    
    healthBar.fillStyle(barColor, 1);
    healthBar.fillRect(22, 52, currentWidth, 16);
}

function showGameOver() {
    const scene = game.scene.scenes[0];
    
    // 游戏结束文本
    gameOverText = scene.add.text(400, 200, '游戏结束', {
        fontSize: '48px',
        fill: '#ff0000',
        fontFamily: 'Arial',
        fontWeight: 'bold'
    });
    gameOverText.setOrigin(0.5);
    gameOverText.setScrollFactor(0);
    
    // 最终分数
    const finalScoreText = scene.add.text(400, 280, '最终分数: ' + score, {
        fontSize: '24px',
        fill: '#ffffff',
        fontFamily: 'Arial'
    });
    finalScoreText.setOrigin(0.5);
    finalScoreText.setScrollFactor(0);
    
    // 重新开始提示
    restartText = scene.add.text(400, 350, '按 R 键重新开始', {
        fontSize: '20px',
        fill: '#88ff88',
        fontFamily: 'Arial'
    });
    restartText.setOrigin(0.5);
    restartText.setScrollFactor(0);
    
    // 添加重新开始按键
    scene.input.keyboard.once('keydown-R', restartGame);
}

function restartGame() {
    const scene = game.scene.scenes[0];
    
    // 重置游戏状态
    gameOver = false;
    score = 0;
    
    // 清除敌人和子弹
    enemies.clear(true, true);
    bullets.clear(true, true);
    
    // 重置玩家
    player.setPosition(100, 500);
    player.health = player.maxHealth;
    player.invincible = false;
    player.alpha = 1;
    player.body.setVelocity(0, 0);
    player.body.setSize(32, 48);
    player.body.setOffset(0, 0);
    player.isCrouching = false;
    player.onGround = true;
    player.facing = 1;
    
    // 重置状态机
    stateMachine.currentState = PlayerState.IDLE;
    stateMachine.previousState = null;
    
    // 更新UI
    scoreText.setText('分数: 0');
    updateHealthBar();
    
    // 清除游戏结束文本
    if (gameOverText) gameOverText.destroy();
    if (restartText) restartText.destroy();
}

function update(time, delta) {
    if (gameOver) return;
    
    // 更新输入状态
    updateInput();
    
    // 检查是否在地面
    player.onGround = player.body.onFloor() || player.body.touching.down;
    
    // 更新状态机
    stateMachine.update(time, delta);
    
    // 更新敌人
    updateEnemies(delta);
    
    // 更新子弹
    updateBullets(delta);
}

function updateInput() {
    // 方向键和WASD
    player.input.left = cursors.left.isDown || keys.A.isDown;
    player.input.right = cursors.right.isDown || keys.D.isDown;
    player.input.crouch = cursors.down.isDown || keys.S.isDown;
    
    // 跳跃（按下检测）
    const jumpJustPressed = Phaser.Input.Keyboard.JustDown(cursors.up) || 
                            Phaser.Input.Keyboard.JustDown(keys.W) || 
                            Phaser.Input.Keyboard.JustDown(cursors.space);
    
    if (jumpJustPressed) {
        player.input.jumpPressed = true;
    } else {
        player.input.jumpPressed = false;
    }
    
    // 跳跃保持检测
    player.input.jump = cursors.up.isDown || keys.W.isDown || cursors.space.isDown;
    
    // 射击
    player.input.shoot = keys.J.isDown || game.input.activePointer.leftButtonDown();
}

function updateEnemies(delta) {
    // 获取摄像机位置
    const scene = game.scene.scenes[0];
    if (!scene || !scene.cameras || !scene.cameras.main) return;
    
    const camera = scene.cameras.main;
    const cameraLeft = camera.scrollX;
    const cameraRight = camera.scrollX + 800;
    
    enemies.getChildren().forEach(enemy => {
        if (!enemy.active) return;
        
        // 闪烁效果
        if (enemy.hitFlash) {
            enemy.hitFlashTimer -= delta;
            if (enemy.hitFlashTimer <= 0) {
                enemy.hitFlash = false;
                enemy.alpha = 1;
            }
        }
        
        // AI逻辑
        const distanceToPlayer = Phaser.Math.Distance.Between(
            enemy.x, enemy.y,
            player.x, player.y
        );
        
        // 检测玩家是否在视线范围内
        const sightRange = 250;
        
        if (distanceToPlayer < sightRange && Math.abs(enemy.y - player.y) < 60) {
            // 看到玩家，开始追踪
            enemy.chasing = true;
            
            if (player.x < enemy.x) {
                enemy.facing = -1;
                enemy.body.setVelocityX(-enemy.moveSpeed * 1.5);
            } else {
                enemy.facing = 1;
                enemy.body.setVelocityX(enemy.moveSpeed * 1.5);
            }
        } else {
            // 巡逻
            enemy.chasing = false;
            
            // 边界检测（相对于世界边界）
            if (enemy.x < 50) {
                enemy.patrolDirection = 1;
                enemy.facing = 1;
            } else if (enemy.x > WORLD_WIDTH - 50) {
                enemy.patrolDirection = -1;
                enemy.facing = -1;
            }
            
            enemy.body.setVelocityX(enemy.moveSpeed * enemy.patrolDirection);
        }
        
        // 离开摄像机视野过远销毁（左边或右边超出太多）
        const destroyDistance = 600;
        if (enemy.x < cameraLeft - destroyDistance || enemy.x > cameraRight + destroyDistance) {
            enemy.setActive(false);
            enemy.setVisible(false);
        }
    });
}

function updateBullets(delta) {
    // 获取摄像机位置
    const scene = game.scene.scenes[0];
    const camera = scene && scene.cameras ? scene.cameras.main : null;
    
    bullets.getChildren().forEach(bullet => {
        if (!bullet.active) return;
        
        // 更新飞行距离
        bullet.distanceTraveled += Math.abs(bullet.body.velocity.x) * delta / 1000;
        
        // 超出最大距离销毁
        if (bullet.distanceTraveled >= bullet.maxDistance) {
            bullet.setActive(false);
            bullet.setVisible(false);
        }
        
        // 超出摄像机视野销毁
        if (camera) {
            const cameraLeft = camera.scrollX - 100;
            const cameraRight = camera.scrollX + 900;
            
            if (bullet.x < cameraLeft || bullet.x > cameraRight || 
                bullet.y < -50 || bullet.y > WORLD_HEIGHT + 50) {
                bullet.setActive(false);
                bullet.setVisible(false);
            }
        }
    });
}
