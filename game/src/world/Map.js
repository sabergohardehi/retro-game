// @ts-nocheck

const WAREHOUSE_SLOTS = new Set(["0,0", "6,0", "0,4", "6,4", "1,3", "5,1"]);

function typeFor(col, row, part) {
  const key = `${col},${row}`;
  if (part === 0 && WAREHOUSE_SLOTS.has(key)) return "warehouse";
  const kinds = ["shop", "tenement", "garage", "tenement", "shop", "garage"];
  return kinds[(col * 3 + row * 5 + part * 2) % kinds.length];
}

/**
 * Builds a deterministic block district: streets, a plaza, and rectangular buildings.
 * Visual roads and solid buildings are separate lists.
 */
export function createMap(config) {
  const street = config.map.street;
  const block = config.map.block;
  const cols = config.map.cols;
  const rows = config.map.rows;
  const stride = street + block;
  const worldW = cols * stride + street;
  const worldH = rows * stride + street;
  const plaza = new Set(config.map.plaza);

  const buildings = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (plaza.has(`${col},${row}`)) continue;
      const x0 = street + col * stride;
      const y0 = street + row * stride;
      const margin = 18;
      const inner = block - margin * 2;

      if (WAREHOUSE_SLOTS.has(`${col},${row}`)) {
        buildings.push({
          type: "warehouse",
          x: x0 + margin,
          y: y0 + margin,
          w: inner,
          h: inner - 8,
        });
        continue;
      }

      const gap = 36;
      const leftW = Math.floor((inner - gap) * 0.52);
      const rightW = inner - gap - leftW;
      const tall = (col + row) % 2 === 0;
      const leftH = tall ? inner : Math.floor(inner * 0.72);
      const rightH = tall ? Math.floor(inner * 0.7) : inner - 6;
      buildings.push({
        type: typeFor(col, row, 0),
        x: x0 + margin,
        y: y0 + margin,
        w: leftW,
        h: leftH,
      });
      buildings.push({
        type: typeFor(col, row, 1),
        x: x0 + margin + leftW + gap,
        y: y0 + margin + (tall ? 10 : 0),
        w: rightW,
        h: rightH,
      });
    }
  }

  const roads = [];
  for (let i = 0; i <= cols; i++) {
    roads.push({ x: i * stride, y: 0, w: street, h: worldH });
  }
  for (let j = 0; j <= rows; j++) {
    roads.push({ x: 0, y: j * stride, w: worldW, h: street });
  }

  const plazaCol = 3;
  const plazaRow = 2;
  const spawn = {
    x: street + plazaCol * stride + block / 2,
    y: street + plazaRow * stride + block / 2,
  };

  return { worldW, worldH, street, block, stride, cols, rows, buildings, roads, spawn };
}
