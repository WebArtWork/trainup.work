import { companyProfile } from '../company/company.data';

/** The in-app path of a link to the website, or `null` for any other URL. */
export function siteLinkPath(url: string): string | null {
	if (!URL.canParse(url)) {
		return null;
	}

	const link = new URL(url);

	return link.origin === new URL(companyProfile.siteUrl).origin
		? link.pathname + link.search + link.hash
		: null;
}
