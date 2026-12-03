import productsData from '../../../data/store/products.json';
import { StoreCategory, StoreProduct } from './store.interface';

export const STORE_PRODUCTS = productsData as StoreProduct[];

export function productsIn(category: StoreCategory): StoreProduct[] {
	return STORE_PRODUCTS.filter((product) => product.category === category);
}

export function findProduct(id: string | null | undefined): StoreProduct | undefined {
	return STORE_PRODUCTS.find((product) => product.id === id);
}

export function formatMoney(value: number): string {
	return `${new Intl.NumberFormat('uk-UA').format(value)} ₴`;
}
