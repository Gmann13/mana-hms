import { deptById } from '@/data/master';
import type { InventoryItem } from '@/data/types';
import { addDays, dayKey } from './format';

export const isLow = (i: InventoryItem) => i.reorderLevel > 0 && i.stock <= i.reorderLevel;
export const isExpired = (i: InventoryItem) => !!i.expiry && i.expiry < dayKey(new Date());
/** Expires within the next 60 days (and not already expired). */
export const isExpiring = (i: InventoryItem) => !!i.expiry && !isExpired(i) && i.expiry <= dayKey(addDays(new Date(), 60));
export const locationName = (l: InventoryItem['location']) => (l === 'Central store' ? l : deptById(l).name);
