import { mountWindow } from '../lib/mount.tsx';
import { DrawingLayers, type DrawingBridge } from '../drawing/index.ts';
import './stage.css';

const { mascot } = window as unknown as { mascot: DrawingBridge };
mountWindow(<DrawingLayers mac={mascot} />);
