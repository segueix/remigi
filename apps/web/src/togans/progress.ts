import { createProgressStore } from '../remigraons/progress';

export { LEVELS, recordFinish, type Finish, type Progress } from '../remigraons/progress';
export const { STORE_KEY, readProgress, saveProgress } = createProgressStore('togans');
