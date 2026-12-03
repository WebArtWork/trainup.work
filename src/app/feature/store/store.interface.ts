import type { EquipmentItem } from '../training-setup/training-setup.interface';

/** Store section: training equipment and accessories, or food and supplements. */
export type StoreCategory = 'equipment' | 'food';

export const STORE_CATEGORIES: StoreCategory[] = ['equipment', 'food'];

/** Nutrition facts for one serving of a food product. */
export interface ProductNutrition {
	/** Serving size label, e.g. `30 г`. */
	serving: string;
	kcal: number;
	protein: number;
	carbs: number;
	fat: number;
}

/** Static catalog entry, shipped in `src/data/store/products.json`. */
export interface StoreProduct {
	id: string;
	name: string;
	description: string;
	/** Price in UAH. */
	price: number;
	stock: number;
	/** Material Symbols icon shown while a product has no photo. */
	icon: string;
	image: string | null;
	category: StoreCategory;
	/** Per serving, food products only; supplements without calories leave it out. */
	nutrition?: ProductNutrition;
	/** What the user's training setup gains after buying this product; accessories add nothing. */
	equipment: EquipmentItem | null;
}

/** Product id → quantity. */
export type Cart = Record<string, number>;

export interface CartLine {
	product: StoreProduct;
	quantity: number;
	total: number;
}
