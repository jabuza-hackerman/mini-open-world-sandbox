import { createRedSedan, createTealVan } from '../game/worldProps.js';

export const VEHICLES = [
  { id: 'sedan', name: 'Red Sedan', build: createRedSedan, color: '#e04f47', x: -10.9, z: 3.8, h: Math.PI / 2, max: 15, accel: 9, brake: 22, reverse: 5, turn: 2.2 },
  { id: 'van', name: 'Teal Van', build: createTealVan, color: '#2fa39a', x: 14, z: 17.2, h: Math.PI / 2, max: 10, accel: 5, brake: 14, reverse: 3.5, turn: 1.5 },
];
