import { createProgressStore } from '../remigraons/progress';

export const LEVELS = 21;
export { recordFinish, type Finish, type Progress } from '../remigraons/progress';
export const { STORE_KEY, readProgress, saveProgress } = createProgressStore('togans', LEVELS);
