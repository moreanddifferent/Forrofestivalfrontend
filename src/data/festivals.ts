import { Festival } from '../types/festival';
import festivalsData from './festivals.json';

export const festivals: Festival[] = festivalsData as unknown as Festival[];
