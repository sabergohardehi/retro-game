// @ts-nocheck
/**
 * Building types. Health, scrap drops, and color live here so a new type
 * does not require a new class.
 */
export const buildingTypes = {
  shop: {
    id: "shop",
    name: "Shop",
    health: 48,
    drops: 1,
    color: "#6e5a52",
  },
  tenement: {
    id: "tenement",
    name: "Tenement",
    health: 96,
    drops: 2,
    color: "#7a6a60",
  },
  garage: {
    id: "garage",
    name: "Garage",
    health: 72,
    drops: 2,
    color: "#4e5960",
  },
  warehouse: {
    id: "warehouse",
    name: "Warehouse",
    health: 144,
    drops: 3,
    color: "#5c646e",
  },
};

export function getBuildingType(id) {
  return buildingTypes[id] || buildingTypes.shop;
}
