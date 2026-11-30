import Phaser from 'phaser';
import { BootScene } from '../game/scenes/BootScene';
import { HQScene } from '../game/scenes/HQScene';
import { HQInboxScene } from '../game/scenes/HQInboxScene';
import { ComputerScene } from '../game/scenes/ComputerScene';
import { OperationsScene } from '../game/scenes/OperationsScene';
import { LoadoutScene } from '../game/scenes/LoadoutScene';
import { MissionScene } from '../game/scenes/MissionScene';
import { ResultsScene } from '../game/scenes/ResultsScene';
import { StartScene } from '../game/scenes/StartScene';
import { SettingsScene } from '../game/scenes/SettingsScene';

import { GAME_HEIGHT, GAME_WIDTH } from './GameDimensions';
import { hasTouchInput } from './DeviceCapabilities';

export { GAME_HEIGHT, GAME_WIDTH } from './GameDimensions';
export { hasTouchInput } from './DeviceCapabilities';

const isTouchDevice = hasTouchInput();

if (typeof document !== 'undefined') {
  document.documentElement.dataset.device = isTouchDevice ? 'mobile' : 'desktop';
}

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#111821',
  // Smooth sampling prevents low-resolution weapon atlases and scaled artwork from looking jagged.
  antialias: true,
  pixelArt: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  input: { activePointers: 3, mouse: { preventDefaultWheel: true }, touch: { capture: true } },
  scene: [BootScene, StartScene, HQScene, HQInboxScene, OperationsScene, ComputerScene, LoadoutScene, MissionScene, ResultsScene, SettingsScene],
  render: { powerPreference: 'low-power', roundPixels: false },
};
