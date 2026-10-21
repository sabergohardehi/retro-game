// @ts-nocheck

/**
 * Geometric drawing surface. Gameplay never calls this.
 * A later sprite renderer can offer the same methods without touching entities.
 */
export class ShapeRenderer {
  begin(ctx, cssWidth, cssHeight, dpr, camera, shakeX, shakeY) {
    this.ctx = ctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    ctx.save();
    ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
  }

  end() {
    this.ctx.restore();
  }

  setFill(color) {
    this.ctx.fillStyle = color;
  }

  setStroke(color) {
    this.ctx.strokeStyle = color;
  }

  setAlpha(alpha) {
    this.ctx.globalAlpha = alpha;
  }

  fillRect(x, y, w, h) {
    this.ctx.fillRect(x, y, w, h);
  }

  strokeRect(x, y, w, h, width) {
    this.ctx.lineWidth = width;
    this.ctx.strokeRect(x + width / 2, y + width / 2, w - width, h - width);
  }

  fillCircle(x, y, radius) {
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.fill();
  }

  fillPolygon(points) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
}
