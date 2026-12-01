// PROTOTYPE, throwaway. Direction A: placeholder until its builder writes it.
import type { DirectionModule } from '../../shared/types';
const mod: DirectionModule = { name: 'placeholder', font: 'system-ui', Direction: ({ screen }) => <p style={{ padding: 40 }}>Direction A, screen {screen}: not built yet.</p> };
export default mod;
