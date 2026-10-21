// @ts-nocheck

export function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/** Writes a move vector with length at most 1 into `out`. Diagonal speed stays fair. */
export function clampMoveInto(out, x, y) {
  const mag = Math.hypot(x, y);
  if (mag > 1) {
    out.x = x / mag;
    out.y = y / mag;
  } else {
    out.x = x;
    out.y = y;
  }
  return out;
}

/**
 * Radial deadzone with rescaling so a full tilt still reaches magnitude 1.
 * Gamepad Y is passed through unchanged; callers flip signs if needed.
 */
export function radialDeadzoneInto(out, x, y, deadzone) {
  const mag = Math.hypot(x, y);
  if (mag < deadzone || mag === 0) {
    out.x = 0;
    out.y = 0;
    return out;
  }
  const scale = (mag - deadzone) / (1 - deadzone) / mag;
  out.x = x * scale;
  out.y = y * scale;
  return out;
}
