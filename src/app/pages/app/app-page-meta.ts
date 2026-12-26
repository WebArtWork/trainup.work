import { buildAbsoluteUrl } from '@wawjs/ngx-default';
import { companyProfile } from '../../feature/company/company.data';
import { EXERCISE_IMAGES } from '../../feature/exercise/exercise-images';

const PAGE_TITLES = {
	'sign-in': 'Увійти',
	onboarding: 'Початок роботи',
	dashboard: 'Панель',
	workout: 'Тренування',
	'workout-run': 'Виконання тренування',
	plan: 'План тренувань',
	history: 'Історія тренувань',
	reminders: 'Нагадування',
	explore: 'Вправи',
	'exercise-detail': 'Опис вправи',
	profile: 'Профіль',
	settings: 'Налаштування',
	'ai-settings': 'Налаштування ШІ',
	connect: 'Підключення асистента',
	data: 'Ваші дані',
	'profile-goal': 'Ваша ціль',
	'profile-schedule': 'Рівень і графік',
	'profile-equipment': 'Обладнання',
	'profile-space': 'Простір для тренувань',
	'profile-limitations': 'Обмеження',
	'not-found': 'Сторінку не знайдено',
	offline: 'Немає з’єднання з інтернетом',
	store: 'Магазин',
	'store-food': 'Їжа й добавки',
	nutrition: 'Харчування',
	'nutrition-plans': 'Плани харчування',
	'nutrition-plan': 'План харчування',
	'store-product': 'Товар',
	'store-cart': 'Кошик',
	'store-checkout': 'Оформлення замовлення',
	'store-orders': 'Мої замовлення',
	'store-order': 'Замовлення',
} as const;

/** Dedicated covers for the nutrition and food pages; keep the earlier files intact. */
const PAGE_IMAGES: Partial<Record<keyof typeof PAGE_TITLES, string>> = {
	nutrition: 'nutrition-v2',
	'nutrition-plans': 'nutrition-plans-v2',
	'nutrition-plan': 'nutrition-plan-v2',
	'store-food': 'store-food-v2',
	offline: 'dashboard',
};

export function appPageMeta(page: keyof typeof PAGE_TITLES) {
	return {
		title: PAGE_TITLES[page],
		image: buildAbsoluteUrl(companyProfile.siteUrl, `/seo/${PAGE_IMAGES[page] ?? page}.jpg`),
		robots: 'noindex, nofollow',
	};
}

export function exercisePageMeta(id: string | null) {
	const image = id ? EXERCISE_IMAGES[id] : undefined;

	return {
		...appPageMeta('exercise-detail'),
		...(image ? { image: buildAbsoluteUrl(companyProfile.siteUrl, image) } : {}),
	};
}
