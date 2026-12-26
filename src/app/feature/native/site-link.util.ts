import { companyProfile } from '../company/company.data';

/** The in-app path of a link to the website, or `null` for any other URL. */
export function siteLinkPath(url: string): string | null {
	try {
		// Not URL.canParse: iOS 16 has no such method.
		const link = new URL(url);

		return link.origin === new URL(companyProfile.siteUrl).origin
			? link.pathname + link.search + link.hash
			: null;
	} catch {
		return null;
	}
}
