import { Macros } from './nutrition.interface';

/** Common foods for quick adding, one usual portion each (rounded label values). */
export const COMMON_FOODS: (Macros & { name: string })[] = [
	{ name: 'Вівсянка, 50 г сухої', kcal: 185, protein: 6, carbs: 30, fat: 3.5 },
	{ name: 'Яйце варене, 1 шт.', kcal: 75, protein: 6.5, carbs: 0.5, fat: 5 },
	{ name: 'Грецький йогурт 2%, 150 г', kcal: 110, protein: 15, carbs: 6, fat: 3 },
	{ name: 'Кисломолочний сир 5%, 150 г', kcal: 180, protein: 25, carbs: 5, fat: 7.5 },
	{ name: 'Молоко 2,5%, 250 мл', kcal: 130, protein: 7, carbs: 12, fat: 6 },
	{ name: 'Куряча грудка, 150 г готової', kcal: 250, protein: 46, carbs: 0, fat: 5.5 },
	{ name: 'Лосось запечений, 120 г', kcal: 250, protein: 26, carbs: 0, fat: 15 },
	{ name: 'Квасоля варена, 150 г', kcal: 190, protein: 13, carbs: 34, fat: 1 },
	{ name: 'Рис варений, 150 г', kcal: 195, protein: 4, carbs: 42, fat: 0.5 },
	{ name: 'Гречка варена, 150 г', kcal: 165, protein: 6, carbs: 32, fat: 1.5 },
	{ name: 'Картопля варена, 200 г', kcal: 170, protein: 4, carbs: 38, fat: 0 },
	{ name: 'Хліб цільнозерновий, 1 скибка', kcal: 80, protein: 4, carbs: 14, fat: 1 },
	{ name: 'Овочевий салат з олією, 200 г', kcal: 120, protein: 3, carbs: 10, fat: 8 },
	{ name: 'Банан, 1 шт.', kcal: 105, protein: 1.5, carbs: 27, fat: 0.5 },
	{ name: 'Яблуко, 1 шт.', kcal: 95, protein: 0.5, carbs: 25, fat: 0.5 },
	{ name: 'Горіхи, жменя 30 г', kcal: 180, protein: 5, carbs: 6, fat: 15 },
];
