import assert from "node:assert/strict";
import test from "node:test";
import { ROOMS } from "../src/houses/houseData.js";
import { roomMarkup } from "../src/houses/houseArt.js";
import { houseLayout, truncateLabel } from "../src/houses/houseView.js";

const house = {
  id: "h-1",
  name: "Casa do Grupo",
  start: "comum",
  district: "social",
  type: "residencia",
  porte: "modesta",
  residents: [],
  rooms: [],
  stored: [],
  gargoyles: 0,
  lastUpkeep: null,
};

test("grade por porte", () => {
  const grid = ["minima", "modesta", "basica", "formidavel", "grandiosa", "suprema"].map((porte) => {
    const { columns, rows, slots } = houseLayout({ ...house, porte, rooms: [] });
    return [columns, rows, slots.length];
  });
  assert.deepEqual(grid, [[0, 0, 0], [3, 1, 3], [3, 2, 6], [3, 3, 9], [4, 3, 12], [5, 3, 15]]);
});

test("todo cômodo tem desenho, sem NaN", () => {
  for (const room of ROOMS) {
    assert.doesNotMatch(roomMarkup(room.id, { outdoor: room.outdoor }), /NaN|undefined/);
  }
});

test("mobília com desenho próprio aparece", () => {
  assert.notEqual(roomMarkup("suite"), roomMarkup("suite", { furniture: ["banheira"] }));
});

test("nome do cômodo cabe inteiro em qualquer porte", () => {
  for (const porte of ["modesta", "basica", "formidavel", "grandiosa", "suprema"]) {
    const { fontSize } = houseLayout({ ...house, porte });
    for (const room of ROOMS) assert.equal(truncateLabel(room.name, 196, fontSize), room.name);
  }
});
