import { CONFIG } from './config.js';

export function missionComplete(world) {
  return (
    world.elapsed >= CONFIG.duration &&
    world.kills >= CONFIG.mission.kills &&
    world.eliteKills >= CONFIG.mission.elites
  );
}
