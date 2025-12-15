import Phaser from 'phaser';

enum TileType {
  GRASS = 'grass',
  DIRT = 'dirt',
  STONE = 'stone',
  WATER = 'water',
}

enum TextureKey {
  PLAYER = 'player',
  TILE_GRASS = 'tile-grass',
  TILE_DIRT = 'tile-dirt',
  TILE_STONE = 'tile-stone',
  TILE_WATER = 'tile-water',
}

interface Chunk {
  x: number;
  y: number;
  tiles: Phaser.GameObjects.Image[];
  colliders: Phaser.Physics.Arcade.Body[];
}

export class MainScene extends Phaser.Scene {
  private declare player: Phaser.Physics.Arcade.Sprite;
  private declare cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private declare wasd: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  private tileSize = 48;
  private playerSpeed = 200;
  private chunkSize = 16;
  private loadDistance = 2;
  private chunks = new Map<string, Chunk>();
  private currentChunkX = 0;
  private currentChunkY = 0;

  constructor() {
    super({ key: 'MainScene' });
  }

  preload() {
    this.createPlayerGraphic();
    this.createTileGraphics();
  }

  create() {
    this.createPlayer();
    this.setupCamera();
    this.setupInput();
    this.updateChunks();
  }

  override update() {
    this.handlePlayerMovement();
    this.updateChunks();
  }

  private createPlayerGraphic() {
    const graphics = this.add.graphics();

    graphics.fillStyle(0x4a9eff, 1);
    graphics.fillRect(0, 8, 32, 32);

    graphics.fillStyle(0xffdbac, 1);
    graphics.fillCircle(16, 12, 8);

    graphics.generateTexture(TextureKey.PLAYER, 32, 40);
    graphics.destroy();
  }

  private createTileGraphics() {
    const colors: Record<TileType, number> = {
      [TileType.GRASS]: 0x5a9c4a,
      [TileType.DIRT]: 0x8b7355,
      [TileType.STONE]: 0x6b6b6b,
      [TileType.WATER]: 0x4a7c9e,
    };

    Object.entries(colors).forEach(([name, color]) => {
      const graphics = this.add.graphics();
      graphics.fillStyle(color, 1);
      graphics.fillRect(0, 0, this.tileSize, this.tileSize);

      graphics.lineStyle(1, 0x000000, 0.1);
      graphics.strokeRect(0, 0, this.tileSize, this.tileSize);

      const textureKey = `tile-${name}` as TextureKey;
      graphics.generateTexture(textureKey, this.tileSize, this.tileSize);
      graphics.destroy();
    });
  }

  private updateChunks() {
    const chunkX = Math.floor(this.player.x / (this.chunkSize * this.tileSize));
    const chunkY = Math.floor(this.player.y / (this.chunkSize * this.tileSize));

    if (chunkX !== this.currentChunkX || chunkY !== this.currentChunkY) {
      this.currentChunkX = chunkX;
      this.currentChunkY = chunkY;
    }

    this.loadNearbyChunks();
    this.unloadDistantChunks();
  }

  private loadNearbyChunks() {
    for (
      let cy = this.currentChunkY - this.loadDistance;
      cy <= this.currentChunkY + this.loadDistance;
      cy++
    ) {
      for (
        let cx = this.currentChunkX - this.loadDistance;
        cx <= this.currentChunkX + this.loadDistance;
        cx++
      ) {
        const chunkKey = `${cx},${cy}`;
        if (!this.chunks.has(chunkKey)) {
          this.createChunk(cx, cy);
        }
      }
    }
  }

  private unloadDistantChunks() {
    const chunksToRemove: string[] = [];

    this.chunks.forEach((chunk, key) => {
      const dx = Math.abs(chunk.x - this.currentChunkX);
      const dy = Math.abs(chunk.y - this.currentChunkY);

      if (dx > this.loadDistance + 1 || dy > this.loadDistance + 1) {
        chunk.colliders.forEach((body) => body.gameObject?.destroy());
        chunk.tiles.forEach((tile) => tile.destroy());
        chunksToRemove.push(key);
      }
    });

    chunksToRemove.forEach((key) => this.chunks.delete(key));
  }

  private createChunk(chunkX: number, chunkY: number) {
    const tiles: Phaser.GameObjects.Image[] = [];
    const colliders: Phaser.Physics.Arcade.Body[] = [];

    for (let ty = 0; ty < this.chunkSize; ty++) {
      for (let tx = 0; tx < this.chunkSize; tx++) {
        const worldX = (chunkX * this.chunkSize + tx) * this.tileSize;
        const worldY = (chunkY * this.chunkSize + ty) * this.tileSize;

        const tileType = this.getTileType(
          chunkX * this.chunkSize + tx,
          chunkY * this.chunkSize + ty
        );
        const textureKey = this.getTileTextureKey(tileType);
        const tile = this.add.image(worldX, worldY, textureKey);
        tile.setOrigin(0, 0);
        tile.setDepth(0);
        tiles.push(tile);

        if (tileType === TileType.WATER) {
          const collider = this.physics.add
            .staticImage(worldX + this.tileSize / 2, worldY + this.tileSize / 2, textureKey)
            .setOrigin(0.5, 0.5)
            .setVisible(false);
          this.physics.add.collider(this.player, collider);
          colliders.push(collider.body as Phaser.Physics.Arcade.Body);
        }
      }
    }

    const chunk: Chunk = { x: chunkX, y: chunkY, tiles, colliders };
    this.chunks.set(`${chunkX},${chunkY}`, chunk);
  }

  private getTileType(x: number, y: number): TileType {
    const noise = (Math.sin(x * 0.1) + Math.cos(y * 0.1)) * 0.5;

    if (noise > 0.5) return TileType.GRASS;
    if (noise > 0) return TileType.DIRT;
    if (noise > -0.5) return TileType.STONE;
    return TileType.WATER;
  }

  private getTileTextureKey(tileType: TileType): TextureKey {
    switch (tileType) {
      case TileType.GRASS:
        return TextureKey.TILE_GRASS;
      case TileType.DIRT:
        return TextureKey.TILE_DIRT;
      case TileType.STONE:
        return TextureKey.TILE_STONE;
      case TileType.WATER:
        return TextureKey.TILE_WATER;
    }
  }

  private createPlayer() {
    this.player = this.physics.add.sprite(0, 0, TextureKey.PLAYER);
    this.player.setCollideWorldBounds(false);
    this.player.setDepth(10);
  }

  private setupCamera() {
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.setZoom(1.5);
  }

  private setupInput() {
    this.cursors = this.input.keyboard!.createCursorKeys();

    this.wasd = {
      up: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  private handlePlayerMovement() {
    let velocityX = 0;
    let velocityY = 0;

    if (this.cursors.left.isDown || this.wasd.left.isDown) {
      velocityX = -1;
    } else if (this.cursors.right.isDown || this.wasd.right.isDown) {
      velocityX = 1;
    }

    if (this.cursors.up.isDown || this.wasd.up.isDown) {
      velocityY = -1;
    } else if (this.cursors.down.isDown || this.wasd.down.isDown) {
      velocityY = 1;
    }

    const velocity = new Phaser.Math.Vector2(velocityX, velocityY);
    velocity.normalize();
    velocity.scale(this.playerSpeed);

    this.player.setVelocity(velocity.x, velocity.y);
  }
}
