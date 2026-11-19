// Índice reconstruído a cada passo. Só células próximas ao trajeto do tiro são consultadas.
export class SpatialGrid {
  constructor(cellSize = 96) {
    if (!(cellSize > 0)) throw new RangeError('cellSize precisa ser positivo.');
    this.cellSize = cellSize;
    this.cells = new Map();
    this.bucketPool = [];
  }

  clear() {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
      this.bucketPool.push(bucket);
    }
    this.cells.clear();
  }

  insert(entity) {
    const { x, y, r } = entity;
    this.visit(x - r, y - r, x + r, y + r, (key) => {
      if (!this.cells.has(key)) this.cells.set(key, this.bucketPool.pop() ?? []);
      this.cells.get(key).push(entity);
    });
  }

  query(minX, minY, maxX, maxY, found = new Set()) {
    found.clear();
    this.visit(minX, minY, maxX, maxY, (key) => {
      for (const entity of this.cells.get(key) ?? []) found.add(entity);
    });
    return found;
  }

  visit(minX, minY, maxX, maxY, callback) {
    const size = this.cellSize;
    for (let x = Math.floor(minX / size); x <= Math.floor(maxX / size); x++) {
      for (let y = Math.floor(minY / size); y <= Math.floor(maxY / size); y++) {
        callback(`${x},${y}`);
      }
    }
  }
}
