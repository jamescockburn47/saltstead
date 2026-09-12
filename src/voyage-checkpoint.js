// Recover the whole voyage through normal startup, including fresh session state.
import { acceptSave } from './save.js';
export function recoverySnapshot(snapshot) {
  const checkpoint = acceptSave(snapshot?.checkpoint);
  if (!checkpoint) throw new Error('No valid voyage checkpoint');
  return { ...checkpoint, anchorDown: true, checkpointReturn: false,
    checkpoint, checkpointName: snapshot.checkpointName || 'Voyage departure' };
}
export function resumeSnapshot(snapshot) {
  return snapshot?.checkpointReturn && snapshot.checkpoint ? recoverySnapshot(snapshot) : snapshot;
}
